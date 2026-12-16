# KOTOR conversations (.dlg + dialog.tlk + voice-over) for the campaign's dialogue boxes.
# The campaign (game/js/campaign.js) only names conversation nodes ({ d: 'end_trask01', e: [0, 2] });
# the words and voices come from your own install, built by setup into
#   game/assets/kotor/dlg/<dlg>.json   { e: [[speaker tag, text, vo file, [reply ids]]], r: [[text, [entry ids]]] }
#   game/assets/audio/vo/<vo>.(mp3|wav)
#
# Usage:
#   python kotor_dlg.py dump <dialog.tlk> <file.dlg>                      (read a conversation: node numbers, text)
#   python kotor_dlg.py build <KOTOR dir> <extracted\kotor> <campaign.js> <game\assets> [k2/]
#     k2/ = the KOTOR 2 conversations: only nodes named { d: 'k2/...' }, written under dlg/k2, vo/k2
# Personal use only: reads locally extracted game files.
import json, os, re, shutil, struct, sys
from kotor_gff import read_gff


class Tlk:
    def __init__(self, path):
        self.d = open(path, 'rb').read()
        if self.d[:8] != b'TLK V3.0':
            raise ValueError(path + ': not a TLK V3.0')
        self.count, self.off = struct.unpack_from('<II', self.d, 12)

    def __getitem__(self, i):
        if i is None or i < 0 or i >= self.count:
            return ''
        flags, snd, vv, pv, o, n, sl = struct.unpack_from('<I16sIIIIf', self.d, 20 + 40 * i)
        return self.d[self.off + o:self.off + o + n].decode('cp1252', 'replace')


def text(loc, tlk):
    if not isinstance(loc, dict):
        return ''
    if loc.get('str'):
        return next(iter(loc['str'].values()))
    return tlk[loc.get('strref', -1)]


def read_dlg(path, tlk):
    g = read_gff(path)
    E = [[(e.get('Speaker') or '').lower(), text(e.get('Text'), tlk), (e.get('VO_ResRef') or e.get('Sound') or '').lower(),
          [x.get('Index') for x in e.get('RepliesList', [])]] for e in g.get('EntryList', [])]
    R = [[text(r.get('Text'), tlk), (r.get('VO_ResRef') or r.get('Sound') or '').lower(),
          [x.get('Index') for x in r.get('EntriesList', [])]] for r in g.get('ReplyList', [])]
    S = [x.get('Index') for x in g.get('StartingList', [])]
    return E, R, S


def dump(tlk_path, dlg_path):
    tlk = Tlk(tlk_path)
    E, R, S = read_dlg(dlg_path, tlk)
    print('start:', S)
    for i, (sp, t, vo, rs) in enumerate(E):
        print('E%d [%s] %s  (vo %s) -> R%s' % (i, sp or 'owner', t.replace('\n', ' '), vo or '-', rs))
    for i, (t, vo, es) in enumerate(R):
        print('  R%d %s -> E%s' % (i, t.replace('\n', ' ') or '(continue)', es))


def build(game, ext, campaign_js, assets, pre=''):
    tlk = Tlk(os.path.join(game, 'dialog.tlk'))
    # (several campaign files: joined with ';')
    src = '\n'.join(open(f, encoding='utf-8').read() for f in campaign_js.split(';'))
    # only the nodes the campaign quotes ({ d: 'name', ..., e: [n, ...] }): the rest stays out
    used = {}
    for nm, es in re.findall(r"\bd:\s*'" + pre + r"([a-z0-9_.]+)'[^}]*?\be:\s*\[([\d,\s]*)\]", src):
        used.setdefault(nm, set()).update(int(x) for x in es.split(',') if x.strip())
    names = sorted(used)
    # where each .dlg was extracted (module folders under extracted\kotor)
    found = {}
    # ('106per.hk50' = that module's own copy, for names several modules use for different talks)
    for nm in names:
        if '.' in nm:
            p = os.path.join(ext, nm.split('.')[0] + '_mod', nm.split('.', 1)[1] + '.dlg')
            if os.path.exists(p):
                found[nm] = p
    for d in os.listdir(ext):
        p = os.path.join(ext, d)
        if os.path.isdir(p):
            for f in os.listdir(p):
                if f.endswith('.dlg'):
                    # the same name in two modules (tar10_kandon01: Kandon's garage talk, and a short
                    # copy in the Lower City): the full conversation, i.e. the bigger file, wins
                    k, fp = f[:-4].lower(), os.path.join(p, f)
                    if k not in found or os.path.getsize(fp) > os.path.getsize(found[k]):
                        found[k] = fp
    # voice files by name (streamwaves/<module>/<conversation>/<vo>.wav)
    vo_index = {}
    # (KOTOR 2: StreamVoice/<module>/<conversation>/<vo>.wav)
    for root, _, files in os.walk(os.path.join(game, 'StreamVoice' if pre else 'streamwaves')):
        for f in files:
            vo_index.setdefault(os.path.splitext(f)[0].lower(), os.path.join(root, f))
    od, ov = os.path.join(assets, 'kotor', 'dlg', pre), os.path.join(assets, 'audio', 'vo', pre)
    os.makedirs(od, exist_ok=True)
    os.makedirs(ov, exist_ok=True)

    def voice(vo):
        p = vo_index.get(vo) if vo else None
        if not p:
            return ''
        head = open(p, 'rb').read(4)
        # streamwaves .wav files are often raw MP3, or MP3 behind a fake WAV header
        data = open(p, 'rb').read()
        if head[:3] == b'ID3' or head[0] == 0xFF:
            name, body = vo + '.mp3', data
        elif head == b'RIFF' and data.find(b'data', 12, 200) > 0 and data[data.find(b'data', 12, 200) + 8] == 0xFF:
            # KOTOR's fake WAV header: a PCM 'fmt ' chunk, then MP3 frames in the 'data' chunk
            name, body = vo + '.mp3', data[data.find(b'data', 12, 200) + 8:]
        else:
            name, body = vo + '.wav', data
        out = os.path.join(ov, name)
        if not os.path.exists(out):
            open(out, 'wb').write(body)
        return pre + name

    n = 0
    for nm in names:
        if nm not in found:
            print('  conversation not found:', nm)
            continue
        E, R, S = read_dlg(found[nm], tlk)
        if pre:
            # KOTOR 2's lines carry the writers' {acting notes}: the game never shows them
            clean = lambda t: re.sub(r'\s*\{[^}]*\}\s*', ' ', t).strip()
            E = [[sp, clean(t), vo, links] for sp, t, vo, links in E]
            R = [[clean(t), vo, links] for t, vo, links in R]
        u = used[nm]
        # the player's replies under each quoted line (KOTOR's numbered choices; the game shows them
        # with the one leading on preselected): e = [speaker, text, vo, [reply ids]], r = [text, [entry ids]]
        rs = sorted({j for i in u if i < len(E) for j in E[i][3] if j is not None and j < len(R)})
        out = {'e': [[sp, t, voice(vo), [j for j in links if j is not None and j < len(R)]] if i in u else ['', '', '', []]
                     for i, (sp, t, vo, links) in enumerate(E)],
               'r': [[R[j][0], [k for k in R[j][2] if k is not None]] if j in rs else ['', []] for j in range(len(R))]}
        json.dump(out, open(os.path.join(od, nm + '.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
        n += 1
    print('%d conversations -> %s' % (n, od))


if __name__ == '__main__':
    if sys.argv[1] == 'dump':
        dump(sys.argv[2], sys.argv[3])
    else:
        build(*sys.argv[2:7])
