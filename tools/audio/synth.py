# Instruments made from maths alone: no recordings, no samples. 48 kHz stereo.
import re
import numpy as np
from scipy.signal import fftconvolve, lfilter, butter, sosfilt
from scipy.ndimage import maximum_filter1d, uniform_filter1d
from scipy.io import wavfile
SR = 48000
rng = np.random.default_rng(1)
def seed(n):
    global rng; rng = np.random.default_rng(n)
STEP = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}
def m(n):
    if not isinstance(n, str): return n
    a = re.match(r'([A-G])([#b]?)(-?\d)$', n); return STEP[a[1]] + {'#': 1, 'b': -1, '': 0}[a[2]] + 12 * (int(a[3]) + 1)
hz = lambda n: 440 * 2 ** ((m(n) - 69) / 12)
db = lambda x: 10 ** (x / 20)
def filt(x, kind, f, order=2): return sosfilt(butter(order, np.array(f) / (SR / 2), kind, output='sos'), x)
def table(amps, N=4096):
    k = np.arange(1, len(amps) + 1); spec = np.zeros(N // 2 + 1, complex)
    spec[k] = amps * np.exp(2j * np.pi * rng.random(len(amps))) * N / 2
    return np.fft.irfft(spec, N)
def osc(tab, phase):
    N = len(tab); x = (phase % 1) * N; i = x.astype(np.int64) % N; return tab[i] * (1 - (x - np.floor(x))) + tab[(i + 1) % N] * (x - np.floor(x))
def wander(n, rate, depth):
    k = max(3, int(n / SR * rate) + 3); return np.interp(np.linspace(0, k - 1, n), np.arange(k), rng.normal(0, depth, k))
def env(n, attack, release, curve=1.0):
    t = np.arange(n) / SR; d = n / SR
    a = np.sin(np.pi / 2 * np.clip(t / attack, 0, 1)) ** (1 + curve); r = np.sin(np.pi / 2 * np.clip((d - t) / release, 0, 1)) ** (1 + curve)
    return a * r
def pan(x, p):  # -1 left, 1 right
    a = (p + 1) * np.pi / 4; return np.stack([x * np.cos(a), x * np.sin(a)]) * 1.2
rms = lambda x: np.sqrt(np.mean(x ** 2)) + 1e-12

# Vowel shapes of real singers: formant frequency, level in dB, width.
VOWEL = {
 ('s', 'a'): ([800, 1150, 2900, 3900, 4950], [0, -6, -32, -20, -50], [80, 90, 120, 130, 140]),
 ('s', 'o'): ([450, 800, 2830, 3800, 4950], [0, -11, -22, -22, -50], [70, 80, 100, 130, 135]),
 ('s', 'u'): ([325, 700, 2700, 3800, 4950], [0, -16, -35, -40, -60], [50, 60, 170, 180, 200]),
 ('t', 'a'): ([650, 1080, 2650, 2900, 3250], [0, -6, -7, -8, -22], [80, 90, 120, 130, 140]),
 ('t', 'o'): ([400, 800, 2600, 2800, 3000], [0, -10, -12, -12, -26], [40, 80, 100, 120, 120]),
 ('t', 'u'): ([350, 600, 2700, 2900, 3300], [0, -20, -17, -14, -26], [40, 60, 100, 120, 120]),
 ('b', 'a'): ([600, 1040, 2250, 2450, 2750], [0, -7, -9, -9, -20], [60, 70, 110, 120, 130]),
 ('b', 'o'): ([400, 750, 2400, 2600, 2900], [0, -11, -21, -20, -40], [40, 80, 100, 120, 120]),
 ('b', 'u'): ([350, 600, 2400, 2675, 2950], [0, -20, -32, -28, -36], [40, 80, 100, 120, 120]),
}
def voice_table(f0, vowel, dark=1.15):
    part = 'b' if f0 < 175 else 't' if f0 < 330 else 's'
    F, G, W = (list(v) for v in VOWEL[part, vowel]); F[0] = max(F[0], f0 * 1.02)   # singers move their lowest formant up to the note
    k = np.arange(1, max(2, int(9000 / f0)) + 1); f = k * f0
    shape = sum(db(g) / (1 + ((f - c) / (w * 1.1)) ** 2) for c, g, w in zip(F, G, W)) + db(-46)
    return table(shape * k ** -dark)
def choir(note, dur, vowel='o', voices=7, attack=0.9, release=1.4, spread=0.8, breath=0.02):
    f0 = hz(note); n = int((dur + release * 0.6) * SR); out = np.zeros((2, n)); t = np.arange(n) / SR
    for v in range(voices):
        tab = voice_table(f0, vowel, 1.05 + 0.25 * rng.random()); late = rng.uniform(0, 0.12)
        vib = 0.16 * np.clip((t - 0.5) / 1.2, 0, 1) * rng.uniform(0.6, 1.2) * np.sin(2 * np.pi * (rng.uniform(4.6, 5.7) * t + rng.random() + np.cumsum(wander(n, 2, 0.25)) / SR))
        f = f0 * 2 ** ((rng.normal(0, 0.06) + vib + wander(n, 3, 0.035)) / 12)
        x = osc(tab, np.cumsum(f) / SR + rng.random()); x = x / rms(x) * (1 + wander(n, 4, 0.07))
        x += filt(rng.normal(0, 1, n), 'band', [900, 4200]) * breath * 6
        e = env(n, attack * rng.uniform(0.8, 1.2), release); k = int(late * SR)
        if k: x = np.concatenate([np.zeros(k), x[:-k]]); e = np.concatenate([np.zeros(k), e[:-k]])
        out += pan(x * e, rng.uniform(-spread, spread))
    return out / np.sqrt(voices) * 0.2
def solo(notes, beat, vowel='a', attack=0.35, release=0.9):
    """One singer, sliding from note to note without a break. notes: [(note or None, beats)]."""
    total = sum(b for _, b in notes) * beat; n = int((total + release + 0.5) * SR); t = np.arange(n) / SR
    f = np.zeros(n); out = np.zeros(n); at = 0.0; spans = []
    for nt, b in notes:
        if nt is not None: spans.append((at, at + b * beat, hz(nt)))
        at += b * beat
    pts_t, pts_f = [], []
    for a, z, h in spans: pts_t += [a + 0.10, z - 0.04]; pts_f += [np.log2(h)] * 2
    f = np.interp(t, pts_t, pts_f); f = uniform_filter1d(f, int(0.09 * SR))
    since = np.zeros(n)
    for a, z, h in spans: i = int(a * SR); since[i:] = t[:n - i]
    vib = 0.24 * np.clip((since - 0.35) / 0.9, 0, 1) * np.sin(2 * np.pi * (5.15 * t + np.cumsum(wander(n, 2, 0.2)) / SR))
    ph = np.cumsum(2 ** (f + (vib + wander(n, 4, 0.03)) / 12)) / SR
    for j, (a, z, h) in enumerate(spans):
        joined = j + 1 < len(spans) and spans[j + 1][0] - z < 0.02; tab = voice_table(h, vowel, 1.0); after = j and a - spans[j - 1][1] < 0.02
        i, k = int(a * SR), min(n, int((z + (0.12 if joined else release)) * SR)); s = np.arange(k - i) / SR; d = z - a
        up = np.clip(s / (0.12 if after else attack), 0, 1); up = np.sin(np.pi / 2 * up) ** 2
        dn = np.clip(((d + (0.12 if joined else release)) - s) / (0.12 if joined else release * 1.2), 0, 1); dn = np.sin(np.pi / 2 * dn) ** 2
        swell = 0.78 + 0.22 * np.sin(np.pi * np.clip(s / max(d, 0.3), 0, 1))
        x = osc(tab, ph[i:k]); out[i:k] += x / rms(tab) * up * dn * swell
    out += filt(rng.normal(0, 1, n), 'band', [1200, 5000]) * 0.05 * uniform_filter1d(np.abs(out), 2400)
    return np.stack([out, out]) * 0.2
BODY = [(120, 1.0, 40), (290, 1.4, 70), (460, 1.2, 90), (720, .8, 130), (1150, .7, 220), (1900, .5, 400), (2800, .32, 600)]
def string(note, dur, players=6, attack=0.5, release=0.8, bright=1.0, spread=0.6, tremolo=0):
    f0 = hz(note); n = int((dur + release * 0.6) * SR); t = np.arange(n) / SR; out = np.zeros((2, n)); k = np.arange(1, max(2, int(8000 / f0)) + 1); f = k * f0
    shape = (sum(g / (1 + ((f - c) / w) ** 2) for c, g, w in BODY) + 0.22) / k ** (1.25 - 0.2 * bright) / (1 + (f / (2300 * bright)) ** 2)
    for p in range(players):
        tab = table(shape * rng.uniform(0.8, 1.2, len(k)))
        vib = 0.11 * np.clip((t - 0.3) / 0.8, 0, 1) * np.sin(2 * np.pi * (rng.uniform(4.8, 6) * t + rng.random()))
        x = osc(tab, np.cumsum(f0 * 2 ** ((rng.normal(0, 0.05) + vib + wander(n, 5, 0.03)) / 12)) / SR + rng.random()); x = x / rms(tab)
        x += filt(rng.normal(0, 1, n), 'band', [700, 3800]) * 0.1 * bright
        if tremolo: x *= 0.6 + 0.4 * np.sin(2 * np.pi * (rng.uniform(9, 12) * t + rng.random()))
        out += pan(x * env(n, attack * rng.uniform(0.8, 1.2), release, 0.6), rng.uniform(-spread, spread))
    return out / np.sqrt(players) * 0.2
def short_string(note, dur=0.26, players=5, bright=1.2):
    x = string(note, dur, players, 0.018, 0.2, bright, 0.5); n = x.shape[1]
    return x * np.exp(-np.arange(n) / SR * 7)
def bell(note, dur=9, soft=0.0):
    """A cast church bell: its hum an octave below, the minor third that makes bells sad, and slow beating."""
    f0 = hz(note); n = int(dur * SR); t = np.arange(n) / SR; out = np.zeros((2, n))
    for r, a, T in [(.5, .5, 15), (1, .5, 9), (1.19, .62, 7), (1.5, .22, 5), (2, 1, 6), (2.52, .3, 3), (2.66, .25, 2.6), (3.01, .35, 2.2), (3.36, .14, 1.6), (4.12, .2, 1.2), (5.36, .1, .7), (6.7, .06, .4)]:
        if f0 * r > 14000: continue
        T *= (300 / f0) ** 0.25; a *= np.exp(-soft * max(0, r - 1))
        for s in (-1, 1): out += pan(np.sin(2 * np.pi * (f0 * r + s * rng.uniform(.1, .42)) * t + rng.random() * 6) * a * 0.5 * 10 ** (-3 * t / T), s * 0.35 * rng.random())
    k = int(0.03 * SR); out[:, :k] += filt(rng.normal(0, 1, k), 'band', [800, 5000]) * np.exp(-np.arange(k) / SR * 180) * 0.5 * (1 - min(soft, 1))
    return out * np.clip((dur - t) / 0.5, 0, 1) * np.clip(t / 0.002, 0, 1) * 0.12
_harp = {}
def harp(note, T=4.5, damp=0.32):
    key = (m(note), T, damp)
    if key not in _harp:
        f0 = hz(note); D = SR / f0; N = int(D - damp - 0.01); s = D - N - damp; n = int(min(T, 5) * SR)
        if s > 1: N += 1; s -= 1
        g = 10 ** (-3 * D / (SR * T)); taps = np.convolve([1 - damp, damp], [1 - s, s]) * g
        a = np.zeros(N + 3); a[0] = 1; a[N:N + 3] = -taps
        e = np.zeros(n); b = filt(rng.normal(0, 1, N + 400), 'low', min(5200, f0 * 9), 1)[400:]; e[:N] = b; q = max(1, int(N * 0.21)); e[q:] -= np.concatenate([b, np.zeros(n)])[:n - q] * 0.9
        x = lfilter([1], a, e); x = filt(x, 'high', 60, 1); _harp[key] = x / np.max(np.abs(x)) * np.clip((n - np.arange(n)) / (0.4 * SR), 0, 1)
    return pan(_harp[key], 0) * 0.3
def glass(note, dur=4.0, attack=0.03):
    f0 = hz(note); n = int(dur * SR); t = np.arange(n) / SR; out = np.zeros((2, n))
    for r, a, T in [(1, 1, 4), (2.0, .28, 2.6), (3.01, .16, 1.6), (4.17, .07, .9), (5.43, .04, .6)]:
        for s in (-1, 1): out += pan(np.sin(2 * np.pi * f0 * r * 2 ** (s * 0.02 / 12) * t + rng.random() * 6) * a * 10 ** (-3 * t / T), s * 0.5) * 0.5
    return out * np.sin(np.pi / 2 * np.clip(t / attack, 0, 1)) ** 2 * np.clip((dur - t) / 0.3, 0, 1) * 0.22
def drum(size=1.0, hard=0.5, dur=1.6):
    n = int(dur * SR); t = np.arange(n) / SR; base = 73.42 if size >= 1 else 110. if size >= .75 else 146.8; f = base * (1 + 1.1 * np.exp(-t * 28))
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 4.2 / size) + 0.35 * np.sin(2 * np.pi * np.cumsum(f * 1.5) / SR) * np.exp(-t * 9)
    x += filt(rng.normal(0, 1, n), 'low', 380 + 900 * hard) * np.exp(-t * (26 - 8 * hard)) * (0.5 + hard)
    return pan(np.tanh(x * 1.3) * np.clip(t / 0.0015, 0, 1), 0) * 0.45
def chain(dur=0.7, links=16, low=1500, high=6500):
    n = int((dur + 0.5) * SR); out = np.zeros((2, n))
    for i in range(links):
        at = int(dur * rng.beta(1.3, 2.2) * SR); k = min(n - at, int(0.35 * SR)); t = np.arange(k) / SR; f = np.exp(rng.uniform(np.log(low), np.log(high)))
        x = sum(np.sin(2 * np.pi * f * r * t + rng.random() * 6) * a * np.exp(-t * d) for r, a, d in [(1, 1, 28), (1.47, .7, 40), (2.09, .5, 55), (2.83, .3, 80)])
        out[:, at:at + k] += pan(x * rng.uniform(.2, 1), rng.uniform(-.5, .5))
    return out * 0.05

def cathedral(T=(6.0, 5.2, 3.6, 1.9, 0.9), length=6.5, pre=0.028, seed_=99):
    r = np.random.default_rng(seed_); n = int(length * SR); t = np.arange(n) / SR; ir = np.zeros((2, n)); edges = [30, 250, 1000, 3000, 8000, 20000]
    for c in range(2):
        for i, rt in enumerate(T):
            b = sosfilt(butter(2, [edges[i] / 24000, min(.98, edges[i + 1] / 24000)], 'band', output='sos'), r.normal(0, 1, n)); ir[c] += b * 10 ** (-3 * t / rt) * [1, 1, .8, .5, .25][i]
        ir[c] *= 1 - 0.85 * np.exp(-t / 0.05)
        for _ in range(14): ir[c, int(r.uniform(.008, .11) * SR)] += r.choice([-1, 1]) * r.uniform(1.5, 5)
    ir = np.concatenate([np.zeros((2, int(pre * SR))), ir], 1); return ir / np.sqrt(np.sum(ir ** 2) / 2)
_ir = {}
def hall(kind='cathedral'):
    if kind not in _ir: _ir[kind] = cathedral() if kind == 'cathedral' else cathedral((1.9, 1.7, 1.3, .8, .4), 2.2, 0.012, 5)
    return _ir[kind]

class Mix:
    def __init__(s, length, tail=7.0): s.n = int((length + tail) * SR); s.dry = np.zeros((2, s.n)); s.wet = np.zeros((2, s.n))
    def add(s, x, t, gain=0.0, send=-6.0, p=0.0, human=0.0):
        """gain and send in dB; p moves it left or right."""
        i = max(0, int((t + (rng.normal(0, human) if human else 0)) * SR)); k = min(s.n - i, x.shape[1])
        if k <= 0: return
        y = x[:, :k] * db(gain) * np.array([[min(1, 1 - p)], [min(1, 1 + p)]]); s.dry[:, i:i + k] += y; s.wet[:, i:i + k] += y * db(send)
    def out(s, room='cathedral', low=30):
        w = np.stack([fftconvolve(s.wet[c], hall(room)[c])[:s.n] for c in range(2)]); return filt(s.dry + w, 'high', low)
def loudness(x):
    y = lfilter([1.53512485958697, -2.69169618940638, 1.19839281085285], [1, -1.69065929318241, .73248077421585], x); y = lfilter([1, -2, 1], [1, -1.99004745483398, .99007225036621], y)
    w, h = int(.4 * SR), int(.1 * SR); p = np.array([np.sum(np.mean(y[:, i:i + w] ** 2, 1)) for i in range(0, max(1, y.shape[1] - w), h)]); L = -.691 + 10 * np.log10(p + 1e-12)
    p = p[L > -70]; g = -.691 + 10 * np.log10(np.mean(p)) - 10; return -.691 + 10 * np.log10(np.mean(p[-.691 + 10 * np.log10(p) > g]))
def limit(x, top=-1.5):
    top = db(top); pk = maximum_filter1d(np.max(np.abs(x), 0), 481); g = np.minimum(1, top / (pk + 1e-9)); return x * uniform_filter1d(np.minimum(g, 1), 480)
def master(x, lufs=None, top=-1.5):
    if lufs is not None: x = x * db(lufs - loudness(x))
    return limit(x, top)
def save(name, x): wavfile.write(name + '.wav', SR, (np.clip(x, -1, 1).T * 32767).astype(np.int16))
