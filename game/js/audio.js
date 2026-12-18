// Sound: KOTOR combat effects (Web Audio, random pitch so repeats don't sound canned), optional
// Nero voice clips, and background music picked in the Tab menu.
// Files come from tools/kotor_audio.py (assets/audio/sfx, assets/audio/bgm + bgm.json).
// Voice: assets/audio/voice/voice.json = { attack: [files], big: [...], hurt: [...] } (optional).

const SFX = {
  swing: 'cb_sw_blade1', swingBig: 'cb_sw_bldlrg1',
  rev: 'cb_sw_blade1', // the plain rev whoosh (same file as swing, but never swapped for the DMC5 swing)
  hitBlade: 'cb_ht_bladeleth1', hitBladeArmor: 'cb_ht_bladearm1', hitHeavy: 'cb_ht_blademetal',
  blast: 'cb_sh_blast1', blastPower: 'cb_sh_pwrblast1',
  hitBlast: 'cb_ht_blastarm1', hitBlastFlesh: 'cb_ht_blastleth1',
  parryBlast: 'cb_pa_blast1', parryBlade: 'cb_pa_blade1', clash: 'cb_ls_clash1', slam: 'cb_bu_metalmed',
  swingFist: 'cb_sw_unarmed1', fistHit: 'cb_ht_unarmleth1', fistHit2: 'cb_ht_unarmarm1', fistMetal: 'cb_ht_unarmmetal', // Echani
  mineBeep: 'pl_minebeep', grenade: 'cb_gr_fragment', // Nero's planted charge (main.js PlantedCharge)
  // lightsaber set
  sabSwing: 'cb_ls_swingshrt1', sabSwing2: 'cb_ls_swingshrt2', sabSwingBig: 'cb_ls_swinglong1', sabSwingBig2: 'cb_ls_swinglong2',
  sabHit: 'cb_ls_hitsoft1', sabHitHeavy: 'cb_ls_hithard1', sabHum: 'cb_ls_humgood', sabOn: 'cb_ls_powerup', sabClash: 'cb_ls_clash2',
};
// with a lightsaber equipped, blade sounds are swapped for saber ones (random variant)
const SABER_SWAP = {
  swing: ['sabSwing', 'sabSwing2'], swingBig: ['sabSwingBig', 'sabSwingBig2'],
  hitBlade: ['sabHit'], hitBladeArmor: ['sabHit'], hitHeavy: ['sabHitHeavy'], parryBlast: ['parryBlast', 'sabClash'],
};

export class GameAudio {
  constructor() {
    this.ctx = null;
    this.buffers = new Map();
    this.voice = null;           // { category: [AudioBuffer names] }
    this.sfxVol = +(localStorage.getItem('kotordmc.sfxVol') ?? 0.8);
    this.musicVol = +(localStorage.getItem('kotordmc.musicVol') ?? 0.45);
    this.voiceT = 0;             // last voice time, to keep Nero from talking over himself
    this.music = new Audio();
    this.music.loop = true;
    this.music.volume = this.musicVol;
    this.track = localStorage.getItem('kotordmc.bgm') ?? 'mus_bat_sithbs.mp3';
    this.tracks = [];
    // browsers only start audio after a user gesture
    const unlock = () => {
      this.init();
      if (this.track && this.music.paused && this.music.src) this.music.play().catch(() => {});
    };
    addEventListener('pointerdown', unlock);
    addEventListener('keydown', unlock);
    addEventListener('gamepadconnected', unlock);
  }

  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    this.ctx = new AudioContext();
    this.out = this.ctx.createGain();
    this.out.gain.value = this.sfxVol;
    this.out.connect(this.ctx.destination);
    for (const f of new Set(Object.values(SFX))) this._load(f, 'assets/audio/sfx/' + f + '.wav');
    // optional DMC5 Red Queen set (setup.ps1, from pl0000_sfx.bnk): assets/audio/dmc5/rev.json =
    // { third, rev, swing: 'file.wav' } (third = s001, the one-third Exceed fill; rev = s004, every
    // rev press; swing = s044, the soldier's
    // sword swing) -> played by dmc(name), which
    // returns false when the sound isn't there so the caller can fall back to the KOTOR set
    // no-store: the list changes when sounds are re-picked, a cached copy kept playing the old file
    fetch('assets/audio/dmc5/rev.json', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).then((m) => {
      if (!m) return;
      for (const [k, f] of Object.entries(m)) this._load('dmc:' + k, 'assets/audio/dmc5/' + f);
    }).catch(() => {});
    fetch('assets/audio/voice/voice.json').then((r) => (r.ok ? r.json() : null)).then((v) => {
      if (!v) return;
      this.voice = v;
      for (const list of Object.values(v)) for (const f of list) this._load('v:' + f, 'assets/audio/voice/' + f);
    }).catch(() => {});
  }

  async _load(key, url) {
    try {
      const r = await fetch(url);
      if (!r.ok) return;
      this.buffers.set(key, await this.ctx.decodeAudioData(await r.arrayBuffer()));
      if (key === SFX.sabHum) this._startHum();
    } catch (err) { console.warn('audio', url, err); }
  }

  _play(key, vol = 1, rate = 1) {
    if (!this.ctx) return;
    const b = this.buffers.get(key);
    if (!b) return;
    const src = this.ctx.createBufferSource();
    src.buffer = b;
    src.playbackRate.value = rate;
    const g = this.ctx.createGain();
    g.gain.value = vol;
    src.connect(g).connect(this.out);
    src.start();
  }

  // named effect, with +-jitter pitch variation
  sfx(name, vol = 1, pitch = 1, jitter = 0.08) {
    const alt = this.saber && SABER_SWAP[name];
    if (alt) name = alt[(Math.random() * alt.length) | 0];
    // soldier (vibrosword, no saber): DMC5 Red Queen swing (pl0000_sfx s044) when staged
    if (!this.saber && (name === 'swing' || name === 'swingBig')
      && this.dmc('swing', vol, pitch * (name === 'swingBig' ? 0.9 : 1) * (1 + (Math.random() * 2 - 1) * jitter))) return;
    this._play(SFX[name], vol, pitch * (1 + (Math.random() * 2 - 1) * jitter));
  }

  // named KOTOR effect exactly as named: no lightsaber swap, no DMC5 swing swap
  sfxRaw(name, vol = 1, pitch = 1, jitter = 0.08) {
    this._play(SFX[name], vol, pitch * (1 + (Math.random() * 2 - 1) * jitter));
  }

  // DMC5 effect (rev / exAct / maxAct) if loaded; false = not available, use the fallback
  dmc(name, vol = 1, pitch = 1) {
    if (!this.buffers.has('dmc:' + name)) return false;
    this._play('dmc:' + name, vol, pitch);
    return true;
  }

  // looping saber hum (started once audio is unlocked)
  _startHum() {
    if (!this.saber || this.hum || !this.buffers.get(SFX.sabHum)) return;
    this._play(SFX.sabOn, 0.6);
    const src = this.ctx.createBufferSource();
    src.buffer = this.buffers.get(SFX.sabHum);
    src.loop = true;
    const g = this.ctx.createGain();
    g.gain.value = 0.18;
    src.connect(g).connect(this.out);
    src.start();
    this.hum = src;
  }

  // Nero voice line from a category; chance < 1 skips some, and lines never overlap
  say(cat, chance = 1, now = performance.now() / 1000) {
    if (this.noVoice) return; // KOTOR 2: Meetra doesn't speak with Nero's voice (user)
    const list = this.voice && this.voice[cat];
    if (!list || !list.length || Math.random() > chance || now - this.voiceT < 0.9) return;
    this.voiceT = now;
    this._play('v:' + list[(Math.random() * list.length) | 0], 0.9, 1);
  }

  // KOTOR combat voice sets (assets/audio/kvo, copied from streamsounds by the KOTOR voice step):
  // party barks and enemy shouts. set = voice-set id (voiceFor), cat = atk / bat / hit / dead / low.
  // Lines load per set on first use. Never more than one bark at a time across everyone (0.7 s
  // gap), and each speaker waits a few seconds between lines; deaths always play.
  bark(set, cat, chance = 1, speaker = null, vol = 0.8) {
    if (set === 'n_sithsoldr' && cat !== 'dead') return; // Sith troopers: only their death cry (user: the grunts never stopped)
    if (!this.ctx || !set || Math.random() > chance) return;
    const now = performance.now() / 1000;
    const urgent = cat === 'dead';
    if (!urgent && now - (this.barkT || 0) < 0.7) return;
    if (speaker && !urgent && now - (speaker._barkT || -99) < 3.5) return;
    if (!this.kvo) {
      if (!this._kvoP) this._kvoP = fetch('assets/audio/kvo/kvo.json').then((r) => r.json()).then((m) => { this.kvo = m; }).catch(() => { this.kvo = {}; });
      return;
    }
    const lines = this.kvo[set] && this.kvo[set][cat];
    if (!lines || !lines.length) return;
    this._kvoLoaded ??= new Set();
    if (!this._kvoLoaded.has(set)) {
      // first use: fetch the whole set; this line is skipped
      this._kvoLoaded.add(set);
      for (const list of Object.values(this.kvo[set])) for (const f of list) this._load('k:' + f, 'assets/audio/kvo/' + f);
      return;
    }
    // not the same battle cry twice running (kept over the page load between two parts)
    const last = cat === 'bat' && lines.length > 1 ? sessionStorage.getItem('kotordmc.lastCry') : null, pick = lines.filter((l) => l !== last);
    const f = pick[(Math.random() * pick.length) | 0];
    if (!this.buffers.get('k:' + f)) return;
    this.barkT = now;
    if (cat === 'bat') sessionStorage.setItem('kotordmc.lastCry', f);
    if (speaker) speaker._barkT = now;
    this._play('k:' + f, vol, 1);
  }
  // preload sets (stage start: party + the stage's enemies) so the first lines aren't skipped
  preloadBarks(sets) {
    const go = () => {
      this._kvoLoaded ??= new Set();
      for (const s of sets) {
        if (!s || this._kvoLoaded.has(s) || !this.kvo[s]) continue;
        this._kvoLoaded.add(s);
        for (const list of Object.values(this.kvo[s])) for (const f of list) this._load('k:' + f, 'assets/audio/kvo/' + f);
      }
    };
    if (!this.ctx) { setTimeout(() => this.preloadBarks(sets), 1000); return; }
    if (this.kvo) go();
    else (this._kvoP ||= fetch('assets/audio/kvo/kvo.json').then((r) => r.json()).then((m) => { this.kvo = m; }).catch(() => { this.kvo = {}; })).then(go);
  }
  // forced: a stage's own track (KOTOR module battle music); played, not saved as the choice
  async loadTracks(forced = null) {
    try { this.tracks = await (await fetch('assets/audio/bgm.json')).json(); } catch { this.tracks = []; }
    if (this.locked) return this.tracks; // a campaign chooses the music itself (campaign.js _music)
    if (forced && this.tracks.includes(forced)) { this.setTrack(forced, false); return this.tracks; }
    if (this.track && !this.tracks.includes(this.track)) this.track = this.tracks.find((t) => t.startsWith('mus_bat_')) || '';
    this.setTrack(this.track);
    return this.tracks;
  }

  // the end of a fight, KOTOR's way (ambientmusic.2da stinger1): the battle track's own closing piece
  // (mus_bat_x -> mus_sbat_x) plays over it while it fades, then the area's theme comes in.
  // Without that file it is just a cross-fade
  endBattle(next) {
    const cur = this.track || '';
    this._stopSting();
    this.track = next;
    const run = this._mrun = {};
    const then = () => { if (this._mrun === run) { this._stopSting(); this.setTrack(next, false, 1.5); } };
    const s = /mus_bat_/.test(cur) ? new Audio('assets/audio/bgm/' + cur.replace('mus_bat_', 'mus_sbat_').replace('.mp3', cur.startsWith('k2/') ? '.mp3' : '.wav')) : null;
    this._fade(0, s ? 0.7 : 1.6, () => { this.music.pause(); if (!s || s.error || s.paused) then(); });
    if (!s) return;
    this.sting = s;
    s.volume = this.musicVol;
    s.onended = then;
    s.onerror = () => { if (this.music.paused) then(); };
    s.play().catch(() => { if (this.sting === s) s.onerror?.(); });
  }
  _stopSting() { if (this.sting) { this.sting.onended = this.sting.onerror = null; this.sting.pause(); this.sting = null; } }
  // the music element's volume glides to k x the music volume
  _fade(k, sec, done) {
    clearInterval(this._fadeId);
    const from = this._mk ?? 1, t0 = performance.now();
    this._fadeId = setInterval(() => {
      const f = Math.min(1, (performance.now() - t0) / (sec * 1000));
      this._mk = from + (k - from) * f;
      this.music.volume = this.musicVol * this._mk;
      if (f >= 1) { clearInterval(this._fadeId); done?.(); }
    }, 40);
  }

  setTrack(t, save = true, fadeIn = 0) {
    this._mrun = null;
    this._stopSting();
    clearInterval(this._fadeId);
    this._mk = fadeIn ? 0 : 1;
    this.music.volume = this.musicVol * this._mk;
    if (fadeIn) this._fade(1, fadeIn);
    this.track = t;
    if (save) localStorage.setItem('kotordmc.bgm', t);
    if (!t) { this.music.pause(); return; }
    this.music.src = 'assets/audio/bgm/' + t;
    this.music.play().catch(() => {}); // starts after the first click/key if blocked
  }

  setSfxVolume(v) { this.sfxVol = v; localStorage.setItem('kotordmc.sfxVol', v); if (this.out) this.out.gain.value = v; }
  setMusicVolume(v) { this.musicVol = v; localStorage.setItem('kotordmc.musicVol', v); this.music.volume = v * (this._mk ?? 1); if (this.sting) this.sting.volume = v; }
}

// "mus_bat_sithbs.mp3" -> "Battle: sithbs"
export function trackLabel(t) {
  const m = t.replace('.mp3', '').match(/^mus_(bat|theme|area)_(.+)$/);
  return m ? ({ bat: 'Battle', theme: 'Theme', area: 'Area' })[m[1]] + ': ' + m[2] : t;
}

// KOTOR model -> combat voice set (streamsounds prefix, lower case)
const BODY_VOICE = {
  n_darthmalak: 'n_drth_mal', n_commm: 'n_commm', p_juhanibb: 'p_juhani', n_swoopgang: 'n_swoopgang', n_mandalorian: 'n_mndlorian',
  n_sithsoldier: 'n_sithsoldr', n_darkjedim: 'n_darkjedim', n_darkjedif: 'n_darkjedif', n_calonord: 'n_calonord', n_wookiem: 'n_wookieem',
  n_admrlsaulkar: 'n_admsaulk', n_rakata: 'n_rakata', c_rancor: 'c_rancor', n_twilekm: 'n_twilekm', n_twilekf: 'n_twilekf',
  n_walrusman: 'n_walrsman', n_rodian: 'n_rodian', n_czerkaoff: 'n_czerkaoff', n_repsold: 'p_trask', p_bastilabb: 'p_bastila',
  p_carthbb: 'p_carth', p_candbb: 'p_cand', p_zaalbar: 'p_zaalbar', p_missionbb: 'p_mission', p_joleebb: 'p_jolee',
  n_sithcomm: 'n_sithcomm', n_sithcomf: 'n_sithcomf', n_sithappren: 'n_sthapprnm', c_drdwar: 'c_drdwar', c_drdassassin: 'c_drdasasin',
  n_duros: 'n_duros', n_trandoshan: 'n_trand', n_selkath: 'n_selkath', c_drdmkfour: 'c_drdmk4', n_darthband: 'n_darkjedim', n_tusken: 'n_tusken', c_kataarn: 'c_katarn', c_kinrath: 'c_kinrath',
  // KOTOR 2
  'k2/c_bomabeast': 'k2/c_boma', 'k2/c_cannok': 'k2/c_cannok', 'k2/c_drdassassin': 'k2/c_drdasasin', 'k2/c_drdmkone': 'k2/c_drdastro', 'k2/c_drdsentry': 'k2/c_drdsntry',
  'k2/c_drdwar': 'k2/c_drdwar', 'k2/c_drexl': 'k2/c_drexl', 'k2/c_gammorean': 'k2/a_gamor', 'k2/c_hssiss': 'k2/c_hssiss', 'k2/c_khounda': 'k2/c_khounda',
  'k2/c_khoundb': 'k2/c_khoundb', 'k2/c_kinrath': 'k2/c_kinrath', 'k2/c_laigrek': 'k2/c_laigrek', 'k2/c_maalrass': 'k2/c_maalrass', 'k2/c_malbeast': 'k2/c_stormbeast',
  'k2/c_malbeastl': 'k2/c_stormbeast', 'k2/c_mk1_drd': 'k2/c_drdmk1', 'k2/c_mk2_drd': 'k2/c_drdmk2', 'k2/c_tankdroid': 'k2/c_drdtank', 'k2/c_tukata': 'k2/c_tukata',
  'k2/c_zakkeg': 'k2/c_boma', 'k2/c_verkaal': 'k2/c_cannok', 'k2/n_darkjhim': 'k2/n_darkjedim', 'k2/n_darkjlowm': 'k2/n_darkjedim', 'k2/n_darkjmidm': 'k2/n_darkjedim',
  'k2/n_darkjmidf': 'k2/n_sthapprnf', 'k2/n_darthrevan': 'k2/n_darkjedim', 'k2/n_duros': 'k2/a_duro', 'k2/n_mandalorian': 'k2/n_mndlorian',
  'k2/n_ondoffm1': 'k2/n_repoff', 'k2/n_ondsoldm1': 'k2/n_repsold', 'k2/n_quarren': 'k2/a_aliengen', 'k2/n_repsold': 'k2/n_repsold', 'k2/n_sithassn': 'k2/a_sithass',
  'k2/n_smuggler': 'k2/n_commm', 'k2/n_trandoshan': 'k2/a_trando', 'k2/n_twiassasin': 'k2/a_twifem', 'k2/n_twilekf': 'k2/a_twifem', 'k2/n_weeq': 'k2/a_weequay',
  'k2/p_attonbb': 'k2/p_atton', 'k2/p_baodurbb': 'k2/p_baodur', 'k2/p_disciplebb': 'k2/p_disciple', 'k2/p_g0t0': 'k2/p_g0t0', 'k2/p_handmaidenbb': 'k2/p_hand',
  'k2/p_hanharr': 'k2/p_hanharr', 'k2/p_hk47': 'k2/p_hk47', 'k2/p_kreiabb': 'k2/p_kreia', 'k2/p_kreiaevilbb': 'k2/p_kreia', 'k2/p_mandalorebb': 'k2/p_mand',
  'k2/p_mirabb': 'k2/p_mira', 'k2/p_visasbb': 'k2/p_visas', 'k2/p_t3m4': 'k2/p_t3m3',
};
// KOTOR 2's fighters on the plain human bodies (mercenaries, thugs) shout as its commoners do. The men's set
// is n_commm: n_commonkm is soundset.2da's Commoner_Male_Kid, a boy's voice (user: men cried out like women)
export function voiceFor(body) {
  const m = /^k2\/p([mf])b/.exec(body || '');
  return BODY_VOICE[body] || (m ? (m[1] === 'f' ? 'k2/n_commonf' : 'k2/n_commm') : null);
}
