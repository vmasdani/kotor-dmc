"""Pick combat voice clips from a folder of exported WAVs (vgmstream -S 0) by shape.

Usage: python voice_pick.py <wavDir> <outDir>

Bank entries have no names, so clips are sorted by duration and loudness:
  attack: 0.25-0.75 s, loud, sharp onset (shouts on normal slashes)
  big:    0.75-1.40 s, loud (yells on finishers / Exceed / launchers)
  hurt:   0.20-0.60 s, loud, energy peaking early then dying (grunts)
Longer clips are dialogue and skipped. Chosen clips are copied (downmixed to 16-bit mono) and
listed in voice.json, the manifest game/js/audio.js reads.
"""
import json, os, shutil, struct, sys, wave
import numpy as np


def load(path):
    with wave.open(path) as w:
        n, ch, rate, sw = w.getnframes(), w.getnchannels(), w.getframerate(), w.getsampwidth()
        a = np.frombuffer(w.readframes(n), '<i2').astype(np.float32).reshape(-1, ch).mean(1) / 32768
    return a, rate


def main():
    src, out = sys.argv[1:3]
    os.makedirs(out, exist_ok=True)
    rows = []
    for f in sorted(os.listdir(src)):
        if not f.endswith('.wav'): continue
        a, rate = load(os.path.join(src, f))
        if not len(a): continue
        dur = len(a) / rate
        env = np.sqrt(np.convolve(a * a, np.ones(480) / 480, 'same'))
        rms = float(np.sqrt(np.mean(a * a)))
        peak_at = float(np.argmax(env)) / len(env)
        rows.append((f, dur, rms, peak_at))
    loud = np.percentile([r[2] for r in rows], 55)
    cats = {'attack': [], 'big': [], 'hurt': []}
    for f, dur, rms, peak in rows:
        if rms < loud: continue
        if 0.2 <= dur <= 0.6 and peak < 0.3: cats['hurt'].append(f)
        elif 0.25 <= dur <= 0.75: cats['attack'].append(f)
        elif 0.75 < dur <= 1.4: cats['big'].append(f)
    for k in cats: cats[k] = cats[k][:40]
    used = sorted({f for v in cats.values() for f in v})
    for f in used: shutil.copy(os.path.join(src, f), os.path.join(out, f))
    json.dump(cats, open(os.path.join(out, 'voice.json'), 'w'), indent=1)
    durs = np.array([r[1] for r in rows])
    print(f'{len(rows)} clips; durations p10 {np.percentile(durs, 10):.2f}s median {np.median(durs):.2f}s p90 {np.percentile(durs, 90):.2f}s')
    print({k: len(v) for k, v in cats.items()}, '->', out)


if __name__ == '__main__':
    main()
