# KOTOR module digest: the people and props of one area, for the game's ambient life.
# Reads a module's .git (Creature List, Placeable List) with the creature / placeable templates
# (.utc / .utp, module first, then the global templates) and resolves each one to the model,
# head and texture KOTOR would show (appearance.2da, heads.2da, placeables.2da).
#
# Usage: python kotor_module.py <module dir> <templates dir> <2da dir> <out.json> [--prefix k2/]
#        (prefix: put before every model / texture / music name, so KOTOR 2's files stay apart)
#        python kotor_module.py --appearance <2da dir> <row> [<texvar>]     (one appearance row)
# Writes { creatures: [...], placeables: [...], models: [...], textures: [...] }.
# Personal use only: reads locally extracted game files.
import math, json, os, struct, sys
from kotor_gff import read_gff


def read_2da(path):
    """binary 2DA V2.b -> (columns, rows as dicts)"""
    d = open(path, 'rb').read()
    if not d.startswith(b'2DA V2.b'):
        raise ValueError(path + ': not a binary 2DA')
    p = 9
    e = d.index(b'\0', p)
    cols = d[p:e].decode('latin1').split('\t')[:-1]
    p = e + 1
    n = struct.unpack_from('<I', d, p)[0]
    p += 4
    for _ in range(n):
        p = d.index(b'\t', p) + 1
    offs = struct.unpack_from('<%dH' % (n * len(cols)), d, p)
    p += 2 * n * len(cols) + 2
    rows = []
    for r in range(n):
        row = {}
        for c, col in enumerate(cols):
            o = p + offs[r * len(cols) + c]
            row[col] = d[o:d.index(b'\0', o)].decode('latin1')
        rows.append(row)
    return cols, rows


LITE = {'l_commm': 'n_commm', 'l_commmb': 'n_commm', 'l_commf': 'n_commf', 'l_sithsoldier': 'n_sithsoldier',
        'l_drdprot': 'c_drdprot', 'l_astromech': 'c_drdastro'}
LITE_HEADS = {'n_commm': ['comm_a_m', 'comm_b_m', 'comm_w_m', 'old_a_m', 'old_b_m'], 'n_commf': ['comm_b_f2', 'comm_a_f', 'comm_w_f']}


class Tables:
    def __init__(self, dir2da):
        self.app = read_2da(os.path.join(dir2da, 'appearance.2da'))[1]
        self.heads = read_2da(os.path.join(dir2da, 'heads.2da'))[1]
        self.plc = read_2da(os.path.join(dir2da, 'placeables.2da'))[1]
        gd = os.path.join(dir2da, 'genericdoors.2da')
        self.gdoors = read_2da(gd)[1] if os.path.exists(gd) else []
        am = os.path.join(dir2da, 'ambientmusic.2da')
        self.music = read_2da(am)[1] if os.path.exists(am) else []

    def track(self, row):
        """ambientmusic.2da row -> music file name (mus_area_tarisup), or '' """
        try:
            return (self.music[row].get('resource') or '').lower()
        except (IndexError, TypeError):
            return ''

    def appearance(self, row, texvar=0, worn=None):
        """appearance row -> { model, head, tex, label, female, creature }
        worn = (body variation, texture variation) of the armour or clothes someone wears: variation 1 is
        the bare body (modela), 2 the clothes (modelb)... That column holds the body the game shows"""
        a = self.app[row]
        lab = a.get('label', '')
        mt = a.get('modeltype', '')
        out = {'label': lab}
        if mt == 'B':
            out['model'] = a.get('modela', '').lower()
            ta = a.get('texa', '').lower()
            if worn:
                col = chr(ord('a') + worn[0] - 1)
                mw = a.get('model' + col, '').lower()
                if mw and mw != '****':
                    out['model'], ta, texvar = mw, a.get('tex' + col, '').lower().replace('****', ''), worn[1]
            # the body texture comes from the clothes' texture variation (01, 02...)
            if ta and texvar:
                out['tex'] = '%s%02d' % (ta, texvar)
            h = a.get('normalhead', '')
            if h.isdigit() and int(h) < len(self.heads):
                hd = self.heads[int(h)].get('head', '').lower()
                if hd and hd != '****':
                    out['head'] = hd
        else:
            out['model'] = a.get('race', '').lower()
            rt = a.get('racetex', '').lower()
            if rt and rt != '****':
                out['tex'] = rt
        m = out['model']
        # "lite" crowd models (l_*): the game shows the full model instead (the lite ones are
        # low-poly stand-ins with their own textures), with a head picked from the row number
        if m in LITE:
            m = out['model'] = LITE[m]
            out.pop('tex', None)
            if m in LITE_HEADS:
                hs = LITE_HEADS[m]
                out['head'] = hs[row % len(hs)]
        out['creature'] = m.startswith('c_')
        out['female'] = ('fem' in lab.lower()) or m.endswith('f') or m in ('n_twilekf', 'n_tuskenf')
        return out


def find(name, ext, dirs):
    for d in dirs:
        p = os.path.join(d, name + '.' + ext)
        if os.path.exists(p):
            return p
    return None


def worn(u, dirs):
    """(body variation, texture variation) of the armour a creature template has on, or None"""
    for e in u.get('Equip_ItemList', []):
        p = find((e.get('EquippedRes') or '').lower(), 'uti', dirs)
        if p:
            i = read_gff(p)
            if i.get('BodyVariation'):
                return i['BodyVariation'], i.get('TextureVar') or 1
    return None


def digest(mod_dir, tpl_dir, tables, dress=False):
    git = sorted(f for f in os.listdir(mod_dir) if f.endswith('.git'))
    if not git:
        raise SystemExit(mod_dir + ': no .git')
    # the area's own .git (<map>.git, from the folder name <map>_mod): some modules also carry
    # another area's (lev_m40aa / m40ad hold the Ebon Hawk's m12aa.git, which sorts first)
    own = os.path.basename(os.path.normpath(mod_dir)).lower().replace('_mod', '') + '.git'
    pick = next((f for f in git if f.lower() == own), git[0])
    g = read_gff(os.path.join(mod_dir, pick))
    dirs = [mod_dir, tpl_dir]
    creatures, placeables = [], []
    for c in g.get('Creature List', []):
        rr = c.get('TemplateResRef', '').lower()
        p = find(rr, 'utc', dirs)
        if not p:
            continue
        u = read_gff(p)
        app = u.get('Appearance_Type')
        if app is None or app >= len(tables.app):
            continue
        a = tables.appearance(app, u.get('TextureVar', 0) or 0, worn(u, dirs) if dress else None)
        if not a['model'] or a['model'] == '****':
            continue
        creatures.append({
            'resref': rr, 'tag': (u.get('Tag') or '').lower(), 'fac': u.get('FactionID', 5), 'app': app,
            'pos': [round(c.get('XPosition', 0), 3), round(c.get('YPosition', 0), 3), round(c.get('ZPosition', 0), 3)],
            'face': [round(c.get('XOrientation', 0), 3), round(c.get('YOrientation', 1), 3)],
            **a,
        })
    for pl in g.get('Placeable List', []):
        rr = pl.get('TemplateResRef', '').lower()
        p = find(rr, 'utp', dirs)
        if not p:
            continue
        u = read_gff(p)
        ap = u.get('Appearance')
        if ap is None or ap >= len(tables.plc):
            continue
        m = tables.plc[ap].get('modelname', '').lower()
        if not m or m == '****':
            continue
        placeables.append({
            'resref': rr, 'tag': (u.get('Tag') or '').lower(), 'model': m,
            'pos': [round(pl.get('X', 0), 3), round(pl.get('Y', 0), 3), round(pl.get('Z', 0), 3)],
            'bearing': round(pl.get('Bearing', 0), 4),
        })
    doors = []
    for dr in g.get('Door List', []):
        d = {'tag': (dr.get('Tag') or '').lower(), 'pos': [round(dr.get('X', 0), 3), round(dr.get('Y', 0), 3), round(dr.get('Z', 0), 3)],
             'bearing': round(dr.get('Bearing', 0), 4), 'to': (dr.get('LinkedToModule') or '').lower()}
        # the door's model (template .utd GenericType -> genericdoors.2da) and whether it is locked
        p = find((dr.get('TemplateResRef') or '').lower(), 'utd', dirs)
        if p:
            u = read_gff(p)
            gt = u.get('GenericType')
            if gt is not None and gt < len(tables.gdoors):
                m = (tables.gdoors[gt].get('modelname') or '').lower()
                if m and m != '****':
                    d['model'] = m
            d['locked'] = 1 if u.get('Locked') else 0
            if u.get('Static'):
                d['static'] = 1
        doors.append(d)
    waypoints = [{'tag': (w.get('Tag') or '').lower(), 'pos': [round(w.get('XPosition', 0), 3), round(w.get('YPosition', 0), 3)]}
                 for w in g.get('WaypointList', [])]
    # the static cameras its conversations and cutscenes use: [x, y, z, yaw, pitch, field of view] in degrees
    cams = {}
    for c in g.get('CameraList', []):
        p, q = c.get('Position'), c.get('Orientation')
        if p and q:
            cams[str(c['CameraID'])] = [round(p[0], 2), round(p[1], 2), round(p[2] + c.get('Height', 0), 2),
                                        round(math.degrees(2 * math.atan2(q[3], q[0])), 1), round(c.get('Pitch', 90), 1), round(c.get('FieldOfView', 55), 1)]
    models = sorted({c['model'] for c in creatures} | {c['head'] for c in creatures if c.get('head')} | {p['model'] for p in placeables}
                    | {d['model'] for d in doors if d.get('model')})
    textures = sorted({c['tex'] for c in creatures if c.get('tex')})
    # the area's own music (AreaProperties: MusicDay while exploring, MusicBattle in a fight)
    ap = g.get('AreaProperties') or {}
    if isinstance(ap, list):
        ap = ap[0] if ap else {}
    music = {'day': tables.track(ap.get('MusicDay', 0) or 0), 'battle': tables.track(ap.get('MusicBattle', 0) or 0)}
    return {'creatures': creatures, 'placeables': placeables, 'doors': doors, 'waypoints': waypoints, 'models': models, 'textures': textures,
            'music': music, 'cams': cams}


def prefixed(d, pre):
    """every asset name in a digest with `pre` in front"""
    for rec in d['creatures'] + d['placeables'] + d['doors']:
        for k in ('model', 'head', 'tex'):
            if rec.get(k):
                rec[k] = pre + rec[k]
    d['models'] = [pre + m for m in d['models']]
    d['textures'] = [pre + t for t in d['textures']]
    d['music'] = {k: pre + v if v else '' for k, v in d['music'].items()}
    return d


if __name__ == '__main__':
    if sys.argv[1] == '--appearance':
        t = Tables(sys.argv[2])
        print(json.dumps(t.appearance(int(sys.argv[3]), int(sys.argv[4]) if len(sys.argv) > 4 else 0)))
        sys.exit(0)
    mod_dir, tpl_dir, dir2da, out = sys.argv[1:5]
    # people are dressed in what their template wears: KOTOR 2 (prefix) always, KOTOR 1 with --dress (user: Davik
    # and Ice stood in plain clothes, their armour left off)
    d = digest(mod_dir, tpl_dir, Tables(dir2da), '--prefix' in sys.argv or '--dress' in sys.argv)
    if '--prefix' in sys.argv:
        d = prefixed(d, sys.argv[sys.argv.index('--prefix') + 1])
    os.makedirs(os.path.dirname(out) or '.', exist_ok=True)
    json.dump(d, open(out, 'w'), separators=(',', ':'))
    print('%s: %d creatures, %d placeables, %d models' % (os.path.basename(out), len(d['creatures']), len(d['placeables']), len(d['models'])))
