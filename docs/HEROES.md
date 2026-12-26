# The four heroes

Only the Exile is built. The rest is a plan and can change.

Six elements shared by four heroes of three each: every element belongs to exactly two heroes, and no two heroes start with the same reaction. Each trio was chosen to feed the hero's own ability.

| Hero | Elements | Starting reactions | Ability | How it should play |
|---|---|---|---|---|
| **Exile** | Water, Fire, Wind | Vaporize, Mist, Wildfire | **Chain**: the first of each reaction in a turn breaks a link, Resonance too, and each broken link adds damage to every hit until the fight ends | Fast chains. Wind draws cards, and more cards mean more reactions. Spend the links on one big hit, or save all six for the finisher. |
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

### Runs help a build along

Approved by the user and built December 26, 2026. In the test before it, 47 of 50 AI players had a plan for their deck, but only 8 chose it early and 27 ended on the same "water, then fire". The lists are in `src/content/builds.ts`: the four above and the guests' builds below. The game still never names them.

- **Card choices:** once a run owns two cards or relics of a build, a choice with no card for it is followed by one that has one. Bots that follow a build reach the boss with five or more pieces in 89% of runs, up from 68%.
- **The chest:** one relic for the build, one that could start another. Iron Keel counts for Vaporize (its big hits cost 2) and Broken Oar for Mist.
- **Resonance breaks a link** the first time each turn, like any other reaction. 29 of the 50 players named Resonance as confusing or annoying, and many asked whether it breaks one.

Slay the Spire picks its cards by rarity alone and leaves the rest to relics that suit one kind of deck, such as Snecko Skull for Poison. Balatro comes closer: its Telescope makes sure a pack holds the planet for the hand you play most. Ours helps every run, quietly, and only after a choice that had nothing.

Twin Embers and Immolate stay as they are (the user's decision). Added to the same deck, Twin Embers won less often than most cards and Immolate about as often. They only end fights faster.

## Twenty-four more cards

Approved by the user and built December 26, 2026, because longer acts offer more cards: 4 for each element, 19 common and 5 rare. Every hero gets them, except Flurry, which is the Exile's own. The rare ones wait on the last two levels of the shared pearl bar.

| Kind | Cards | From Slay the Spire |
|---|---|---|
| Pays off next turn | Slack Water, Slow Thaw, Distant Thunder | Predator, Dodge and Roll, Flying Knee |
| Grows each time you play it | Feed the Fire, Sediment | Rampage |
| Hits back at attackers | Ring of Fire, Lightning Rod | Flame Barrier |
| Uses every action | Burn It All (rare) | Skewer |
| Doubles your Block | Dig In | Entrench |
| Rewards a kill | Last Rites (rare) | Feed |
| Rewards a full turn | Headlong, Skyfall (rare) | Finisher |
| Several hits | Forked Bolt, Flurry | |
| Serves a build | Scald (Vaporize), Stoke (Wildfire), Bitter Cold, Dead Calm and Brittle (rare, Mist and Ice), Eddy, Hoarfrost and Aftershock (Resonance) | |
| Bends the reactions | Absolution (rare), Passing Gust | |

Dead Calm doubles only what was taken off before it. In the first version it also doubled its own reaction, so one card on an Ice mark stopped any attack, a boss's too.

What the bots found, in very hard fights with a small deck around one idea, before and after swapping in new cards: Ice 54 to 69% won, Mist 39 to 56%, Lightning 37 to 69%, a deck around the next turn 48 to 76%, Block 13 to 27%. Vaporize, Wildfire, Resonance and links hardly changed. Careful bots clear act 1 in 86% of runs on a new save, as before. Of the cards offered in act 1, 27% have been seen before in that run, down from 43%.

## Elements beyond the first three

The user's decision, December 26, 2026: every hero keeps three set elements, and the fourth is a random guest in each run.

1. **Done:** the four builds above, all with Water, Fire and Wind.
2. **Done:** one small build for each guest, below.
3. **Later:** pure Ice, Lightning and Earth decks belong to the Saint, the Penitent and the Widow.

### One build per guest

Built December 26, 2026. Each guest does one job, next to the Exile's own three elements. Nine cards changed. There are no new cards, relics or effect names, so no new art.

| Guest | Its job | With the Exile's elements | Other cards that fit | Relics that fit |
|---|---|---|---|---|
| **Ice** | Hit an enemy that is Weakened or frozen | Water freezes, Wind halves the attack. It joins the Mist build. | Icicle Lance, Ebb, Scything Gale | Fog Lantern, Broken Oar |
| **Lightning** | Hit harder for each reaction this turn | Wind draws 2 cards, and more cards make more reactions. It also breaks links fast. | Static Step, Static Field, Arc Lash, Undertow | Storm Glass, Mirror Shard |
| **Earth** | Turn Block into damage | Water gives Block, Fire adds damage at the end of the turn | Cairn, Rock Wall, Bedrock | Salt Ward, Wax Seal |

One rule changed: a frozen enemy counts as Weakened.

| Card | Before (upgraded) | Now (upgraded) |
|---|---|---|
| Hailfall | 5 damage, React: draw 1 (9) | 7 damage, Weakened: +8 damage (10, +11) |
| Glacier Slam, costs 2 | 8 Block, Damage = Block (costs 1) | 22 damage, Weakened: +16 damage (28, +22) |
| Avalanche, costs 3 | 32 damage, 12 Block (42, 16) | 28 damage, Weakened: +14 damage (36, +20) |
| Cold Vigil | 6 damage, 4 Block, keeps the mark (9, 6) | 7 damage, keeps the mark (11) |
| Chain Arc | Hits all, 8 damage (11) | Hits all, 6 damage, +3 per reaction (8, +5) |
| Thunderhead | Costs 3, 64 damage, once per fight (84) | Costs 2, 18 damage, +10 per reaction (22, +14) |
| Landslide | 8 damage, +half Block (12) | 4 Block, Damage = Block (8 Block) |
| Rockslide | Hits all, 6 damage, +half Block (10) | Hits all, 4 damage, 6 Block, +half Block (7, 9) |
| Stone Fist | 10 damage, React: +5 Block (14, +7) | 8 damage, 5 Block, React: +6 Block (11, 7, +8) |

Icicle Lance and Sky Talon were in the first design, but they are two of the prototype's twelve cards and must not change. Hailfall and Chain Arc took their place.

Ice lost most of the Block on its attacks, because it was the best at defending and at hitting. "Damage = Block" moves to Earth.

Borrowed from Slay the Spire: Landslide works like Body Slam (damage equal to your Block), and Lightning like Finisher (more damage for each attack this turn). Ours counts reactions, so the order of elements still matters.

What the bots found, in a set of hard fights with five cards of the build and a relic that fits:

| Build | Won before | Won now |
|---|---|---|
| Ice | 88% | 77% |
| Lightning | 82% | 84% |
| Earth | 53% | 76% with Salt Ward, 89% with Wax Seal |

The Exile's four builds win 81 to 86% there. Act 1 is as hard with the new cards as without: a careless bot got past it in 37% of 300 runs both ways. If Earth turns out too strong in play, look at Wax Seal first. If Ice does, weaken Blizzard from half to 35%.

An idea of the user's to come back to: **all elements random in each run**, for example Wind, Fire, Water and Lightning in one, Earth, Ice, Water and Fire in the next. For it: no two runs alike. Against it: a hero's own cards and rule are made for their elements, a new player has six elements to learn instead of three, and some mixes are much stronger than others. It could be a special mode for players who have already won.

## Finishers

Every hero gets one, filled by new reactions and used for free. The Exile's is **Break the Chain**: six links broken by new reactions, then a blow against every enemy that leaves the chain whole again. The others need one of their own shape, not a bigger number: for example the Saint could turn beads into Block for several turns, the Penitent could give the enemy all the damage they took this fight, and the Widow could set off every reaction between two marks at once. These are ideas, not decisions.

## Unlocking

Order: Exile, Saint, Penitent, Widow (Claude's suggestion, from the easiest to explain to the hardest).

- **Saint and Penitent** (the user's rule): win one battle with the newest hero. When that run ends, lost, given up or won, the next one opens.
- **Widow** (the user's decision): the same, and a whole run won with any hero. Clearing act 1 would hardly be a goal: half of the bad players in the simulations do that by run 3, and reaching the Widow takes 3 runs anyway. A whole win takes them about 27 runs, and a careful player 2. The act 2 boss, about 14 runs, is the step between if a whole win turns out too far away. The rule is one line, `needs()` in `src/core/meta.ts`.

Who comes next is a surprise (the user's decision): a locked hero is only a lock on the hero screen, so nothing in the game may name them. Under the locks it says what to do ("Win a battle as the Exile"), once that next hero is built. Until then it says "More heroes to come".

Borrowed from Slay the Spire: finishing a run opens the next character there too, and losing counts. The first game keeps its last character, the Watcher, for whoever beats act 3. Ours asks for a battle won, so quitting straight away opens nothing.

### Cards that wait

Pearls fill two kinds of bar (`src/content/unlocks.ts`):

- **Shared**: 8 levels of cards and relics that every hero can find. What is open stays open for everyone.
- **A hero's own**: 3 levels (14, 30 and 50 pearls) with that hero's own cards, the `unlocks` in `src/content/heroes.ts`.

A pearl goes to whichever asks less for its next level, so the player only ever sees one bar. A new hero therefore opens their own cards first, in their first run or two, however much was open already. The first set needs a card in a starting element, so that the next run can already hold it.

Borrowed from Slay the Spire: in the first game each character has a bar of their own, five levels long. The second splits it as we do: a shared score opens what everyone can use, and each character opens their own by being played.

### Still to do, with the Saint

- The moment a new hero opens: the second Slay the Spire shows a card with a picture and a bit of story. Design it in Claude Design first.
- Three sets of cards for the Saint, and the same for the others.

## Memories

At every rest stop the hero remembers one line about how they got here (`memories` in `src/content/heroes.ts`). They continue from run to run. The Exile's sixteen lead, one small thing at a time, to the truth in [LORE.md](LORE.md). Ten each for the other three are written there too, and go into the game with their hero.
