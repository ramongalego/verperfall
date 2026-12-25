# Vesperfall

A turn-based roguelike deckbuilder about chaining elemental reactions. A run is three acts of nine stops with branching paths. Fights pay gold and a choice of 1 of 4 cards; elites and bosses add relics. You play as the Exile, whose mixed reactions build Momentum; the Saint, the Widow and the Penitent are planned. You have 4 actions and 6 cards a turn, and some fights have two enemies, each with its own mark. Reactions also break the links of the Exile's chain, and a broken chain gives one free blow against everything. Every run, won or lost, earns pearls that buy permanent upgrades in the Lighthouse, and fills in the Collection.

| Command | What it does |
|---|---|
| `npm run dev` | Play at http://localhost:5190, reloading as files change |
| `npm test` | Rules, maps, saves, art names and settings, and a step-by-step comparison with the original prototype |
| `npm run build` | Makes `dist/` for a website and `dist/Vesperfall.html`, one file that opens with a double click |
| `npm run sim 400` | Bots play 400 runs at three upgrade levels. Add `detail` for numbers per enemy, `hero=<id>` for another hero |
| `npm run art` | Refreshes `docs/ASSET_INVENTORY.md`, the list of every image, its size and its status |

The game was first called Saltwake. The saved games in the browser still use that name, so nobody loses progress.

Run `npm install` once first. Node 24 or newer.

**Working on the art?** Start with [ART_HANDOVER.md](ART_HANDOVER.md). With `npm run dev` running, the art playground is at http://localhost:5190/art.html.

## Where things are

- `src/core/`: the rules. No screen code, no `Math.random`, no timers. An action takes a state and returns new ones plus events to animate.
- `src/content/`: heroes, cards, enemies, relics and events, as plain data.
- `src/art/`: the typed list of every image (`manifest.ts`) and all art settings (`settings/*.json`): characters, scenes, effects, timing, positions.
- `src/ui/`: screens. `battle.ts` runs the fight, `hud.ts` draws the pieces around the fighters, `card.ts` and `cardLayouts.ts` make cards, `collection.ts` is the Collection, `screens.ts` is everything else, `styles/` holds the look. `app.ts` (one level up) handles saving, windows and focus.
- `src/fx/`: `battlefield.ts` shows what a fight announces, using `fighter.ts`, `vfx.ts`, particles and sound. Music and sounds are explained in [docs/SOUND.md](docs/SOUND.md).
- `src/input/`: keyboard, controller and pointer, turned into the same few commands.
- `src/dev/` and `art.html`: the art playground, for development only.
- `tools/`: bots, simulator, asset inventory, single-file build.

## Common changes

- **Balance**: change numbers in `src/content/`, then run `npm run sim`. Targets for the full-turn planner: about 15 to 20% wins with no upgrades, about 75 to 80% with every upgrade, and 85 to 90% of runs without upgrades past the first act, whose two bosses each beat it about one time in nine. The one-card-ahead bot should pass the first act about one time in three and almost never win without upgrades. The drafter, which also tests every card it is offered, should win clearly more than the planner.
- **Enemy attacks**: every enemy has a `rise`, the attack it gains each turn, so fights start gently and long ones turn deadly. That, attacks that `pierce` Block, and Freeze working in full only once per enemy and never on a boss keep a deck from winning on Block alone. After changing cards or enemies, check that decks of mostly attacks and mostly Block both still win (`playRun`'s `style`). More enemy health hurts Block decks most, because their long fights run into the rising attacks; a lower `rise` with a higher first attack helps them back.
- **Elites** should be a gamble: worth it for a healthy player, a mistake for a hurt one. Compare the same run played on with an elite and with a normal fight at the next stop.
- **First fight**: always a single enemy, at 85% of its health (`FIRST_FIGHT` in `src/core/run.ts`), because a starting deck is slow. Check the first fight by itself after raising enemy health: a bomb that goes off on turn three hurts far more when the fight lasts one turn longer.
- **Map**: `src/core/map.ts`. Every map has an elite, a merchant and two events; every start can reach a rest, and even after three stops a merchant is still ahead, when there is gold to spend. Every start also meets its first fork within two stops. A route crosses about three real forks.
- **High tide**: `src/content/tides.ts`. About a third of an act's ordinary fights are marked with it on the map (`FLOODED` in `src/core/map.ts`): after every second turn a wave leaves an element on everyone, and the fight pays more gold. Each act has its own entry; acts 2 and 3 have none yet.
- **Elements on the hero**: an enemy with a `brand` trait leaves its element on the hero when an attack gets through the Block, and so does the tide. Attacks then deal `BRANDED` more until a card that gives Block washes it off. If that card has another element, washing also counts as a mixed reaction.
- **Bosses change once**: the `second` trait names the enemy a boss becomes at half health. The new shape is an ordinary entry under `forms` in `src/content/enemies.ts`, with its own attacks and traits, and uses the same pictures. What a boss says is in `LINES`.
- **Finisher**: `finisher` in a hero's entry: how many mixed reactions fill it, its damage and its words. A reaction that repeats the last one does not count, which is what keeps Water into Fire from being the answer to everything. Bots use it in about 7 of 10 boss fights and 1 of 6 ordinary ones.
- **Collection**: `Meta.seen`, filled by `witness()` in `src/core/meta.ts` after every step of a run. New cards and enemies enter it by themselves.
- **New card**: add a line to `src/content/cards.ts`. Cards cost 1 action unless they set `cost`.
- **New hero**: the steps are at the top of `src/content/heroes.ts`: health, starting elements, a deck, a rule, a finisher, a line of story, unlocks, and cards marked with `hero`. `tests/heroes.test.ts` checks every hero in the list by itself. Then tune with `npm run sim 600 hero=<id>` to the same targets as the others. A second hero also needs a screen to choose one; `app.startRun` already takes the hero's id.
- **Hero cards**: cards with `hero` are only offered to that hero, and every card choice holds at least one. `unlocks` lists the ones that open after the first, second and third finished run (at least three fights won).
- **Card choices**: always 1 of 4, set once by `CHOICES` in `src/core/run.ts`.
- **Element pacing**: `openElements` in `src/core/run.ts`. Runs start with the hero's own elements (three for the Exile), one more joins after the third stop, then one per act. The order of the rest is random. `docs/HEROES.md` has the plan for which hero gets which elements.
- **Permanent upgrades**: `src/content/lighthouse.ts`. New cards and relics can be locked behind it there.
- **Cards that hit all**: set `sweep: true`. Damage, burn, weaken and Freeze then reach both enemies, and the card reacts with each one's mark.
- **New event**: add it to `src/content/events.ts`; `act` ties it to one act, and about half of an act's events are its own. A choice can cost or give HP, maximum HP, gold, relics, cards to upgrade, remove, trade or copy (`times` for more than one), Sea Grit that stays in the deck (`grit`), a fight that guards a relic (`fight`) or a card choice (`cards`). One Sea Grit costs about as much as a relic gives, so use it sparingly.
- **New enemy**: add it to its act in `src/content/enemies.ts`. `minor` enemies only appear in pairs, listed under `pairs` in the same file. A new kind of trait also needs handling in `src/core/combat.ts`.
- **New art**: save the file in `public/art/` under its ID from `docs/ASSET_INVENTORY.md`. See `ASSET_GUIDE.md`.

`tests/parity.test.ts` runs the prototype's untouched script beside the new rules. If it fails, the original fight has changed.
