import sys, time; from synth import *
def sweep(dur, f, width, e, tilt=0):
    """Rushing air: noise whose pitch centre f(t) and width (octaves) move over time."""
    N, H = 2048, 256; n = int(dur * SR); fr = np.fft.rfftfreq(N, 1 / SR); fr[0] = 1; w = np.hanning(N); out = np.zeros((2, n + N))
    for i in range(0, n, H):
        t = i / SR; g = np.exp(-.5 * (np.log2(fr / f(t)) / width(t)) ** 2) * (fr / 1000) ** tilt; g /= np.sqrt(np.sum(g ** 2)) + 1e-9
        for c in range(2): out[c, i:i + N] += np.fft.irfft(g * (rng.normal(0, 1, len(fr)) + 1j * rng.normal(0, 1, len(fr)))) * w * e(t) * 160
    return out[:, N // 2:N // 2 + n] * .1
def ad(a, d, p=1.0): return lambda t: min(1, t / a) ** 1.5 * np.exp(-max(0, t - a) / d) ** p
def bubbles(dur, count, lo=350, hi=1500):
    n = int((dur + .2) * SR); out = np.zeros((2, n))
    for _ in range(count):
        i = int(rng.beta(1.2, 2) * dur * SR); k = int(.12 * SR); t = np.arange(k) / SR; f = np.exp(rng.uniform(np.log(lo), np.log(hi)))
        out[:, i:i + k] += pan(np.sin(2 * np.pi * (f * t + f * 2.2 * t * t)) * np.exp(-t * f / 14) * np.clip(t / .002, 0, 1) * rng.uniform(.2, 1), rng.uniform(-.7, .7))[:, :n - i]
    return out * .16
def crackle(dur, count, lo=900, hi=5000, front=2.0):
    n = int((dur + .1) * SR); out = np.zeros((2, n))
    for _ in range(count):
        i = int(rng.beta(1, front) * dur * SR); k = int(rng.uniform(.004, .03) * SR); t = np.arange(k) / k; f = rng.uniform(lo, hi)
        out[:, i:i + k] += pan(filt(rng.normal(0, 1, k + 64), 'band', [f * .6, min(f * 1.6, 20000)])[64:] * np.exp(-t * 5) * rng.pareto(2.2) * .5, rng.uniform(-.8, .8))[:, :n - i]
    return np.tanh(out) * .4
def iron(f0, dur, parts=((1, 1, 1), (1.51, .8, .8), (2.27, .7, .6), (2.91, .5, .45), (3.83, .4, .3), (5.2, .3, .2))):
    n = int(dur * SR); t = np.arange(n) / SR; return sum(pan(np.sin(2 * np.pi * f0 * r * (1 + rng.normal(0, .004)) * t + rng.random() * 6) * a * np.exp(-t / (dur * .22 * T)), rng.uniform(-.4, .4)) for r, a, T in parts) * np.clip(t / .001, 0, 1) * .12
def paper(dur=.12): return sweep(dur, lambda t: 2600 + 9000 * t, lambda t: .7, ad(.02, .035))
C = lambda v: (lambda t: v)
S = {}
def sound(name, level, room='crypt', length=2.6):
    def add(f): S[name] = (f, level, room, length); return f
    return add
@sound('cast-water', -15.5)
def _(x): x.add(sweep(.55, lambda t: 350 * 2 ** (3.4 * t / .55), C(.7), ad(.22, .12)), 0, 0, -8); x.add(bubbles(.4, 14), .02, -2, -6)
@sound('cast-fire', -21)
def _(x): x.add(sweep(.5, lambda t: 260 * 2 ** (3 * t / .5), C(1.1), ad(.26, .1)), 0, 0, -10); x.add(crackle(.45, 26, front=.8), 0, -5, -12)
@sound('cast-wind', -21)
def _(x): x.add(sweep(.55, lambda t: 700 * 2 ** (1.8 * np.sin(np.pi * t / .55)), C(.28), ad(.2, .13)), 0, 0, -5); x.add(sweep(.55, lambda t: 2400, C(.9), ad(.24, .1)), 0, -8, -5)
@sound('hit-water', -13)
def _(x): x.add(drum(1.15, .3, .9), 0, -4, -10); x.add(drum(.5, .4, .4), 0, 0, -10); x.add(sweep(.7, lambda t: 2600 * 2 ** (-2.6 * t / .5), C(1.0), ad(.006, .13)), 0, 3, -5); x.add(bubbles(.5, 26, 300, 1200), .05, 0, -4)
@sound('hit-fire', -13)
def _(x): x.add(drum(1.0, .8, .8), 0, -4, -10); x.add(drum(.5, .8, .4), 0, 0, -10); x.add(sweep(.8, lambda t: 1500 * 2 ** (-2.4 * t / .6), C(1.4), ad(.008, .17)), 0, 3, -7); x.add(crackle(.8, 60), .03, 0, -8)
@sound('hit-wind', -14)
def _(x):
    x.add(drum(.8, .3, .5), .02, -5, -10)
    for a, p in [(0, -.6), (.07, .6), (.14, 0)]: x.add(sweep(.32, lambda t: 4200 * 2 ** (-2.2 * t / .3), C(.42), ad(.012, .06)), a, 1, -4, p)
@sound('vaporise', -12, 'cathedral', 5)
def _(x):
    x.add(drum(1.45, .6, 1.4), 0, 2, -8); x.add(sweep(1.6, lambda t: 5200 * 2 ** (-1.2 * t), C(.9), ad(.01, .38)), .01, 2, -6); x.add(crackle(.4, 24, 2500, 9000), 0, -4, -8)
    for q, nt in enumerate(['D5', 'A5', 'D6']): x.add(glass(nt, 2.4, .02), .05 + q * .05, -4 - q * 2, 0)
    x.add(choir('D4', .9, 'a', 6, .06, .9), .02, -10, 0); x.add(choir('A4', .9, 'a', 6, .06, .9), .04, -11, 0)
@sound('mist', -10.5, 'cathedral', 5)
def _(x):
    x.add(sweep(1.5, lambda t: 1500 * 2 ** (-1.5 * t), C(.8), ad(.12, .4)), 0, 0, -3); x.add(drum(1.2, .1, .9), 0, -6, -6)
    for nt, a in [('F4', 0), ('E4', .1), ('C4', .22)]: x.add(choir(nt, .7, 'u', 6, .12, .9, breath=.08), a, -1, 1)
@sound('wildfire', -12, 'cathedral', 5)
def _(x):
    x.add(drum(1.1, .9, 1), 0, 0, -9); x.add(sweep(1.5, lambda t: 420 * 2 ** (1.9 * np.sin(np.pi * min(1, t / 1.1))), C(1.2), lambda t: ad(.05, .42)(t) * (.75 + .25 * np.sin(2 * np.pi * 13 * t))), 0, 4, -8); x.add(crackle(1.4, 130, front=1.5), .04, 0, -9)
    x.add(string('D3', .8, 6, .04, .6, 1.4, .6, 1), 0, -2, -5); x.add(string('A3', .8, 6, .04, .6, 1.4, .6, 1), 0, -4, -5)
@sound('resonance', -18, 'cathedral', 5)
def _(x):
    for q, nt in enumerate(['D5', 'A5', 'D6', 'F6']): x.add(glass(nt, 3), q * .07, -q * 1.5, 0, (-1) ** q * .4)
    x.add(harp('D4'), 0, -2, -3); x.add(harp('A4'), .07, -3, -3)
@sound('hurt', -12)
def _(x): x.add(drum(1.25, .9, .9), 0, -3, -10); x.add(drum(.5, 1, .35), 0, 1, -10); x.add(sweep(.3, lambda t: 3600 * 2 ** (-6 * t), C(.7), ad(.004, .05)), 0, 1, -8); x.add(short_string('D2', .3, 6, 1.6), 0, 3, -6); x.add(short_string('Eb3', .3, 6, 1.6), 0, -1, -6)
@sound('block', -14)
def _(x): x.add(iron(294, 1.3), 0, 2, -5); x.add(iron(440, .9), .006, -4, -5); x.add(drum(.85, .5, .5), 0, -3, -10); x.add(chain(.35, 9), .05, -4, -5)
@sound('fall', -10.5, 'cathedral', 6)
def _(x):
    x.add(drum(1.6, .5, 1.6), .28, 1, -5); x.add(chain(.6, 22), .1, 0, -4); x.add(sweep(1.6, lambda t: 900 * 2 ** (-1.6 * t), C(.9), ad(.25, .4)), 0, -2, -3)
    for nt, a in [('F4', 0), ('D4', .2), ('A3', .42)]: x.add(choir(nt, .6, 'o', 6, .1, 1.1), a, 0, 1)
@sound('bell', -14.5, 'cathedral', 8)
def _(x): x.add(bell('D3', 7), 0, 0, -3)
@sound('end-turn', -18, 'cathedral', 6)
def _(x): x.add(bell('D4', 4, .5), 0, 0, -2); x.add(harp('D3'), 0, -4, -4)
@sound('win', -17, 'cathedral', 8.5)
def _(x):
    for q, nt in enumerate(['D3', 'A3', 'D4', 'F#4', 'A4', 'D5']): x.add(harp(nt), .1 * q, 0, -3, (q - 2.5) * .15)
    for (b, a, vs) in [(1.3, 0, 'G3 Bb3 D4 G4'), (2.4, 1.25, 'D3 A3 D4 F#4')]:
        for nt in vs.split(): x.add(choir(nt, b, 'a', 6, .3, 1.3), a, 1, -2)
    x.add(bell('D3', 6, .3), 1.25, -3, 0); x.add(solo([('Bb4', 1.2), ('A4', 2.2)], 1, 'a', .3), .05, 0, 0)
@sound('lose', -17, 'cathedral', 10)
def _(x):
    x.add(bell('D3', 8), 0, 2, 0); x.add(bell('C#3', 7), 1.7, -1, 0)
    for nts, a, b in [('D3 A3 F4', .2, 1.6), ('C#3 G3 E4', 1.8, 1.6), ('A2 E3 A3', 3.4, 2.4)]:
        for nt in nts.split(): x.add(choir(nt, b, 'u', 7, .5, 1.6), a, 0, 0)
@sound('pick', -25)
def _(x): x.add(paper(), 0, -2, -14); x.add(harp('A4', 2), .015, 0, -6)
@sound('draw', -29)
def _(x): x.add(paper(.14), 0, 0, -14)
@sound('move', -27, length=1.2)
def _(x): x.add(glass('D6', .5, .003), 0, -4, -10); x.add(paper(.05), 0, -2, -20)
@sound('keep', -23, 'cathedral', 5)
def _(x): x.add(harp('D4'), 0, 0, -4); x.add(harp('F4'), .09, 0, -4); x.add(harp('A4'), .18, 0, -4); x.add(glass('D6', 2), .2, -8, 0)
@sound('deny', -17, length=1.2)
def _(x): x.add(drum(.7, .2, .25), 0, -2, -14); x.add(short_string('D2', .16, 3, .8), 0, 2, -12); x.add(short_string('G#2', .16, 3, .8), 0, 0, -12)
def glide(f0, f1, dur, a=.01, vib=0):
    n = int(dur * SR); t = np.arange(n) / SR; f = f0 * (f1 / f0) ** (t / dur) * 2 ** (vib * np.sin(2 * np.pi * 6 * t) / 12); ph = 2 * np.pi * np.cumsum(f) / SR
    return pan((np.sin(ph) + .3 * np.sin(2.01 * ph)) * np.clip(t / a, 0, 1) * np.clip((dur - t) / (dur * .6), 0, 1) ** 1.5, 0) * .16
def buzz(dur, f0=92, f1=60, gate=26, e=None):
    """Electric arc: a harsh low buzz that cuts in and out at random."""
    n = int(dur * SR); t = np.arange(n) / SR; ph = np.cumsum(f0 * (f1 / f0) ** (t / dur) * 2 ** (wander(n, 40, 1.6) / 12)) / SR; x = 2 * (ph % 1) - 1 + rng.normal(0, .5, n)
    g = np.interp(np.arange(n), np.arange(0, n + SR // gate, SR // gate), rng.choice([0, .25, 1, 1], len(np.arange(0, n + SR // gate, SR // gate))) * 1.0)
    x = filt(x, 'band', [700, 9000]) * g * (np.exp(-t / (dur * .35)) if e is None else np.array([e(v) for v in t[::64]]).repeat(64)[:n]); return np.stack([x, np.roll(x, 31)]) * .5
def shards(dur, count, lo=1500, hi=5200):
    n = int((dur + .5) * SR); out = np.zeros((2, n))
    for _ in range(count):
        i = int(rng.beta(1, 2.6) * dur * SR); x = iron(np.exp(rng.uniform(np.log(lo), np.log(hi))), .45, ((1, 1, .7), (1.71, .5, .4), (2.4, .3, .3))); k = min(n - i, x.shape[1]); out[:, i:i + k] += x[:, :k] * rng.uniform(.2, 1)
    return out
def rumble(dur, lo=60, hi=240, rough=9, e=None):
    n = int(dur * SR); x = np.stack([filt(rng.normal(0, 1, n), 'band', [lo, hi]) for _ in range(2)]); t = np.arange(n) / SR
    return x * np.clip(1 + wander(n, rough, .6), 0, 3) * np.clip(t / .03, 0, 1) * (np.exp(-t / (dur * .35)) if e is None else np.array([e(v) for v in t[::64]]).repeat(64)[:n]) * .7
# ---- the other three elements
@sound('cast-ice', -18)
def _(x): x.add(sweep(.5, lambda t: 2200 * 2 ** (1.6 * t / .5), C(.35), ad(.24, .1)), 0, -4, -6); [x.add(glass(nt, .9, .04), a, -3, -3, p) for nt, a, p in [('A5', 0, -.4), ('D6', .08, .3), ('F6', .16, 0)]]
@sound('cast-lightning', -19)
def _(x): x.add(buzz(.42, 70, 150, 34, lambda t: min(1, t / .3) ** 1.5 * (t < .4)), 0, 0, -10); x.add(crackle(.4, 30, 2500, 10000, .7), 0, -2, -10)
@sound('cast-earth', -13)
def _(x): x.add(rumble(.55, 90, 420, 16, ad(.25, .1)), 0, 2, -10); x.add(crackle(.45, 34, 350, 1500, .8), 0, 0, -10)
@sound('hit-ice', -13)
def _(x): x.add(drum(.5, .6, .4), 0, 0, -10); x.add(drum(1.1, .3, .6), 0, -7, -10); x.add(shards(.35, 16), 0, 4, -5); x.add(crackle(.2, 22, 2500, 9000), 0, 0, -8)
@sound('hit-lightning', -13)
def _(x): x.add(drum(.5, 1, .35), 0, 0, -10); x.add(sweep(.25, lambda t: 5200 * 2 ** (-7 * t), C(1.6), ad(.002, .035)), 0, 6, -6); x.add(buzz(.45, 120, 60, 40), .01, -2, -8); x.add(crackle(.5, 26, 3000, 11000), .03, -3, -8)
@sound('hit-earth', -12)
def _(x): x.add(drum(1.35, .7, 1.1), 0, 0, -10); x.add(drum(.6, .7, .4), 0, 0, -10); x.add(rumble(.7, 80, 380, 14), 0, 1, -8); x.add(crackle(.7, 60, 250, 1700), .02, 3, -8)
@sound('freeze', -14, 'cathedral', 5)
def _(x):
    x.add(sweep(.9, lambda t: 1200 * 2 ** (2.6 * min(1, t / .5)), C(.45), ad(.05, .25)), 0, 0, -4); x.add(drum(1.4, .2, 1), 0, -5, -6); x.add(shards(.7, 26, 1800, 5400), .05, 2, -3)
    for q, nt in enumerate(['D5', 'F5', 'A5', 'E6']): x.add(glass(nt, 3, .01), .03 * q, -2 - q, 0, (-1) ** q * .4)
@sound('conduction', -13, 'cathedral', 4.5)
def _(x):
    x.add(drum(.9, .7, .8), 0, 0, -9); x.add(buzz(.9, 150, 70, 30), 0, 1, -7); x.add(bubbles(.6, 40, 500, 2400), .02, 1, -4)
    for a, p in [(0, -.6), (.12, .6), (.25, 0)]: x.add(glide(2400, 500, .3), a, -6, -4, p)
    x.add(harp('A4', 3), 0, 0, -3); x.add(harp('D5', 3), .06, 0, -3)
@sound('mudslide', -12, 'cathedral', 4.5)
def _(x): x.add(drum(1.4, .4, 1.3), 0, 0, -9); x.add(drum(.6, .4, .4), 0, -2, -9); x.add(rumble(1.3, 70, 330, 8, ad(.12, .45)), 0, 4, -8); x.add(bubbles(1.0, 46, 150, 600), .03, 4, -5); x.add(sweep(1.1, lambda t: 900 * 2 ** (-1.8 * t), C(1), ad(.05, .3)), 0, 0, -6)
@sound('melt', -13, 'cathedral', 4.5)
def _(x):
    x.add(drum(.9, .5, .7), 0, -1, -9); x.add(sweep(1.4, lambda t: 6500 * 2 ** (-1.1 * t), C(.7), ad(.01, .45)), 0, 1, -6); x.add(bubbles(.9, 24, 700, 2200), .15, 0, -3); x.add(crackle(.6, 40), 0, -2, -8)
    for f, a in [(1174.7, 0), (880, .06), (698.5, .12)]: x.add(glide(f, f * .5, 1.1, .01, .4), a, -4, -1)
@sound('overload', -11, 'cathedral', 5.5)
def _(x):
    x.add(drum(1.6, 1, 1.6), 0, 1, -7); x.add(drum(.5, 1, .4), 0, 1, -8); x.add(sweep(1.4, lambda t: 2600 * 2 ** (-2.6 * t), C(1.9), ad(.004, .22)), 0, 7, -6); x.add(buzz(.8, 110, 45, 32), .04, 0, -6); x.add(crackle(1.3, 110), .03, 0, -8)
    for nt in ('D3', 'A3', 'D4'): x.add(string(nt, .7, 5, .02, .7, 1.4, .6, 1), 0, -5, -3); x.add(choir(m(nt) + 12, .5, 'a', 5, .04, .9), .03, -9, 0)
@sound('magma', -12, 'cathedral', 5)
def _(x): x.add(drum(1.5, .5, 1.4), 0, 0, -8); x.add(drum(.6, .5, .4), 0, -2, -9); x.add(rumble(1.7, 55, 260, 7, ad(.06, .6)), 0, 4, -8); x.add(bubbles(1.4, 34, 110, 340), .05, 7, -6); x.add(crackle(1.4, 70, 600, 3200, 1.2), .05, 0, -8); x.add(choir('D3', .9, 'o', 6, .15, 1), .05, -5, 0)
@sound('shatter', -12, 'cathedral', 4.5)
def _(x): x.add(drum(.5, 1, .4), 0, 0, -9); x.add(drum(1.2, .6, .8), 0, -4, -9); x.add(sweep(.25, lambda t: 6000 * 2 ** (-6 * t), C(1.5), ad(.002, .04)), 0, 5, -6); x.add(shards(1.1, 80, 1300, 5600), 0, 5, -4); x.add(buzz(.35, 130, 70, 40), 0, -3, -8)
@sound('blizzard', -14, 'cathedral', 5)
def _(x):
    x.add(sweep(1.8, lambda t: 900 * 2 ** (1.2 * np.sin(2 * np.pi * .9 * t)), C(.3), ad(.12, .6)), 0, 3, -4, -.3); x.add(sweep(1.8, lambda t: 1700 * 2 ** (.9 * np.sin(2 * np.pi * .7 * t + 2)), C(.22), ad(.2, .5)), 0, 0, -4, .4)
    x.add(drum(1.2, .2, .9), 0, -5, -8); x.add(shards(1.2, 22, 2400, 6000), .05, -3, -3); x.add(choir('A4', .9, 'u', 6, .12, 1), .02, -5, 0); x.add(choir('E5', .9, 'u', 6, .16, 1), .08, -8, 0)
@sound('permafrost', -13, 'cathedral', 4.5)
def _(x): x.add(drum(1.35, .5, 1.2), 0, 0, -8); x.add(iron(196, 1.2), 0, 0, -5); x.add(rumble(.9, 80, 300, 12), 0, 0, -8); x.add(shards(.6, 24, 1500, 5000), .04, 2, -4); x.add(glass('D5', 2.5, .01), .04, -3, 0)
@sound('tempest', -13, 'cathedral', 5)
def _(x):
    x.add(drum(1.6, .8, 1.5), 0, -1, -6); x.add(rumble(2, 45, 200, 5, ad(.05, .7)), 0, 4, -5); x.add(sweep(1.4, lambda t: 600 * 2 ** (2.2 * np.sin(np.pi * min(1, t / 1.2))), C(.5), ad(.1, .4)), 0, 2, -4); x.add(buzz(.4, 130, 60, 38), 0, -1, -7)
    for q, nt in enumerate(['D4', 'A4', 'D5', 'F5', 'A5']): x.add(harp(nt, 3), .1 + q * .055, 0, -3, (q - 2) * .2)
@sound('grounding', -13, 'cathedral', 4)
def _(x): x.add(glide(3200, 90, .28, .002), 0, 0, -6); x.add(buzz(.4, 180, 50, 36), 0, 0, -8); x.add(drum(1.4, .7, 1.2), .05, 0, -8); x.add(drum(.6, .7, .4), .05, 0, -8); x.add(crackle(.6, 40, 250, 1600), .06, 1, -8)
@sound('sandstorm', -14, 'cathedral', 4.5)
def _(x): x.add(sweep(1.5, lambda t: 2400 * 2 ** (.8 * np.sin(2 * np.pi * 1.1 * t)), C(.6), lambda t: ad(.08, .45)(t) * (.7 + .3 * np.sin(2 * np.pi * 9 * t))), 0, 3, -7); x.add(crackle(1.4, 240, 1800, 8000, 1.4), 0, -2, -10); x.add(rumble(1.2, 90, 300, 8), 0, 0, -8); x.add(drum(1.1, .3, .8), 0, -4, -9)
# ---- enemies: each swing builds for a quarter of a second, then the hit lands
@sound('swing-blade', -16)
def _(x): x.add(sweep(.36, lambda t: 1400 * 2 ** (5 * t), C(.4), ad(.2, .04)), 0, 0, -8); x.add(iron(1568, .7, ((1, 1, 1), (1.43, .6, .7), (2.2, .5, .5))), .04, -15, -4)
@sound('swing-heavy', -16)
def _(x): x.add(sweep(.42, lambda t: 260 * 2 ** (3 * t), C(.8), ad(.22, .05)), 0, 2, -8); x.add(chain(.3, 14, 900, 4200), 0, 0, -7); x.add(rumble(.4, 70, 240, 12, ad(.2, .06)), 0, -2, -10)
@sound('swing-creature', -16)
def _(x):
    n = int(.42 * SR); t = np.arange(n) / SR; ph = np.cumsum(115 * 2 ** (.9 * np.sin(np.pi * t / .42)) * 2 ** (wander(n, 45, 1.3) / 12)) / SR; g = (2 * (ph % 1) - 1) * (.55 + .45 * np.sin(2 * np.pi * 31 * t))
    g = sum(filt(g, 'band', b) * a for b, a in [((420, 700), 1), ((1000, 1500), .8), ((2300, 3300), .5)]); x.add(pan(g * np.sin(np.pi * np.clip(t / .42, 0, 1)) ** .7, 0) * .7, 0, 0, -6); x.add(sweep(.36, lambda t: 900 * 2 ** (3 * t), C(.5), ad(.2, .05)), 0, -3, -8)
@sound('swing-spell', -13, 'cathedral', 3)
def _(x): c = choir('D4', .22, 'a', 5, .2, .06) + 0; x.add(c, 0, 2, -5); x.add(choir('Eb4', .22, 'a', 5, .2, .06), 0, -1, -5); x.add(sweep(.34, lambda t: 1500 * 2 ** (4 * t), C(.5), ad(.22, .03)), 0, 0, -6)
# ---- small moments
@sound('burn', -17)
def _(x): x.add(drum(.6, .4, .3), 0, -3, -10); x.add(sweep(.5, lambda t: 700 * 2 ** (1.5 * t), C(1.1), ad(.03, .13)), 0, 2, -8); x.add(crackle(.6, 44), 0, 1, -8)
@sound('mend', -18, 'cathedral', 4.5)
def _(x): [x.add(harp(nt, 3), q * .07, 0, -3) for q, nt in enumerate(['F4', 'A4', 'D5'])]; x.add(choir('D4', .6, 'o', 5, .15, .9), 0, -4, 0); x.add(choir('A4', .6, 'o', 5, .15, .9), 0, -5, 0)
@sound('enrage', -13, 'cathedral', 5)
def _(x): x.add(drum(1.6, .8, 1.5), 0, 0, -6); [x.add(string(nt, .9, 6, .05, .6, 1.5, .6, 1), 0, -1, -4) for nt in ('D2', 'D3', 'Eb3', 'A3')]; x.add(choir('D3', .8, 'a', 7, .1, .9), 0, 0, 0); x.add(choir('Eb3', .8, 'a', 7, .1, .9), .05, -3, 0)
@sound('gold', -22)
def _(x): [x.add(iron(f, .8, ((1, 1, 1), (1.36, .7, .8), (2.09, .5, .5), (2.8, .3, .3))), a, q, -6, p) for f, a, q, p in [(2349, 0, 0, -.3), (2793, .07, -2, .2), (2637, .12, -4, 0), (3520, .19, -5, .4)]]; x.add(paper(.08), 0, -6, -14)
@sound('step', -21, 'cathedral', 3.5)
def _(x):
    for a, q, p in [(0, 0, -.15), (.36, -2, .15)]: x.add(drum(.8, .2, .3), a, -4 + q, -5, p); x.add(sweep(.32, lambda t: 1500 * 2 ** (-2 * t), C(.9), ad(.012, .07)), a, -1 + q, -3, p); x.add(bubbles(.22, 9, 500, 1600), a + .03, -1 + q, -2, p)
@sound('upgrade', -17, 'cathedral', 5)
def _(x): x.add(iron(1174.7, 1.6), 0, 0, -3); x.add(iron(1174.7, 1.6), .24, 1, -3); x.add(crackle(.3, 16, 3000, 9000), .24, -4, -8); [x.add(glass(nt, 2.6), .3 + q * .08, -3, 0) for q, nt in enumerate(['D5', 'A5', 'D6'])]
# ---- weight: these lie under or over the sounds above
@sound('heavy', -12, length=2.2)
def _(x):
    # Under a hard hit: a deep drum with a crack of wood on top.
    x.add(drum(1.5, 1, 1.1), 0, 3, -10); x.add(drum(.5, 1, .3), 0, 0, -12); x.add(sweep(.3, lambda t: 1900 * 2 ** (-5 * t), C(1.3), ad(.002, .04)), 0, 2, -8); x.add(crackle(.16, 18, 500, 2600), 0, 2, -10)
@sound('crush', -10, 'cathedral', 5)
def _(x):
    # The last blow: everything at once, then the hall answers.
    x.add(drum(1.6, 1, 1.4), 0, 5, -9); x.add(drum(.5, 1, .35), 0, 5, -9); x.add(sweep(.9, lambda t: 2400 * 2 ** (-3.2 * t), C(1.7), ad(.003, .12)), 0, 7, -7)
    x.add(shards(.5, 26, 700, 3000), .01, -2, -5); x.add(chain(.5, 14), .06, -3, -5); [x.add(string(nt, .5, 5, .01, .9, 1.5, .6, 1), 0, -11, -3) for nt in ('D2', 'D3', 'A3')]
@sound('guard', -19, length=1.8)
def _(x):
    # A shield comes up: leather, then a short ring.
    x.add(drum(.6, .5, .3), 0, -2, -12); x.add(sweep(.18, lambda t: 700 * 2 ** (6 * t), C(.7), ad(.06, .03)), 0, 0, -10); x.add(iron(587.3, .8, ((1, 1, 1), (1.5, .7, .7), (2.25, .4, .5))), .03, -3, -6)
@sound('link', -19, length=2.4)
def _(x):
    # One link gives way. The note is D, so the game can play it higher as the chain goes on.
    x.add(chain(.03, 5, 2200, 7000), 0, 4, -10); x.add(iron(1174.7, .8, ((1, 1, 1), (2.0, .5, .6), (3.01, .3, .4))), .005, 3, -8); x.add(glass('D5', 1.6, .003), .005, -2, -5); x.add(drum(.5, .7, .2), 0, -4, -14)
@sound('pearl', -24, length=1.6)
def _(x):
    # A pearl drops into the bar: a small round tap and one clear note. The note is D, and the game plays it higher as the bar fills.
    x.add(glass('D5', 1.0, .002), 0, 0, -6); x.add(harp('D5', 1.2), 0, -3, -6); x.add(drum(.35, .8, .12), 0, -6, -16)
@sound('reveal', -16, 'cathedral', 5.5)
def _(x):
    # Something new turns over: a card's weight, then the chord opens upwards.
    x.add(paper(.14), 0, 2, -12); x.add(drum(1.1, .3, 1.0), .04, -3, -8); x.add(bell('D4', 4, .5), .05, -6, 0)
    for q, nt in enumerate(['D4', 'A4', 'D5', 'F5', 'A5']): x.add(harp(nt, 3.5), .05 + q * .055, -q * .6, -2, (q - 2) * .15)
    x.add(glass('D6', 2.6), .32, -6, 0); x.add(choir('D4', .9, 'a', 5, .2, 1.2), .05, -7, 2); x.add(choir('A4', .9, 'a', 5, .2, 1.2), .05, -9, 2)
def sea(L=32):
    """The flooded nave: slow swells, water against stone, far drips and a draught in the arches. Loops like the music."""
    seed(77); mx = Mix(L)
    for q in range(5):
        a = q * L / 5 + rng.uniform(-.8, .8); d = rng.uniform(6.5, 8); x = sweep(d, lambda t, d=d: 260 * 2 ** (1.7 * np.sin(np.pi * t / d) ** 2), C(1.0), lambda t, d=d: np.sin(np.pi * t / d) ** 2); mx.add(x, a % L, rng.uniform(-3, 0), -6, rng.uniform(-.5, .5))
    for q in range(4): d = rng.uniform(7, 10); c = rng.uniform(420, 640); mx.add(sweep(d, lambda t, d=d, c=c: c * 2 ** (.35 * np.sin(2 * np.pi * .23 * t)), C(.09), lambda t, d=d: np.sin(np.pi * t / d) ** 2), q * L / 4 + rng.uniform(0, 2), -13, -3, rng.uniform(-.7, .7))
    for _ in range(13): mx.add(bubbles(.05, 1, 700, 2300), rng.uniform(0, L), rng.uniform(-8, -1), 2, rng.uniform(-.8, .8))
    for _ in range(9): mx.add(bubbles(.6, 7, 250, 800), rng.uniform(0, L), rng.uniform(-10, -5), -2, rng.uniform(-.7, .7))
    n = L * SR; x = mx.out('cathedral', 60); y = x[:, :n].copy(); y[:, :x.shape[1] - n] += x[:, n:]; y = np.concatenate([y[:, -SR // 4:], y, y[:, :SR // 4]], 1); return master(y, -30)
if __name__ == '__main__':
    # `sfx.py 0 3` makes every third sound, so three can run side by side; `sfx.py heavy link` makes those two.
    t0 = time.time(); only = [a for a in sys.argv[1:] if a in S]; part, parts = (0, 1) if only else (int(v) for v in (sys.argv[1:] + ['0', '1'])[:2])
    if part == 0 and not only: save('sea', sea())
    for i, (name, (f, level, room, length)) in enumerate(S.items()):
        if i % parts != part or (only and name not in only): continue
        seed(40 + i); mx = Mix(length, 0); f(mx); x = mx.out(room if room == 'cathedral' else 'crypt', 40); x = x + filt(x, 'high', 2500, 1) * .35
        n = x.shape[1]; x *= np.clip((n - np.arange(n)) / (.35 * SR), 0, 1); h = int(.1 * SR); r = np.sqrt(np.convolve(np.mean(filt(x, 'high', 90) ** 2, 0), np.ones(h) / h, 'valid').max()); x = limit(x * db(level) / r, -1.5)
        e = np.cumsum(np.sum(x ** 2, 0)); keep = min(n, int(np.searchsorted(e, e[-1] * (1 - 2e-6)) + .1 * SR)); x = x[:, :keep] * np.clip((keep - np.arange(keep)) / (.1 * SR), 0, 1)
        w = x.mean(0); s = np.abs(np.fft.rfft(w)) ** 2; fr = np.fft.rfftfreq(len(w), 1 / SR); en = np.sqrt(np.convolve(w ** 2, np.ones(480) / 480, 'same'))
        print(f'{name:11} {keep / SR:4.1f}s  peak {20 * np.log10(np.abs(x).max()):6.1f} dB  loudest at {np.argmax(en) / SR * 1000:5.0f} ms  starts {np.argmax(np.abs(w) > np.abs(w).max() * .1) / SR * 1000:4.0f} ms  centre {(s * fr).sum() / s.sum():5.0f} Hz  below 90 Hz {100 * s[fr < 90].sum() / s.sum():3.0f}%'); save(name, x)
    print(f'made in {time.time() - t0:.0f}s')
