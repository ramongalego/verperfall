# The four heroes

Only the Exile is built. The rest is a plan and can change.

Six elements shared by four heroes of three each: every element belongs to exactly two heroes, and no two heroes start with the same reaction. Each trio was chosen to feed the hero's own ability.

| Hero | Elements | Starting reactions | Ability | How it should play |
|---|---|---|---|---|
| **Exile** | Water, Fire, Wind | Vaporize, Mist, Wildfire | **Chain**: each mixed reaction breaks a link, and each broken link adds damage to every hit until the fight ends | Fast chains. Wind draws cards, and more cards mean more reactions. Spend the links on one big hit, or save all six for the finisher. |
| **Saint** | Water, Ice, Earth | Freeze, Mudslide, Permafrost | **Rosary**: unspent actions become beads, spent later on stronger cards | Patience. Every reaction protects, so the Saint can afford to leave actions unspent. |
| **Penitent** | Fire, Lightning, Earth | Overload, Magma, Grounding | **Bell**: lost HP fills a bell that rings on every enemy | Heavy hits and few defences. Being hurt is a resource. |
| **Widow** | Ice, Lightning, Wind | Shatter, Blizzard, Tempest | **Two threads**: enemies can hold two marks | Setting up. Two marks let one card set off two reactions. |

Conduction, Melt and Sandstorm belong to nobody at the start. Every hero can find them once other elements join the run.

## Why the Exile has Wind

All four options were played by bots, in the first three fights and in 60 whole runs each. With Wind the turns held the most real choices between attacking and defending (42% of turns, against 33 to 36% for the others), and thinking ahead paid off about as much as with any other. Earth made the early fights too safe, and Lightning only added more damage. Three of the Exile's own cards were already Wind.

## The Exile's four builds

Built December 26, 2026. Each one has a common card that starts it, cards that reward it, a rare card worth building around, and a relic. No card names its build: players find them.

| Build | How it wins | Cards | Relic |
|---|---|---|---|
| **Vaporize** | One huge Fire hit on a Water mark | Break Water, Immolate, Twin Embers, Breaker, Pyre Heart | Boiling Censer |
| **Mist** | Lower the attack, then get paid for it | Howling Dark, Scything Gale, Ebb, Crosswind, Sea Fog | Fog Lantern |
| **Wildfire** | Stack Burn, multiply it, set it off | Kindled Oath, Ember Rain, Rising Gale, Backdraft, Feather Fall, Wildfire Hymn | Sooty Veil, Ashen Quill |
| **Resonance** | Repeat one element | Cinder Palm, Slipstream, Flood, Tempest Kata | Worn Psalter, Saint's Knuckle, Cracked Bell, Choir Mask |

What the bots found: with five cards of one build and its relic they win 81 to 86% of a set of hard fights, against 66% with random cards. A run that takes the best card each time still does as well as one that forces a build, so building is a choice and not a duty. About 3 of the first 6 card choices fit a build someone is going for.

## Elements beyond the first three

The user's decision, December 26, 2026: every hero keeps three set elements, and the fourth is a random guest in each run.

1. **Done:** the four builds above, all with Water, Fire and Wind.
2. **Next:** one small build for each guest (Ice, Lightning, Earth) that works together with Water, Fire and Wind. Ice needs toning down first: bots that went for Ice won 20 of 20 runs, against 1 of 20 with Lightning and 5 of 20 with Earth.
3. **Later:** pure Ice, Lightning and Earth decks belong to the Saint, the Penitent and the Widow.

An idea of the user's to come back to: **all elements random in each run**, for example Wind, Fire, Water and Lightning in one, Earth, Ice, Water and Fire in the next. For it: no two runs alike. Against it: a hero's own cards and rule are made for their elements, a new player has six elements to learn instead of three, and some mixes are much stronger than others. It could be a special mode for players who have already won.

## Finishers

Every hero gets one, filled by mixed reactions and used for free. The Exile's is **Break the Chain**: six links broken by mixed reactions at full strength, then a blow against every enemy that leaves the chain whole again. The others need one of their own shape, not a bigger number: for example the Saint could turn beads into Block for several turns, the Penitent could give the enemy all the damage they took this fight, and the Widow could set off every reaction between two marks at once. These are ideas, not decisions.

## Unlocking

Finishing a run with one hero, won or lost, opens the next: Exile, Saint, Penitent, Widow. Who comes next is a surprise (the user's decision): a locked hero is only a lock on the hero screen, so nothing in the game may name them. The screen only says "Finish a run to unlock the next" once that next hero is built; until then it says "More heroes to come". The order is Claude's suggestion, from the easiest to explain to the hardest.

Every hero also has two pairs of cards of their own that wait on the pearl bar (`unlocks` in `src/content/heroes.ts`, one pair for each level marked `own` in `src/content/unlocks.ts`). The bar is shared, so a new hero arrives with whatever is already open.

## Memories

At every rest stop the hero remembers one line about how they got here (`memories` in `src/content/heroes.ts`). They continue from run to run. The Exile's sixteen lead, one small thing at a time, to the truth in [LORE.md](LORE.md). Ten each for the other three are written there too, and go into the game with their hero.
