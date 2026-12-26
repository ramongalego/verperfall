# Sound

Gothic, dark, ethereal, atmospheric (the user's words). Everything is in D minor, so any hit or bell fits the music under it. This is a first version and will probably change.

## Where things are

- `public/sound/<name>.mp3`: the files the game plays. To replace one, drop in a file with the same name.
- `src/fx/score.ts`: the list of sounds, how long each loop is, which music plays where, and how each enemy sounds when it attacks (blade, heavy, creature or spell).
- `src/fx/sound.ts`: plays them. `sfx` holds one function per moment.
- `tools/audio/`: makes every file from code, with no recordings. `python tools/audio/make.py` remakes all of them in about a minute; add `music`, `sounds`, one piece, such as `boss`, or short sounds by name, such as `heavy link`, to make only those. It needs numpy and scipy, and Windows for the MP3 step.

## Music

| Piece | Where |
|---|---|
| `map` | Title, Lighthouse, map, rewards, events, a won run |
| `calm` | Merchant and rest. The same piece as `map` with only harp, glass and low voices, so the two swap in the middle of a phrase |
| `battle` | Normal fights and the practice duel |
| `elite` | Elite fights: the battle theme, faster and heavier |
| `boss` | Bosses: a medieval funeral chant (Dies irae) over full organ |

Every act uses the same five for now. Winning and losing have short endings; the music waits for them.

## Weight

Sounds that make a fight feel physical. The numbers are under `feel` in `src/art/settings/effects.json`.

| Sound | When |
|---|---|
| `heavy` | A deep drum under any hit of 16 damage or more |
| `crush` | The blow that ends a fight, and the finisher |
| `guard` | Gaining Block |
| `block` | Block stopping an attack; softer when only part of it was stopped |
| `link` | A link of the chain breaking |
| `pearl` | A pearl landing in the bar after a run; each one a little higher. Also a goal met during a run |
| `reveal` | A new card or relic turning over |

Each further card of a turn hits a little higher, and each link of the chain rings the next note of the scale, so a long chain climbs.

## Replacing music

A loop must repeat without a gap, and MP3 files begin with a little silence. So each file holds half a second of the end before the start, and half a second of the start after the end. The game loops from 0.1 seconds in, for exactly the length given in `LOOPS`. Music is 160 kbit/s and everything else 128, both at a constant rate: `tests/sound.test.ts` uses that to check the lengths.

## Adding a sound

Add it to `SOUNDS` in `score.ts`, add a function to `sfx`, and call it where it happens. In `tools/audio/sfx.py`, add new sounds at the end: each one's randomness comes from its place in the list, so adding one in the middle changes the others. A sound that lands during a fight should be at least 3 dB above the battle music in some range; `over.py` prints that.
