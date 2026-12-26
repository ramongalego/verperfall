# The four heroes

Only the Exile is built. The rest is a plan and can change.

Six elements shared by four heroes of three each: every element belongs to exactly two heroes, and no two heroes start with the same reaction. Each trio was chosen to feed the hero's own ability.

| Hero | Elements | Starting reactions | Ability | How it should play |
|---|---|---|---|---|
| **Exile** | Water, Fire, Wind | Vaporise, Mist, Wildfire | **Chain**: each mixed reaction breaks a link, and each broken link adds damage to every hit until the fight ends | Fast chains. Wind draws cards, and more cards mean more reactions. Spend the links on one big hit, or save all six for the finisher. |
| **Saint** | Water, Ice, Earth | Freeze, Mudslide, Permafrost | **Rosary**: unspent actions become beads, spent later on stronger cards | Patience. Every reaction protects, so the Saint can afford to leave actions unspent. |
| **Penitent** | Fire, Lightning, Earth | Overload, Magma, Grounding | **Bell**: lost HP fills a bell that rings on every enemy | Heavy hits and few defences. Being hurt is a resource. |
| **Widow** | Ice, Lightning, Wind | Shatter, Blizzard, Tempest | **Two threads**: enemies can hold two marks | Setting up. Two marks let one card set off two reactions. |

Conduction, Melt and Sandstorm belong to nobody at the start. Every hero can find them once other elements join the run.

## Why the Exile has Wind

All four options were played by bots, in the first three fights and in 60 whole runs each. With Wind the turns held the most real choices between attacking and defending (42% of turns, against 33 to 36% for the others), and thinking ahead paid off about as much as with any other. Earth made the early fights too safe, and Lightning only added more damage. Three of the Exile's own cards were already Wind.

## Finishers

Every hero gets one, filled by mixed reactions and used for free. The Exile's is **Break the Chain**: six links broken by mixed reactions at full strength, then a blow against every enemy that leaves the chain whole again. The others need one of their own shape, not a bigger number: for example the Saint could turn beads into Block for several turns, the Penitent could give the enemy all the damage they took this fight, and the Widow could set off every reaction between two marks at once. These are ideas, not decisions.

## Unlocking

Finishing a run with one hero, won or lost, opens the next: Exile, Saint, Penitent, Widow. Who comes next is a surprise (the user's decision): a locked hero is only a lock on the hero screen, so nothing in the game may name them. The screen only says "Finish a run to unlock the next" once that next hero is built; until then it says "More heroes to come". The order is Claude's suggestion, from the easiest to explain to the hardest.

Every hero also has two pairs of cards of their own that wait on the pearl bar (`unlocks` in `src/content/heroes.ts`, one pair for each level marked `own` in `src/content/unlocks.ts`). The bar is shared, so a new hero arrives with whatever is already open.

## Memories

At every rest stop the hero remembers one line about how they got here (`memories` in `src/content/heroes.ts`). They continue from run to run. The Exile's sixteen lead, one small thing at a time, to the truth in [LORE.md](LORE.md). Ten each for the other three are written there too, and go into the game with their hero.
