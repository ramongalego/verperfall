# Vesperfall

Read README.md first for structure and commands.

- `src/core/` stays free of DOM, timers and `Math.random`; randomness goes through `src/core/rng.ts` so seeds and saves work.
- The original 12 cards, 15 reactions and the practice duel must keep matching the prototype (`tests/parity.test.ts`).
- The preview and the real play both use `resolve()` in `src/core/combat.ts`. Never compute an outcome in UI code.
- Runs use 4 actions and 6 cards, like the prototype (the user's rule: more reactions, and it sets the game apart from Slay the Spire). Balance enemies around that.
- Freeze stops an ordinary enemy once, then halves its attack. Bosses it only ever halves (`thawed` in `src/core/combat.ts`): a full Freeze made the Bishop too easy.
- The user wants every action (damage, reactions, Block, kills) to feel very satisfying, and the game fast and fluid. The next card must be playable about a third of a second after the last; effects run on top and never make the player wait.
- In runs a mixed reaction fades within a turn: full, half, then nothing (`strength()`; the user's idea). Without a limit Freeze wins everything. The practice duel keeps the prototype's resting rule.
- Two-enemy fights are one kind of fight among many, never the norm. The first fight of a run is always a single enemy, with less health than usual.
- In a fight, the targeted enemy's fields sit directly on `Combat`; the second one is `other`. Use `foes(s)` for both and `aim(s, slot)` to switch.
- Mouse and touch: drag a card to an enemy, or click the card and then the enemy. Both show the same raised card and curved arrow (the user's rule). A card that does nothing to an enemy (`onSelf()` in `src/content/cards.ts`: Block, cards, actions, powers) has no arrow: it follows the pointer and can be let go anywhere above the hand, as in Slay the Spire (the user's rule). Its element still lands on the enemy you aim at, or on the one you drop it on. PC first; built on pointer events so touch can follow. Keyboard and controller play at the current target.
- Every card choice offers 4 cards, never 3 (the user's rule). A hero's own starting cards are never offered.
- Lasting powers must pay for themselves in a three-turn fight, or nobody should play them. The bots value them through `LASTING` in `tools/bots.ts`: update it when a power changes.
- Normal fights give gold and a card only. No equipment or consumables until the user asks.
- Heroes are data in `src/content/heroes.ts`, each with its own rule, finisher, story line, memories for the rest stops, starting elements and cards. Only the Exile exists; the Saint, Widow and Penitent come later, unlocked by playing (the user's plan). Never write the Exile's name or links into shared code: go through `HEROES`, `rule()` and `finisher()`. The practice duel has no hero rule. Which hero gets which elements is planned in `docs/HEROES.md`: starting elements are fixed per hero, never the player's choice (the user's decision).
- The Exile has one meter, broken links: +1 to every hit each, spent by Haymaker and its like, or saved up to six for the finisher (the user chose one meter over two). Never add a second one.
- The hero screen (`src/ui/heroes.ts`) explains each hero step by step and offers the first relic on the same page, the same three whichever hero is showing (the user's idea, after Dark Souls: a relic can make you pick the hero it suits). Locked heroes are a surprise: never show or name them (the user's rule). Its texts are one short, plain line each: no named example cards, no clever turns of phrase.
- Nothing a player does may be wasted: what weakens an attack on a turn without one counts for the next (`dull`).
- An ordinary act 1 enemy has one special rule at most.
- The fight screen shows symbols and numbers; words come when you point at something, or for one turn when it is new (the user's rule: fewer things on the screen, just as clear). Before adding anything to it, look for something to take away. Always there: card names, the reaction over a card (bright, faded at half, gone when used up), what the enemy does this turn, an element on the hero, and every special rule of a card printed on the card itself (`extra` in `src/ui/card.ts`, two lines at best, three at most).
- Red above an enemy only ever means it hits you this turn. A turn without an attack has its own sign and color, with the amount (`signFace()` in `src/ui/hud.ts`).
- Act 1 has a rhythm (the user's rule): every enemy has turns without an attack, never two in a row, so there are turns to go all out and turns to defend. An intent with attack 0 is such a turn; an empty one is a wind-up. Nothing may turn it into an attack (`quiet()` in `src/core/combat.ts`). Attacks in act 1 grow only when the enemy visibly gathers strength. Acts 2 and 3 still attack every turn.
- Before designing a mechanic or a screen, look up how Slay the Spire and similar games solve it, and say what is borrowed and what differs on purpose (the user's rule).
- Elements on the hero, the tide, a boss's second shape and the finisher only exist in runs, never in the practice duel.
- A new player should usually lose early runs but be able to win with excellent play; permanent upgrades close the gap.
- ChatGPT makes the final art (`ART_HANDOVER.md`). Never draw art: use the stand-ins. An enemy without art is the shade of another (`shade` in `src/art/settings/fighters.json`); everything else gets a labeled frame. New cards, enemies and relics enter `src/art/manifest.ts` by themselves; run `npm run art` afterwards.
- Music and sounds are made by code in `tools/audio` (`docs/SOUND.md`). Files in `public/sound` must match the list in `src/fx/score.ts`.
- Film an effect with the pointer where a player's would be: hover boxes stay open under a resting mouse (the finisher was once hidden that way).
- Combat events go one way: rules, then `battle.ts`, then `Battlefield.show(cue)`. Effects, timings and layouts must never influence a result.
- Colors, type sizes and speeds come from `src/ui/styles/theme.css`; battle timings and effects from `src/art/settings/`. No loose values in code.
- Anything shown on hover must also show for keyboard and controller (`.focus`, `.nav-on`).
- After a content or rules change: `npm test`, then `npm run sim`.
- Browser check: `tools/ui-driver.ts` plays whole runs through the real screens.
- All text is in American spelling (the user's rule). Names in code such as `armour` and `defence` stay: saves and ChatGPT's files use them.
- What the player reads is short and plain (the user's rule: nobody likes reading long text to learn a game). One fact per sentence, numbers as digits, no punchlines, paradoxes or clever turns of phrase, in backstories and events too. One word per thing: "reaction" for two different elements, "Resonance" for the same one twice, "HP", "hit", "Block" for the hero, "armor" for enemies.
