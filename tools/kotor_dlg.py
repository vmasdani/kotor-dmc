# KOTOR conversations (.dlg + dialog.tlk + voice-over) for the campaign's dialogue boxes.
# The campaign (game/js/campaign.js) only names conversation nodes ({ d: 'end_trask01', e: [0, 2] });
# the words and voices come from your own install, built by setup into
#   game/assets/kotor/dlg/<dlg>.json   { e: [[speaker tag, text, vo file, [reply ids]]], r: [[text, [entry ids]]] }
#   game/assets/audio/vo/<vo>.(mp3|wav)
# An entry the game stages itself has a fifth field: { c: static camera number (.git CameraList), t: seconds
# it stays up, a: [[participant tag, animation clip, loops]], l: the voiced line's lip sync, [time, mouth shape,
# time, mouth shape ...] (lips\*.mod; the shapes are the frames of the supermodel's 'talk' clip) }
#
# Usage:
#   python kotor_dlg.py dump <dialog.tlk> <file.dlg>                      (read a conversation: node numbers, text)
#   python kotor_dlg.py build <KOTOR dir> <extracted\kotor> <campaign.js> <game\assets> [k2/]
#     k2/ = the KOTOR 2 conversations: only nodes named { d: 'k2/...' }, written under dlg/k2, vo/k2
# Personal use only: reads locally extracted game files.
import json, os, re, shutil, struct, sys
from kotor_gff import read_gff
from kotor_module import read_2da

# dialoganimations.2da names -> clips of the human supermodels (seats, beds and the dead left out)
CLIPS = {'taunt': 'taunt', 'greeting': 'greeting', 'listen': 'listen', 'salute': 'salute', 'bow': 'bow', 'talk_normal': 'tlknorm',
         'talk_pleading': 'tlkplead', 'talk_forceful': 'tlkforce', 'talk_laughing': 'tlklaugh', 'talk_sad': 'tlksad', 'victory': 'victory',
         'worship': 'kneel', 'scratch_head': 'pausetrd', 'drunk': 'pausepsn', 'flirt': 'flirt', 'use_computer_lp': 'usecomplp', 'use_computer': 'usecomp', 'horror': 'horror',
         'persuade': 'persuade', 'activate': 'activate', 'choked': 'choke', 'talk_injured': 'talkinj', 'listen_injured': 'listeninj',
         'touch_heart': 'touchheart', 'roll_eyes': 'rolleyes', 'nod_yes': 'nodyes', 'nod_no': 'nodno', 'point': 'point', 'point_loop': 'pointloop',
         'point_down': 'pointdown', 'scanning': 'scanning', 'shrug': 'shrug', 'stand_attention': 'standstill', 'cut_hands': 'cuthand',
         'l_hand_chop': 'spasm', 'point_raise_arm': 'uppoint', 'point_lower_arm': 'downpoint', 'hood_off': 'offhood', 'hood_on': 'onhood'}


def staging(e, anims):
    s = {}
    if e.get('CameraAngle') == 6 and e.get('CameraID') not in (None, -1, 4294967295):
        s['c'] = e['CameraID']
    d = e.get('Delay')
    if d not in (None, -1, 4294967295) and 0 < d < 30:
        s['t'] = d
    a = []
    for x in e.get('AnimList', []):
        n = (x.get('Animation') or 0) - 10000
        row = anims[n] if 0 <= n < len(anims) else None
        clip = row and CLIPS.get(row.get('name', '').lower())
        if clip:
            a.append([(x.get('Participant') or 'owner').lower(), clip, 1 if row.get('looping') == '1' else 0])
    if a:
        s['a'] = a
    return s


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


def lip_index(game):
    # every .lip of the install by name (lips\<module>_loc.mod, ERF archives; type 3004)
    out = {}
    folder = os.path.join(game, 'lips')
    for f in os.listdir(folder) if os.path.isdir(folder) else []:
        if not f.lower().endswith('.mod'):
            continue
        d = open(os.path.join(folder, f), 'rb').read()
        if d[:4] not in (b'MOD ', b'ERF '):
            continue
        n, keys, res = struct.unpack_from('<I', d, 16)[0], struct.unpack_from('<I', d, 24)[0], struct.unpack_from('<I', d, 28)[0]
        for i in range(n):
            name, _, typ = struct.unpack_from('<16sIH', d, keys + 24 * i)
            if typ == 3004:
                o, sz = struct.unpack_from('<II', d, res + 8 * i)
                out[name.rstrip(b'\0').decode('ascii', 'replace').lower()] = d[o:o + sz]
    return out


def lip_keys(b):
    # 'LIP V1.0', length (s), count, then count x (time, shape 0..15) -> [t, shape, t, shape ...]
    if not b or b[:8] != b'LIP V1.0' or len(b) < 16:
        return []
    n = struct.unpack_from('<I', b, 12)[0]
    out = []
    for i in range(min(n, (len(b) - 16) // 5)):
        t, s = struct.unpack_from('<fB', b, 16 + 5 * i)
        out += [round(t, 2), s & 15]
    return out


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
    ap = os.path.join(ext, '2da', 'dialoganimations.2da')
    anims = read_2da(ap)[1] if os.path.exists(ap) else []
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
    for folder in ('StreamVoice' if pre else 'streamwaves', 'StreamSounds'):
        for root, _, files in os.walk(os.path.join(game, folder)):
            for f in files:
                vo_index.setdefault(os.path.splitext(f)[0].lower(), os.path.join(root, f))
    lips = lip_index(game)
    od, ov = os.path.join(assets, 'kotor', 'dlg', pre), os.path.join(assets, 'audio', 'vo', pre)
    os.makedirs(od, exist_ok=True)
    os.makedirs(ov, exist_ok=True)

    # KOTOR 2's aliens: a line names the race (or the conversation its owner's) and a mood, and the game
    # plays one of that race's recordings for it (alienvo.2da), numbered 1, 2, 3 ...
    ap = os.path.join(ext, '2da', 'alienvo.2da')
    cols, races = read_2da(ap) if pre and os.path.exists(ap) else ([], [])
    moods = [c for c in cols if c.lower() != 'label']

    def alien(e, owner, k):
        race = e.get('AlienRaceNode') or (0 if e.get('Speaker') else owner) or 0
        if not 0 < race < len(races):
            return ''
        m = e.get('Emotion')
        mood = moods[m] if m is not None and 0 <= m < len(moods) else ''
        if mood.lower() == 'silence':
            return ''
        for c in (mood, 'comment_generic_medium', 'comment_generic_long', 'comment_generic_short'):
            base = (races[race].get(c) or '').lower()
            if base and base != '****':
                got = sorted(v for v in vo_index if re.fullmatch(re.escape(base) + r'\d*', v))
                if got:
                    return got[k % len(got)]
        return ''

    def speech(e, owner, k):
        # the line's own recording, else the stock sound it names (KOTOR's aliens: 'VO_ResRef' is set but has no file)
        for v in ((e.get('VO_ResRef') or '').lower(), (e.get('Sound') or '').lower(), alien(e, owner, k)):
            if v in vo_index:
                return v
        return ''

    def voice(vo):
        p = vo_index.get(vo) if vo else None
        if not p:
            return ''
        # streamwaves .wav files are often raw MP3, or MP3 behind a fake WAV header
        data = open(p, 'rb').read()
        if data[470:474] == b'RIFF': # a WAV behind a fake MP3 header (streamsounds)
            data = data[470:]
        head = data[:4]
        if head[:3] == b'ID3' or head[0] == 0xFF:
            name, body = vo + '.mp3', data
        elif head == b'RIFF' and data.find(b'data', 12, 200) > 0 and re.match(rb'\xff|ID3', data[data.find(b'data', 12, 200) + 8:][:3]):
            # KOTOR's fake WAV header: a PCM 'fmt ' chunk, then MP3 frames in the 'data' chunk, or an ID3 tag first
            # (Trask's first line on the Endar Spire: left as a .wav it played as a burst of static, user)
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
        g = read_gff(found[nm])
        st = [staging(e, anims) for e in g.get('EntryList', [])]
        sp_ = [speech(e, g.get('AlienRaceOwner', 0), k) for k, e in enumerate(g.get('EntryList', []))]
        for i in u:
            lk = lip_keys(lips.get(sp_[i])) if i < len(sp_) and sp_[i] else []
            if lk:
                st[i]['l'] = lk
        # the player's replies under each quoted line (KOTOR's numbered choices; the game shows them
        # with the one leading on preselected): e = [speaker, text, vo, [reply ids]], r = [text, [entry ids]]
        rs = sorted({j for i in u if i < len(E) for j in E[i][3] if j is not None and j < len(R)})
        out = {'e': [[sp, t, voice(sp_[i]), [j for j in links if j is not None and j < len(R)]] + ([st[i]] if st[i] else []) if i in u else ['', '', '', []]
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
