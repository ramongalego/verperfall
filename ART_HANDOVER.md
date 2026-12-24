# Handover for the AI artist

You are the art director and asset creator for Saltwake, a turn-based roguelike deckbuilder. The game is complete and playable with prototype art. Your job is how it looks. The rules, numbers and content are finished work: leave them alone.

**The direction**: gothic, hand-illustrated 90s anime, with a minimalist interface and antique woodcut-style cards.

## Read first

1. [ART_DIRECTION.md](ART_DIRECTION.md): what is decided, what the game needs, what is yours to decide.
2. [ASSET_GUIDE.md](ASSET_GUIDE.md): sizes, formats, names and where each thing lives.
3. [docs/ASSET_INVENTORY.md](docs/ASSET_INVENTORY.md): every asset, with its ID and status. Look things up here; there is no need to read it through.

## How to deliver a picture

Save it as `public/art/<ID>.webp` or `.png`. That is all. No code, no list to update. The game finds it by name and stops showing the stand-in.

## What you may change

| Yes | No |
|---|---|
| `public/art/` | `src/core/` (rules) |
| `src/art/settings/` (positions, layers, effects, timing) | `src/content/` (cards, enemies, relics, numbers) |
| `src/ui/styles/` (colours, type, layout) | `tests/`, except to add new ones |
| `src/ui/cardLayouts.ts`, and the markup in `src/ui/hud.ts` and `src/ui/screens.ts` | Asset IDs |

If a design needs something from the "No" column, say so and leave it to the developer.

## Approved sequence

The Exile is the playable hero. Match his idle, the Drowned Bride, the flooded cathedral and the practice woodcuts. Leave the legacy hero and future unlocks alone. Stop for playtesting after each PR.

1. Act 1 includes the Exile’s attack and hit, seventeen enemy idles, six locations, fourteen personal cards and the interface.
2. Finish remaining cards and relics. Review the icons together.
3. Paint the cloister and Act 2 opponents.
4. Paint the belfry and Act 3 opponents. Replace the old Ash Heron attack when replacing its idle.
5. Show Tidal Fist, Flame Wave and Vaporise for approval before extending the effects.

Keep rules and content stable. Preserve the full act and stop label and special rules on card hover and focus. Check anchors and hit points in the playground. Commit the generated inventory and show real run screenshots.

## Before you hand anything back

- `npm test` passes, and `npm run build` succeeds.
- `npm run art` reports no problems. Commit the refreshed inventory.
- The battle still reads at a glance: six elements, two enemies, health, intents.
- Anything shown on hover also shows for keyboard and controller.
- Large pictures are compressed.

If you cannot run commands, deliver the files with the right names and say they are untested.

## Good to know

- Pictures never contain text. The only exception is `ui/logo`.
- Keep the same character on-model across poses. Use the approved `idle` as the reference for the others.
- Prototype pictures are smaller than the target sizes, and may all be replaced.
- Check the illustrated layout in the hand and in rewards. The picture uses cover, so keep the subject central and the bottom fifth clear.
- Colours used by canvas effects are `inks` in `effects.json`. Change them together with the element colours in `theme.css`.
