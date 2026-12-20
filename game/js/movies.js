// KOTOR's prerendered movies: where each one plays. Converted at setup from your own install
// (tools/kotor_movies.ps1 -> assets/movies/<game>/<name>.mp4); one that is missing is passed over.
// The places are the ones the games' own scripts give. '<campaign>:<part>': before / after that part;
// '<campaign>:<part>:<step>': after that step and its lines.
export const MOVIES = {
  // ---------- KOTOR ----------
  'endar:0': { before: ['k1/01a'] },                      // the crawl, the Endar Spire under attack
  'endar:1': { after: ['k1/01c'] },                       // the escape pod
  'tarisUpper:0': { before: ['k1/01f'] },                 // the first vision
  'swoop:2': { after: ['k1/02'] },                        // what Bastila remembers
  'davik:0': { before: ['k1/03'], after: ['k1/05', 'k1/06a', 'k1/05_1c'] }, // Malak has Taris razed, the Ebon Hawk gets out
  'dantEnclave:0': { before: ['k1/05_2a'], after: ['k1/09'] }, // Dantooine, the vision of Revan and Malak
  'dantRuins:1': { after: ['k1/05_2c'] },                 // the Ebon Hawk leaves Dantooine: once aboard (user), after the Council
  'manAhto:0': { before: ['k1/0b', 'k1/05_5a'] },         // each Star Map is seen in a vision on the way
  'hrakert:0': { before: ['k1/23a'] },
  'manRift:1:0': ['k1/26a'],                              // the harvester goes up
  'manRift:2': { after: ['k1/23b', 'k1/05_5c'] },         // after Bandon, back in the sub (user: the way out after the Rift)
  'tatAnchorhead:0': { before: ['k1/0a', 'k1/05_3a'] },
  'tatooine:1': { after: ['k1/05_3c'] },
  'kasWalkway:0': { before: ['k1/0c', 'k1/05_4a'] },
  'kashyyyk:0': { before: ['k1/22a'] },                   // the basket down
  'kasChuundar:0': { before: ['k1/22b'] },
  'kasChuundar:last': { after: ['k1/05_4c'] },
  'korDreshdae:0': { before: ['k1/0d', 'k1/05_7a'] },
  'korriban:2': { after: ['k1/05_7c'] },
  'leviathan:0': { before: ['k1/17'] },
  // (leviathan:4, who you were: in the middle of Malak's words, campaign.js)
  'leviathan:4': { after: ['k1/17a'] },
  'lehonBeaches:1': { before: ['k1/33', 'k1/05_8a'] },
  'lehonTemple:3:0': ['k1/05_8e'],                        // Bastila leaves
  'lehonTemple:3': { after: ['k1/05_8c'] },
  'starforge:0': { before: ['k1/50', 'k1/43'] },
  'starforge:2': { before: ['k1/50b'] },
  'starforge:3': { after: ['k1/56b'] },
  // ---------- KOTOR 2 ----------
  'peragus:0': { before: ['k2/permov01', 'k2/permov02'] },
  'perDorms:0': { after: ['k2/permov03'] },               // the Harbinger comes in
  'perEscape:2': { before: ['k2/permov04'], after: ['k2/permov05'] },
  // (perEscape:3, the asteroid field: in the middle of the cockpit scene, campaign_k2.js)
  'citadel:0': { before: ['k2/telmov01'] },
  'citCzerka:last': { after: ['k2/telmov03', 'k2/telmov04', 'k2/telmov05', 'k2/telmov06'] }, // shot down over Telos
  'telosBase:last': { after: ['k2/telmov07', 'k2/telmov11', 'k2/telmov12'] },
  'telosAcademy:last': { after: ['k2/telmov14'] },
  'narRefugees:0': { before: ['k2/narmov01'] },
  'narYacht:0': { before: ['k2/narmov05', 'k2/narmov06'] },
  'narYacht:2': { after: ['k2/narmov07'] },
  'dxunJungle:0': { before: ['k2/narmov02', 'k2/ondscn02', 'k2/ondscn03', 'k2/ondmov03'] },
  'ondIziz:0': { before: ['k2/ondmov05'] },
  'ondIziz:5': { after: ['k2/ondmov06'] },
  'ondIziz:last': { after: ['k2/ondmov04'] },
  'danKhoonda:0': { before: ['k2/narmov04', 'k2/scnmov01'], after: ['k2/danmov01'] },
  'danBattle:0': { before: ['k2/khomov05'] },
  'danBattle:last': { after: ['k2/danmov02'] },
  'korValley:0': { before: ['k2/kormov01'] },
  'korTomb:last': { after: ['k2/kormov02'] },
  'dxunTomb:0': { before: ['k2/ondmov03'] },
  'ondSiege:0': { before: ['k2/ondmov07'] },
  'ondSiege:last': { after: ['k2/ondmov06', 'k2/ondmov04'] },
  'danCouncil:0': { before: ['k2/danmov01'], after: ['k2/danmov02'] },
  'danCouncil:1': { after: ['k2/telmov15'] },
  'danCouncil:2': { after: ['k2/malmov01b', 'k2/malmov02'] },
  'telSiege:2:4': ['k2/malmov03'],
  'telSiege:2': { after: ['k2/malmov04'] },
  'nihRavager:1': { after: ['k2/malmov05'] },
  'nihRavager:2': { after: ['k2/telmov02', 'k2/hypmov01'] },
  'malSurface:0': { before: ['k2/malmov07', 'k2/malmov08'] },
  'malTrayus:4': { after: ['k2/malmov11a', 'k2/malmov11b', 'k2/malmov12'] }, // the last one is the credits
};

// before / after a part (its last part may be written 'last')
export function partMovies(camp, part, count, when) {
  const a = MOVIES[`${camp}:${part}`], b = part === count - 1 ? MOVIES[`${camp}:last`] : null;
  return [...((a && a[when]) || []), ...((b && b[when]) || [])];
}

// plays them one after the other over the whole window; then() comes once, whatever happens
export class MoviePlayer {
  constructor(g, names, then) {
    this.g = g; this.names = names.slice(); this.then = then; this.t = 0;
    const el = this.el = document.createElement('div');
    el.id = 'movie';
    el.innerHTML = '<video playsinline></video><small>A / Space: skip</small>';
    document.body.appendChild(el);
    this.v = el.querySelector('video');
    const m = g.audio?.music;
    this.musicOn = !!m && !m.paused;
    m?.pause();
    this.v.onended = this.v.onerror = () => this._next();
    this.key = (e) => { if (['Space', 'Enter', 'Escape'].includes(e.code)) { e.preventDefault(); this.skip(); } };
    addEventListener('keydown', this.key);
    this._next();
  }
  async _next() {
    if (this.over) return;
    const n = this.names.shift();
    if (this.url) { URL.revokeObjectURL(this.url); this.url = null; }
    if (!n) { this._end(); return; }
    const id = this.id = {};
    try {
      // whole file first: the mod's little server has no byte ranges
      const r = await fetch(`assets/movies/${n}.mp4`);
      if (!r.ok) throw 0;
      const b = await r.blob();
      if (this.over || this.id !== id) return;
      this.url = URL.createObjectURL(new Blob([b], { type: 'video/mp4' }));
      this.v.src = this.url; this.t = 0;
      this.v.volume = Math.min(1, this.g.audio?.sfxVol ?? 1);
      this.v.muted = false;
      try { await this.v.play(); } catch (e) {
        if (this.over || this.id !== id) return;
        this.v.muted = true; await this.v.play(); // sound not allowed before the first key or click: pictures at least
        const on = () => { this.v.muted = false; removeEventListener('pointerdown', on); };
        addEventListener('pointerdown', on);
      }
    } catch (e) { if (!this.over && this.id === id) this._next(); }
  }
  // one press: the next movie, or on with the game. Not in the first moments: the press that ended a
  // conversation must not swallow the movie behind it
  skip() { if (this.t > 0.6) { this.t = 0; this.v.pause(); this._next(); } }
  tick(dt, input) { this.t += dt; if (input.uiPressed('jump') || input.uiPressed('melee')) this.skip(); }
  _end() {
    if (this.over) return;
    this.over = true;
    removeEventListener('keydown', this.key);
    this.v.pause(); this.v.removeAttribute('src');
    this.el.remove();
    if (this.musicOn) this.g.audio.music.play().catch(() => {});
    this.then?.();
  }
}
