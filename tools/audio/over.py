# Can each battle sound be heard over the busiest part of the battle theme? Compares them in the band where each sound is strongest.
from synth import *
rd = lambda n: wavfile.read(n + '.wav')[1].T / 32768
v = rd('music-battle'); busy = v[:, int(65 * SR):int(75 * SR)]; bands = [(90, 250), (250, 700), (700, 2000), (2000, 5000), (5000, 12000)]
lev = lambda x: [10 * np.log10(np.mean(filt(x, 'band', b) ** 2) + 1e-12) for b in bands]; M = lev(busy); print('music', [round(a) for a in M])
import glob
for n in sorted(f[:-4] for f in glob.glob('*.wav') if not f.startswith('music-') and f != 'sea.wav'):
    x = rd(n)[:, :int(.45 * SR)]; e = np.sqrt(np.convolve(np.mean(x, 0) ** 2, np.ones(480) / 480, 'same')); d = [a - b for a, b in zip(lev(x), M)]; print(f'{n:11} above the music by band {[round(a) for a in d]}  best {max(d):3.0f} dB  loudest at {np.argmax(e) / 48:4.0f} ms' + ('   TOO QUIET' if max(d) < 3 else ''))
