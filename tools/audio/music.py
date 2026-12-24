import sys, time, json; from synth import *
def organ(note, dur, attack=0.12, release=0.35, ranks=((.5, .5), (1, 1), (2, .5), (3, .16), (4, .2))):
    f0 = hz(note); n = int((dur + release) * SR); t = np.arange(n) / SR; out = np.zeros((2, n))
    for r, a in ranks:
        for s in (-1, 1): out += pan(sum(np.sin(2 * np.pi * f0 * r * h * 2 ** (s * .035 / 12) * t + rng.random() * 6) * a / h ** 1.7 for h in (1, 2, 3)), s * .6)
    return out * env(n, attack, release, 0) * 0.08
def tied(parts, beats):
    """[(note or None)] per chord -> [(note, start, beats)], holding notes that stay the same."""
    out = []; at = 0
    for nt, b in zip(parts, beats):
        if nt and out and out[-1][0] == nt and abs(out[-1][1] + out[-1][2] - at) < 1e-6 and out[-1][2] < 9: out[-1][2] += b
        elif nt: out.append([nt, at, b])
        at += b
    return out
class Song:
    def __init__(s, beat, beats): s.beat, s.L, s.stems, s.air, s.thin = beat, beats * beat, {}, 1.0, .25
    def stem(s, name, lufs):
        s.stems[name] = [Mix(s.L), lufs]; return s.stems[name][0]
    def render(s, lufs):
        n = int(round(s.L * SR)); tot = np.zeros((2, n)); s.done = {}
        for name, (mx, want) in s.stems.items():
            x = mx.out(); y = x[:, :n].copy(); tail = x[:, n:2 * n]; y[:, :tail.shape[1]] += tail   # the echo of the end rings over the start, so it loops
            y *= db(want - loudness(y)); s.done[name] = y; tot += y
        w = np.concatenate([tot[:, -2 * SR:], tot, tot[:, :2 * SR]], 1); w = w + filt(w, 'high', 1700, 1) * s.air - filt(w, 'low', 62) * s.thin
        s.around = limit(w * db(lufs - loudness(w[:, 2 * SR:-2 * SR])))[:, 3 * SR // 2:-3 * SR // 2]; return s.around[:, SR // 2:-SR // 2]
def nave(calm=False):
    """Map: 24 bars of 4 at 60 a minute. The calm version keeps only harp, glass and the low voices, and stays in step with the full one."""
    seed(11); B = 1.0; s = Song(B, 96)
    # bass, tenor, alto, soprano
    ch = [('D3 A3 D4 F4', 8), ('D3 Bb3 D4 F4', 4), ('D3 Bb3 D4 G4', 4), ('C3 A3 C4 F4', 4), ('C3 G3 C4 E4', 4), ('G2 Bb3 Eb4 G4', 4), ('A2 A3 D4 E4', 2), ('A2 A3 C#4 E4', 2),
          ('D3 A3 D4 F4', 4), ('G2 Bb3 D4 G4', 4), ('C3 G3 E4 G4', 4), ('F2 A3 C4 A4', 4), ('Bb2 Bb3 D4 F4', 4), ('E3 Bb3 D4 G4', 4), ('A2 A3 D4 E4', 4), ('A2 A3 C#4 E4', 4),
          ('D3 A3 D4 -', 4), ('D3 Bb3 Eb4 -', 4), ('D3 A3 D4 -', 4), ('D3 Bb3 D4 F4', 4), ('G2 Bb3 D4 -', 4), ('F2 A3 D4 -', 4), ('G2 Bb3 Eb4 G4', 4), ('A2 A3 C#4 G4', 4)]
    beats = [b for _, b in ch]; c = s.stem('choir', -24); lo = s.stem('low strings', -30)
    for i, (vow, p) in enumerate([('u', -.35), ('o', .3), ('o', -.2), ('o', .15)]):
        if calm and i > 1: continue
        for nt, at, b in tied([None if x == '-' else x for x in [q.split()[i] for q, _ in ch]], beats):
            c.add(choir(nt, b * B, vow if calm or not 32 <= at < 64 else 'a' if i else 'o', 6, 1.3, 2.0, .5), at * B, [1, -1, -1.5, 0][i], 0, p)
            if i == 0: lo.add(string(m(nt) - (12 if m(nt) >= 45 else 0), b * B, 4, 1.2, 1.8, .55), at * B, 0, -5)
    if calm: s.air = .3; s.stems['choir'][1] = -26; s.stems['low strings'][1] = -36
    v = Mix(1) if calm else s.stem('voice', -21.5)
    v.add(solo([('A4', 2), ('D5', 2), ('Bb4', 3), ('A4', 1), ('G4', 2), ('C5', 2), ('A4', 3.5), (None, .5), ('D5', 2), ('F5', 2), ('E5', 2), ('D5', 2), ('E5', 3), ('D5', 1), ('C#5', 3.4)], B), 32 * B, 0, 1)
    v.add(solo([('D5', 3), (None, 1), ('Eb5', 2.5), ('D5', 1.5), ('A4', 3)], B, 'u'), 64 * B, -4, 1)
    h = s.stem('harp', -24 if calm else -28); at = 0
    for q, b in ch:
        ns = sorted({m(x) for x in q.split() if x != '-'}); ns = ns + [x + 12 for x in ns[1:]]
        up = [0, 2, 3, 1, 4, 3, 5, 2] if 32 <= at < 64 else [0, 2, 3, 4]
        step = .5 if 32 <= at < 64 else 1
        for k in range(int(b / step)):
            if at >= 12: h.add(harp(ns[up[k % len(up)] % len(ns)]), (at + k * step) * B, rng.uniform(-3, 0) + (2 if k == 0 else 0), -2, .25 * np.sin(k), .012)
        at += b
    g = s.stem('glass', -35 if calm else -31)
    for a, nt in [(4, 'A5'), (5.5, 'F5'), (7, 'E5'), (12, 'D5'), (13.5, 'G5'), (15, 'F5'), (22, 'E5'), (23, 'G5'), (28.5, 'E5'), (30, 'C#5'), (72, 'A5'), (73.5, 'F5'), (75, 'E5'), (77, 'D5'), (78.5, 'F5'), (81, 'D5'), (82.5, 'G5'), (86, 'A5'), (87, 'F5'), (90, 'Bb5'), (93, 'G5')]:
        g.add(glass(nt), a * B, 0, 3, rng.uniform(-.4, .4), .015)
    b = Mix(1) if calm else s.stem('bell', -27)
    for a, nt, q in [(0, 'D3', 0), (32, 'D3', -1), (64, 'D3', -2), (80, 'G3', -7)]: b.add(bell(nt, 10, .35), a * B, q, 1, -.2)
    ce = Mix(1) if calm else s.stem('cello', -23.5); at = 64
    for nt, bt in [('A3', 4), ('Bb3', 3), ('A3', 1), ('F3', 4), ('D3', 2), ('F3', 2), ('G3', 3), ('A3', 1), ('A3', 2), ('F3', 2), ('G3', 2), ('Bb3', 2), ('A3', 3), ('G3', 1)]:
        ce.add(string(nt, bt * B, 2, .3, .7, 1.05, .2), at * B, 0, -1, .2); at += bt
    chords = []; [chords.extend([q] * int(bt)) for q, bt in ch]; return s, s.render(-22.5 if calm else -20), chords
def vigil(heavy=False):
    """Battle: 32 bars of 4 at 96 a minute, felt as 3+3+2. The heavy version, for elites, is faster, with organ, shaking strings and more drums throughout."""
    seed(29 if heavy else 23); B = .57 if heavy else .625; s = Song(B, 128); s.air, s.thin = 1.9, .45
    V = {'Dm': 'D3 A3 D4 F4', 'Bb': 'Bb2 Bb3 D4 F4', 'Gm': 'G2 Bb3 D4 G4', 'A4': 'A2 A3 D4 E4', 'A': 'A2 A3 C#4 E4', 'F': 'F2 A3 C4 F4', 'C': 'C3 G3 C4 E4', 'Eb': 'Eb3 Bb3 Eb4 G4', 'EbD': 'D3 Bb3 Eb4 G4'}
    bars = 'Dm Dm Bb Bb Gm Gm A4 A | Dm Bb F C Gm Dm Eb A | Dm EbD Dm EbD Gm Bb A4 A | Dm Bb F C Gm Eb A4 A'.replace('|', '').split()
    c = s.stem('choir', -24)
    for i, p in enumerate([-.35, .3, -.2, .15]):
        for nt, at, b in tied([V[x].split()[i] for x in bars], [4] * 32):
            loud = at >= 64 or (heavy and at >= 32)
            c.add(choir(nt, b * B, 'a' if loud else 'o', 6, .45 if loud else .9, 1.0, .5), at * B, [1, -1, -1.5, 0][i] + (0 if loud else -5), -2, p)
    o = s.stem('short strings', -23)
    for k, x in enumerate(bars):
        if 16 <= k < (20 if heavy else 22): continue
        r, t, a, sp = [m(y) for y in V[x].split()]; r = r - 12 if r >= 50 else r; third = [y for y in (t, a, sp) if (y - r) % 12 in (3, 4, 5)][0]; fifth = r + 7
        pat = [r, fifth, r + 12, r, fifth, r + 12, third if third < 60 else third - 12, fifth]
        if heavy and k % 2: pat[5:] = [r + 12, r + 13 if x in ('Dm', 'A', 'A4') else r + 14, r + 12]
        for j, nt in enumerate(pat): o.add(short_string(nt, .24, 4, 1.25 if j in (0, 3, 6) else .9), (k * 4 + j * .5) * B, (2 if j in (0, 3, 6) else -3) + (-4 if k < 4 else 0), -9, .25 if j % 2 else -.25, .006)
    lo = s.stem('low strings', -27)
    for nt, at, b in tied([V[x].split()[0] for x in bars], [4] * 32): lo.add(string(m(nt) - (12 if m(nt) >= 45 else 0), b * B, 5, .25, .5, .9), at * B, 0, -10)
    vi = s.stem('violins', -23); at = 32
    for nt, b in [('A4', 2), ('D5', 2), ('F5', 3), ('D5', 1), ('C5', 2), ('A4', 2), ('G4', 2), ('E5', 2), ('D5', 2), ('Bb4', 2), ('A4', 3), ('G4', 1), ('G4', 2), ('Bb4', 2), ('A4', 2), ('C#5', 2)]:
        vi.add(string(nt, b * B, 7, .16, .4, 1.1, .7), at * B, 0, -4); at += b
    at = 96
    for nt, b in [('F4', 4), ('F4', 4), ('A4', 4), ('G4', 4), ('Bb4', 4), ('Bb4', 4), ('A4', 4), ('G4', 2), ('E4', 2)]: vi.add(string(nt, b * B, 7, .3, .5, 1, .7, 1), at * B, -4, -4); at += b
    v = s.stem('voice', -21)
    v.add(solo([('D5', 3), ('E5', 1), ('F5', 3), ('D5', 1), ('C5', 2), ('F5', 2), ('E5', 3), ('C5', 1), ('D5', 2), ('G5', 2), ('G5', 2), ('Eb5', 2), ('E5', 2), ('D5', 2), ('C#5', 3.5)], B, 'a', .2, .7), 96 * B, 0, -1)
    v.add(solo([('D5', 4), ('Eb5', 3), ('D5', 1), ('A4', 4), ('Bb4', 3), ('A4', 1), ('G4', 3.5)], B, 'o', .3, .8), 64 * B, -5, 3)
    og = s.stem('organ', -28)
    if heavy: s.stems['organ'][1] = -25
    for k in list(range(0 if heavy else 16, 32)):
        ns = V[bars[k]].split(); og.add(organ(m(ns[0]) - (12 if m(ns[0]) >= 45 else 0), 4 * B * .97), k * 4 * B, 2, -3)
        for y in ns[1:]: og.add(organ(y, 4 * B * .97), k * 4 * B, -4, -3)
    d = s.stem('drums', -22.5)
    if heavy: s.stems['drums'][1] = -20.5
    for k in range(32):
        hits = {0: [(0, 0, 1.15)] if k % 2 == 0 else [(0, -5, 1.15), (3, -6, .85)], 1: [(0, 0, 1.15), (1.5, -5, .85), (3, -4, .75)], 2: [(0, 2, 1.35)], 3: [(0, 1, 1.25), (1.5, -4, .85), (3, -3, .75)]}[k // 8]
        if heavy: hits = hits + [(1.5, -4, 1.0), (3, -3, 1.0), (.5, -11, .7), (2.5, -10, .7)][: 4 if k >= 8 else 2]
        if k % 8 == 7: hits = hits + [(2.5, -7, .8), (3.5, -4, .8)]
        for a, q, z in hits: d.add(drum(z, .45), (k * 4 + a) * B, q, -5, 0, .004)
    b = s.stem('bell', -29)
    for a in (0, 64, 96): b.add(bell('D3', 8, .1), a * B, 0, 0, .3)
    ch = s.stem('chain', -38)
    for k in range(0 if heavy else 8, 32, 2 if heavy else 4): ch.add(chain(.5), (k * 4 + 14) * B, 0, 0, rng.uniform(-.6, .6))
    chords = []; [chords.extend([V[x]] * 4) for x in bars]; return s, s.render(-18 if heavy else -19), chords
def bishop():
    """Boss: 32 bars of 4 at 76 a minute. A medieval funeral chant (Dies irae, 13th century) over full organ, with a lament in the middle."""
    seed(37); B = 60 / 76; s = Song(B, 128); s.air, s.thin = 1.6, .4
    V = {'Dm': 'D3 A3 D4 F4', 'C': 'C3 G3 C4 E4', 'Bb': 'Bb2 Bb3 D4 F4', 'Gm': 'G2 Bb3 D4 G4', 'Am': 'A2 A3 C4 E4', 'F': 'F2 A3 C4 F4', 'A': 'A2 A3 C#4 E4', 'A/C#': 'C#3 A3 C#4 E4', 'F/C': 'C3 A3 C4 F4', 'G/B': 'B2 G3 D4 G4', 'A4': 'A2 A3 D4 E4'}
    half = 'Dm Dm C Dm Bb Gm C Am Dm Dm F Gm Gm Bb A A'.split(); lament = 'Dm Dm A/C# A/C# F/C F/C G/B G/B Bb Bb A4 A Gm Gm A A'.split(); H = half + half + lament + half   # one chord every two beats
    chant = [('F4', 1), ('E4', 1), ('F4', 1), ('D4', 1), ('E4', 1), ('C4', 1), ('D4', 2), ('F4', 1), ('F4', 1), ('G4', 1), ('F4', 1), ('E4', 1), ('D4', 1), ('C4', 1), ('E4', 1), ('F4', 1), ('E4', 1), ('D4', 2), ('A3', 1), ('C4', 1), ('Bb3', 1), ('A3', 1), ('G3', 1), ('A3', 1), ('C4', 1), ('D4', 1), ('E4', 2), ('C#4', 2)]
    c = s.stem('chant', -21)
    for part, gain in [(0, 0), (1, 1), (3, 2)]:
        at = part * 32
        for nt, b in chant:
            for up, q in ([(-12, 0), (0, -5)] if part == 0 else [(-12, -3), (0, 0), (12, -5 if part == 1 else -3)]): c.add(choir(m(nt) + up, b * B, 'o' if part == 0 else 'a', 5, .16, .55, .4), at * B, gain + q, -7, -.15 if up < 0 else .15, .01)
            at += b
    k = s.stem('choir', -26)
    for i, p in enumerate([-.35, .3, -.2, .15]):
        for nt, at, b in tied([V[x].split()[i] for x in H], [2] * 64):
            if at >= 32: k.add(choir(nt, b * B, 'u' if 64 <= at < 96 else 'a', 5, .5, 1.1, .5), at * B, -3 if 64 <= at < 96 else 0, -2, p)
    o = s.stem('organ', -22)
    for nt, at, b in tied([V[x].split()[0] for x in H], [2] * 64): o.add(organ(m(nt) - (12 if m(nt) >= 45 else 0), b * B * .98, .06), at * B, 3 if not 64 <= at < 96 else -6, -7)
    for j, x in enumerate(H):
        if 32 <= j < 48: continue
        for y in V[x].split()[1:]: o.add(organ(y, 2 * B * .97, .05, .3), j * 2 * B, -5 if j < 16 else -2, -7)
        for y in V[x].split()[2:] if j >= 48 else []: o.add(organ(m(y) + 12, 2 * B * .97, .05, .3), j * 2 * B, -8, -7)
    st = s.stem('short strings', -23)
    for j, x in enumerate(H):
        if not (16 <= j < 32 or j >= 48): continue
        r = m(V[x].split()[0]); r = r - 12 if r >= 50 else r
        for q, nt in enumerate([r, r + 12, r + 7, r + 12, r, r + 12, r + 7, r + 13 if x in ('Dm', 'A') else r + 12]): st.add(short_string(nt, .2, 4, 1.25 if q % 4 == 0 else .9), (j * 2 + q * .25) * B, 2 if q % 4 == 0 else -3, -9, .25 if q % 2 else -.25, .006)
    t = s.stem('shaking strings', -27)
    for i in (1, 2, 3):
        for nt, at, b in tied([V[x].split()[i] for x in lament], [2] * 16): t.add(string(nt, b * B, 6, .5, .8, 1.1, .7, 1), (64 + at) * B, 0, -3)
    v = s.stem('voice', -20.5)
    v.add(solo([('D5', 3), ('E5', 1), ('E5', 2), ('C#5', 2), ('F5', 3), ('E5', 1), ('D5', 2), ('B4', 2), ('D5', 3), ('F5', 1), ('E5', 4), ('D5', 2), ('Bb4', 2), ('C#5', 3.4)], B, 'a', .35, .9), 64 * B, 0, 0)
    v.add(solo([('A4', 2), ('D5', 2), ('E5', 2), ('F5', 2), ('F5', 2), ('G5', 2), ('G5', 2), ('E5', 2), ('A5', 3), ('F5', 1), ('A5', 2), ('G5', 2), ('G5', 2), ('F5', 2), ('E5', 2), ('C#5', 1.8)], B, 'a', .2, .6), 96 * B, 0, -1)
    d = s.stem('drums', -21)
    for bar in range(32):
        for a, q, z in {0: [(0, 0, 1.35)] if bar % 2 == 0 else [], 1: [(0, 1, 1.35), (1.5, -6, .8), (2, -2, 1.1), (3.5, -6, .8)], 2: [(0, -5, 1.15), (.5, -9, 1.15)], 3: [(0, 2, 1.35), (1, -6, .8), (1.5, -5, .8), (2, 0, 1.2), (3, -5, .8), (3.5, -4, .8)]}[bar // 8]: d.add(drum(z, .5), (bar * 4 + a) * B, q, -4, 0, .004)
    b = s.stem('bell', -27)
    for a, nt in [(0, 'D3'), (8, 'D3'), (16, 'D3'), (24, 'A2'), (32, 'D3'), (64, 'D3'), (96, 'D3'), (112, 'D3')]: b.add(bell(nt, 9, .1), a * B, 0, 0, .25)
    chords = []; [chords.extend([V[x]] * 2) for x in H]; return s, s.render(-18), chords
def check(name, s, x, chords):
    print(f'{name}: {x.shape[1] / SR:.1f}s  loudness {loudness(x):.1f}  peak {np.abs(x).max():.2f}  mono/stereo {rms(x.mean(0)) / rms(x):.2f}  seam jump {np.abs(x[:, 0] - x[:, -1]).max():.4f} (usual {np.percentile(np.abs(np.diff(x[0])), 99):.4f})')
    w = x.mean(0); S = np.abs(np.fft.rfft(w)) ** 2; f = np.fft.rfftfreq(len(w), 1 / SR); print('  balance dB ', {k: round(10 * np.log10(S[(f >= a) & (f < z)].sum() / S.sum()), 1) for k, a, z in [('<60', 0, 60), ('60-150', 60, 150), ('150-500', 150, 500), ('500-2k', 500, 2000), ('2k-6k', 2000, 6000), ('>6k', 6000, 24000)]})
    n = int(s.beat * SR * 4); low = []
    for b in range(len(chords) // 4):
        q = w[b * n:(b + 1) * n]; P = np.abs(np.fft.rfft(q * np.hanning(len(q)), 2 ** 19)) ** 2; fr = np.fft.rfftfreq(2 ** 19, 1 / SR); u = (fr > 60) & (fr < 1100)
        pc = np.round(69 + 12 * np.log2(fr[u] / 440)).astype(int) % 12; c = np.bincount(pc, P[u], 12); want = {m(y) % 12 for z in chords[b * 4:b * 4 + 4] for y in z.split() if y != '-'}; share = sum(c[i] for i in want) / c.sum(); low.append(share)
    print('  share of sound on the chord, per bar', ' '.join(f'{int(v * 100)}' for v in low))
    lv = [20 * np.log10(rms(x[:, i * n:(i + 1) * n])) for i in range(len(chords) // 4)]; print('  level per bar', ' '.join(f'{v:.0f}' for v in lv))
if __name__ == '__main__':
    t = time.time(); f = {'map': nave, 'battle': vigil, 'calm': lambda: nave(True), 'elite': lambda: vigil(True), 'boss': bishop}[sys.argv[1]]; s, x, ch = f(); check(sys.argv[1], s, x, ch); save('music-' + sys.argv[1], s.around); print(f'  made in {time.time() - t:.0f}s')
