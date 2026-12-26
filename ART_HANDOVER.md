# Handover for the AI artist

You are the art director and asset creator for Vesperfall, a turn-based roguelike deckbuilder. The game is complete and playable with prototype art. Your job is how it looks. The rules, numbers and content are finished work: leave them alone.

**The direction**: gothic, hand-illustrated 90s anime, with a minimalist interface and antique woodcut-style cards.

## Read first

1. [ART_DIRECTION.md](ART_DIRECTION.md): what is decided, what the game needs, what is yours to decide.
2. [ASSET_GUIDE.md](ASSET_GUIDE.md): sizes, formats, names and where each thing lives.
3. [docs/ASSET_INVENTORY.md](docs/ASSET_INVENTORY.md): every asset, with its ID and status. Look things up here; there is no need to read it through.

## How to deliver a picture

Save it as `public/art/<ID>.webp` or `.png`. That is all. No code, no list to update. The game finds it by name and stops showing the stand-in. Enemies of acts 2 and 3 stand in as dark shades of act 1 figures (`shade` in `fighters.json`); their own `idle` replaces that at once. Do not design from the shades: they only fill the gap. Give each new figure its own `anchor` and `points`.

## What you may change

| Yes | No |
|---|---|
| `public/art/` | `src/core/` (rules) |
| `src/art/settings/` (positions, layers, effects, timing) | `src/content/` (cards, enemies, relics, numbers) |
| `src/ui/styles/` (colors, type, layout) | `tests/`, except to add new ones |
| `src/ui/cardLayouts.ts`, and the markup in `src/ui/hud.ts` and `src/ui/screens.ts` | Asset IDs |

If a design needs something from the "No" column, say so and leave it to the developer.

## Approved sequence

Focus on the Exile in Act 1. Match his approved idle, the Drowned Bride, the drowned cathedral and the Act 1 bestiary. Leave later acts, other heroes and the temporary title alone. Deliver separate PRs in order. Keep each playable and leave merging to the owner.

1. **Cards and relics (done, merged December 24, 2026).** Start with Water, Fire, Wind and Sea Grit. Follow with starting relics and boss rewards, then Ice, Lightning and Earth. Redraw the twelve older cards and Arc Lash. Finish unlocks last. Use one ink per element on warm paper, keep the bottom fifth clear and check relics at 40 pixels.
2. **Battle effects (done, merged December 24, 2026).** Capture Tidal Fist, Flame Wave and Vaporize in the real game before expanding to other hits, reactions and status effects. Use cel-painted impacts with ivory cuts and dark contours. Keep contact at 320 ms, respect Less motion and preserve rules and sounds. Changes to the effects renderer belong in this PR only.
3. **Poses (done, merged December 25, 2026).** Give the Exile a true guard. Paint attacks for all seventeen enemies in rank order, then their hit poses. End with the Exile and both boss deaths. Match idle anchors, direction and body scale.
4. **The Exile's moves (done, merged December 26, 2026).** `attack-spend`, `windup` and `attack-finisher` first: Haymaker and Break the Chain must be the most satisfying pictures in the game. Then `attack-fire`, `attack-wind` and `attack-water`, which are 97% of all blows in act 1, and the painted sheet `fx/chain-burst`, which replaces the flying pieces of chain drawn by the game. Nine outlines nobody can mix up, with no element painted into them.
5. **Guards and the rarer moves (done, merged December 26, 2026).** `defence` for the five act 1 enemies that ever defend: `barnacle-knight`, `shield-squire`, `drowned-page`, `drowned-duelist`, `glass-saint`. It must read as protected, not as hurt. Then `attack-ice`, `attack-earth` and `attack-lightning`.
6. **The Exile's portrait (done, merged December 26, 2026).** `portraits/exile`, for the hero screen. It sets the look for the other heroes later. See "Hero portraits" in the asset guide.
7. **The Lighthouse (done, merged December 26, 2026).** Twelve objects, `lighthouse/<id>`. They stand in dark niches, gray until bought. See "Lighthouse objects" in the asset guide.
8. **Events (done, merged December 26, 2026).** One picture for each of the fourteen events that can appear in act 1, `events/<id>`: the nine of act 1 and the five of any act. See "Event pictures".
9. **Symbols (done, merged December 26, 2026).** The ones act 1 shows, in `icons/`. Keep every meaning. The skull for a fight and the skull with a halo of nails for an elite are the owner's choice.
10. **Last touches of act 1 (done, merged December 26, 2026).** `fx/high-tide`, then `death` for the fifteen ordinary and elite enemies of act 1, then the shore background at full size.
11. **Three new enemies of act 1 (done, merged December 26, 2026).** Act 1 is longer now. In `fighters/<id>/`, each with `idle`, `attack`, `hit` and `death`; the crab also needs `defence`, as the only one that raises armor. `idle` first, for all three. They face left, like the others.
   - `net-mender`: an old woman, bent under her own fishing nets, with a long bone needle and red thread. The nets are full of iron hooks. She throws them to attack. She is the Lamprey Queen's mother: plain clothes, no crown.
   - `chapel-crab`: a huge hermit crab that wears a small stone chapel as its shell, with a crooked tower and dark windows. Its claws are its weapons. In `defence` it has pulled itself inside, with only a claw in the doorway.
   - `funeral-horse`: a thin, drowned black horse with wet funeral plumes and a torn harness, still dragging the broken shafts of a hearse. It rears to attack.
   - `icons/map-chest`: a small closed chest, in the style of the other map symbols.
12. **Twenty-four new cards (done, merged December 26, 2026).** `cards/<id>`, woodcuts like the others: one clear subject, one ink per element on warm paper, the bottom fifth calm. No text and no numbers. Go element by element, so each batch can be played.
   - Water: `slack-water` (a flat, still pool between two tides, with one drop about to fall), `scald` (boiling water thrown from a pail, all steam), `eddy` (a tight whirlpool seen from above), `absolution` (hands pouring clean water over a bowed head).
   - Fire: `feed-the-fire` (broken pews thrown onto a growing bonfire), `ring-of-fire` (flames in a closed ring around a small standing figure), `stoke` (an iron poker driven into glowing coals), `burn-it-all` (a whole chapel in flames, from door to spire).
   - Ice: `slow-thaw` (a thick icicle dripping, one drop falling), `bitter-cold` (a hand covered in frost, fingers curled stiff), `hoarfrost` (frost flowers spreading over a window), `brittle` (an iron sword frozen through and cracked in three).
   - Lightning: `forked-bolt` (one bolt that splits into two), `distant-thunder` (a storm far out at sea, very small under a huge sky), `lightning-rod` (a church spire taking a strike), `skyfall` (many bolts coming down at once).
   - Wind: `passing-gust` (a scarf carried past, touching nothing), `dead-calm` (a ship with slack sails on a flat sea), `headlong` (the Exile running, bent low into the wind), `flurry` (the Exile's fist three times over, one blow after another).
   - Earth: `dig-in` (two bare feet planted deep in broken ground), `sediment` (layers of earth, with bones between them), `aftershock` (a second crack opening across an old one), `last-rites` (a spade standing in a fresh grave, with a candle).

**For the polish phase, not now.** The owner is happy with this art as it is. Small things to repaint when there is time for details:

- `events/old-master`: she should look at least seventy, with a deeply lined face. Same pose, same strength.
- `events/tidal-font`: the sharp thing at the bottom looks like a ring. Make it a jagged piece of broken iron.
- `events/wedding-table`: no moon. This world has only the red light on the horizon.
- `icons/map-elite`: a real halo again, with separate nails, a clear gap around the skull and the crack in the forehead.
- `icons/mend`: the cross in the middle of the plaster is missing, so it looks like a film strip.
- `icons/thorns`: a thorny twig again. It looks like a throwing star.
- The paper of the 24 newest cards is one strip repeated down the page, with faint seams. They only show in the full-size picture.

Before any new part, pull `main` and start a fresh branch from it. Point the PR at `main`, not at another art branch.

Commit and push after every finished picture, and open the PR as a draft after the first one, so nothing is lost if you have to stop.

Keep asset IDs stable. Preserve the unclipped act and stop label, hover and selection rules. Check every batch in the playground and play a real run. Run tests, build, refresh the inventory and attach screenshots and outstanding checks to each PR.

What the screens now expect from a picture:

- **Bosses**: the map shows the boss's face in a round frame, cut from its `idle` around the `head` point in `fighters.json`. Set that point on the face, not on the hat. A boss without art shows a crown.
- **Relics**: painted relics are shown whole, with no ring, and with a faint warm glow behind them.
- **The merchant**: the goods cover the left two thirds. Keep the stall in the right third and the left side calm.
- **Rewards and the merchant**: the rules are printed under the card, so the picture is never covered there. In the hand and in the deck, short rules are printed under the numbers, and the picture gets shorter to make room: keep what matters in its upper two thirds.
- **Weight**: freezes, shakes, camera and bursts of light come from `effects.json` (`stop`, `shake`, `punch`, `flare`), not from the painted sheets. Keep the strongest drawing early in a sheet: the freeze holds it.
- **Effects**: hits play at 15 drawings a second, reactions at 12, so the peak drawing can be seen. Resonance has one sheet for each element, recoloured from the same drawings, and the cards that only give a lasting power play it on the Exile. With two enemies no sheet is wider than `pairSize`.
- **The hand**: the picture fills the card down to the name, which is always shown, with the numbers under it. A card that would set off a reaction has the reaction's name just above it. Keep card frames inside the card's top edge.
- **Poses drawn at another size**: if a body comes out larger or smaller than in `idle`, correct it with `poses` in `fighters.json` (`"poses": {"attack": 1.12}`) instead of redrawing it.

## Before you hand anything back

- `npm test` passes, and `npm run build` succeeds.
- `npm run art` reports no problems. Commit the refreshed inventory.
- The battle still reads at a glance: six elements, two enemies, health, intents.
- Anything shown on hover also shows for keyboard and controller.
- Large pictures are compressed.

If you cannot run commands, deliver the files with the right names and say they are untested.

## Good to know

- Check that nothing of the old background is left around a cut-out, and that nothing ends in a straight cut. Frost arrived with gray between its arms and Grounding with a flat-topped bolt; the developer erased both.
- Colors and type sizes in `src/ui/styles/` come from `theme.css`. Use what is there, or add a named one.
- When one picture grows out of another, remove what belonged to the first. Ice Guard and Cold Vigil arrived with the leg from Cold Shackles behind them; the developer erased it.
- Pictures never contain text. The only exception is `ui/logo`.
- Keep the same character on-model across poses. Use the approved `idle` as the reference for the others.
- Prototype pictures are smaller than the target sizes, and may all be replaced.
- Check the illustrated layout in the hand and in rewards. The picture uses cover, so keep the subject central and the bottom fifth clear.
- Colors used by canvas effects are `inks` in `effects.json`. Change them together with the element colors in `theme.css`.
