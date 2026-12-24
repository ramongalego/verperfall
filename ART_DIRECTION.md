# Art direction

What the owner has decided, what the game needs from the art, and what is still open. How to deliver files is in [ASSET_GUIDE.md](ASSET_GUIDE.md).

## Decided

- **Overall**: gothic dark fantasy, hand-illustrated, in the spirit of 90s anime.
- **Interface**: minimalist. As little permanent text and decoration as the game can be played with.
- **Cards**: antique woodcut prints. The picture carries the card; details appear when a card is pointed at or selected.
- **Text** in the game uses British spelling and is always real text, never part of a picture.

Use the Exile, the Drowned Bride, the flooded cathedral and the twelve original woodcuts as the visual reference. Match the Exile’s white forelock, torn floral robe, sash, bare feet and broken chain across poses. Keep the dark contour legible against blue stone. Set ivory serif text on ink washes with thin brass rules and reserve oxblood for actions and danger.

Water curls into foam, fire tapers into tongues, ice splinters into facets, lightning forks, wind forms crescents and earth breaks into blocks. Each move gets a distinct central silhouette in one ink. Leave the lower fifth of the warm paper clear for live stats. Use the illustrated layout and preserve the special rules on pointer and controller focus.

## The world, as the game tells it

A drowned coast, an abbey the sea took, and something burning at the top of it. The player is the Exile, a shackled fighter washed ashore. A run climbs through three acts:

| Act | Name | Scene ID | Mood |
|---|---|---|---|
| 1 | The Drowned Shore | `shore` | Tide, salt, wet stone |
| 2 | The Sunken Cloister | `cloister` | Flooded halls, faith gone wrong |
| 3 | The Ashen Belfry | `belfry` | Height, ash, embers |

The last enemy is the Ash Heron, a huge bird with a censer. Between runs the player spends pearls in a Lighthouse. Every enemy, with its act, rank and trait names, is in the [inventory](docs/ASSET_INVENTORY.md). The names and traits are the brief for each design.

## What the game needs from the art

These are about playing, not taste. A beautiful picture that breaks one of them will not work.

1. **Six elements must be told apart at a glance**, on cards, on icons, in effects, and without relying on colour alone. Players combine Water, Fire, Ice, Lightning, Wind and Earth every few seconds. Current colours are in `src/ui/styles/theme.css` and can change together.
2. **Fighters must stand out from the scenery.** Each fills roughly a third of the screen width at most, less when two enemies stand together. Strong silhouettes, clear edge against a quieter background.
3. **Ranks should be visible**: ordinary enemies, elites and bosses should not look equally dangerous. Small enemies marked "only seen in pairs" should look like they belong together.
4. **The lower 40% of a battle scene sits behind the cards**, and the health bars cross the ground just above it. Keep that area calm. The top corners hold the title and the menu.
5. **Cards are small**: about 8.5% of the screen wide in the hand. A card picture needs one clear subject that survives that size, and it is also shown at almost double size.
6. **Attack, hit and idle must read as different shapes**, since each is on screen for well under a second.
7. **Effects must not hide the numbers.** The damage figure and the reaction name appear over the enemy at the same moment as the hit.

## Still open, for the art director

- Final palette and its use across the three acts.
- Typefaces. The game uses Georgia and Arial today. New ones need a licence that allows use in a game.
- How rarity shows: frame, ink, paper or something else. Rarities are starter, common, rare and junk.
- Whether characters move by layers (hair, cloth), by frame animation, or mostly by pose changes. All three work; see the guide for the cost of each.
- The title lettering.

Record decisions here as they are made, so later work stays consistent.
