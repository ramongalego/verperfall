"""Makes every sound of the game from scratch and puts it in public/sound. Takes about a minute.
Needs Python with numpy and scipy, and Windows for the MP3 step (mp3.ps1 uses its built-in encoder).

    python tools/audio/make.py            everything
    python tools/audio/make.py music      the five pieces of music
    python tools/audio/make.py boss       one piece: map, calm, battle, elite or boss
    python tools/audio/make.py sounds     the short sounds and the sea
    python tools/audio/make.py heavy link only these short sounds
"""
import glob, os, shutil, subprocess, sys
here = os.path.dirname(os.path.abspath(__file__)); out = os.path.join(here, 'out'); to = os.path.join(here, '..', '..', 'public', 'sound'); os.makedirs(out, exist_ok=True)
MUSIC = ['map', 'calm', 'battle', 'elite', 'boss']; what = sys.argv[1] if len(sys.argv) > 1 else 'all'
jobs = [['music.py', t] for t in MUSIC if what in ('all', 'music', t)] + [['sfx.py', str(i), '3'] for i in range(3) if what in ('all', 'sounds')]
if not jobs and what.islower() and '-' != what[0]: jobs = [['sfx.py'] + sys.argv[1:]]
if not jobs: sys.exit(__doc__)
for f in glob.glob(os.path.join(out, '*.wav')) + glob.glob(os.path.join(out, '*.mp3')): os.remove(f)
running = [subprocess.Popen([sys.executable, os.path.join(here, j[0])] + j[1:], cwd=out) for j in jobs]
if any([p.wait() for p in running]): sys.exit('Something went wrong above. public/sound was not changed.')
if what in ('all', 'sounds') and os.path.exists(os.path.join(out, 'music-battle.wav')): subprocess.run([sys.executable, os.path.join(here, 'over.py')], cwd=out)
subprocess.run(['powershell', '-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', os.path.join(here, 'mp3.ps1'), '-dir', out], check=True)
made = glob.glob(os.path.join(out, '*.mp3'))
if len(made) != len(glob.glob(os.path.join(out, '*.wav'))): sys.exit('Not every file was compressed. public/sound was not changed.')
for f in made: shutil.copy(f, to)
print(f'{len(made)} files in public/sound')
