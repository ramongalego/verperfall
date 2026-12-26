import type { EventDef } from '../core/types.ts';

/** Each one stands where docs/LORE.md puts it. What a choice says afterwards may hint at the story and never explains it. */
const list: EventDef[] = [
  // The Drowned Shore. The town, its beach and its pier.
  {
    id: 'lit-wreck', name: 'The Lit Wreck', act: 0,
    text: 'A pilgrim ship lies on her side in the shallows with every lamp still burning. She was steering for the red in the sky. Something in the hold is moving, and it is not cargo.',
    choices: [
      { label: 'Go below', detail: 'Guards a relic', fight: 'normal', result: 'The hatch closes behind you. Politely.' },
      { label: 'Strip the deck', detail: 'Gain 50 gold', gold: 50, result: 'Brass, mostly. The lamps go on burning without you.' },
      { label: 'Sit by the lamps', detail: 'Heal 9 HP', hp: 9, result: 'They give more warmth than lamps should. You leave before you learn why.' },
    ],
  },
  {
    id: 'salt-confessor', name: 'The Salt Confessor', act: 0,
    text: 'A priest crusted white to the elbows hears confession from the tide. He makes room for you beside it, knee-deep.',
    choices: [
      { label: 'Confess everything', detail: 'Lose 6 HP. Remove 2 cards from your deck', hp: -6, pick: 'remove', times: 2, result: 'It takes until high water. He forgives you for most of it, and asks whether you could do the same for him.' },
      { label: 'Take the penance', detail: 'Gain a relic. Add 1 Sea Grit to your deck', relic: true, grit: 1, result: 'He fills your pockets with salt, and puts something heavier on top.' },
      { label: 'Say nothing', detail: 'Gain 3 maximum HP', maxHp: 3, result: 'He nods, as though that were the longest confession he has heard.' },
    ],
  },
  {
    id: 'buried-bell', name: 'The Buried Bell', act: 0,
    text: 'Every ninth wave uncovers it and every tenth buries it again. It is cracked from lip to crown, and it is ringing.',
    choices: [
      { label: 'Ring it back', detail: 'Guards a relic', fight: 'elite', result: 'The echo takes a moment to arrive. It is wearing armour.' },
      { label: 'Dig between waves', detail: 'Lose 8 HP. Choose 1 of 4 rare cards', hp: -8, cards: 'rare', result: 'You dig until your hands are raw. Someone buried their best work here.' },
      { label: 'Wait for low tide', detail: 'Choose 1 of 4 cards', cards: 'common', result: 'The sea has left a few things out for you. It seems to want you to have them.' },
    ],
  },
  {
    id: 'gull-court', name: 'The Court of Gulls', act: 0,
    text: 'Thirty gulls stand in a ring around a heap of silver, perfectly silent. They have watched a trial before. The largest looks at you, then at your purse, then at you.',
    choices: [
      { label: 'Plead guilty', detail: 'Upgrade 2 cards. Add 1 Sea Grit to your deck', pick: 'upgrade', times: 2, grit: 1, result: 'The sentence is instruction, and a little sand.' },
      { label: 'Bribe the judge', detail: 'Lose 25 gold. Get a second copy of one of your cards', gold: -25, pick: 'copy', result: 'Justice is swift, and has a beak.' },
      { label: 'Grab the silver', detail: 'Lose 5 HP. Gain 70 gold', hp: -5, gold: 70, result: 'The verdict follows you for half a mile.' },
    ],
  },
  {
    id: 'name-fisher', name: 'The Fisher of Names', act: 0,
    text: 'An old woman hauls in her net and reads aloud what it caught. They are all names. She has not come to yours yet, but she is slowing down.',
    choices: [
      { label: 'Let her keep it', detail: 'Lose 5 maximum HP. Upgrade 2 cards', maxHp: -5, pick: 'upgrade', times: 2, result: 'You feel lighter, sharper, and slightly harder to introduce.' },
      { label: 'Trade her another', detail: 'Lose 45 gold. Swap a card for a random rare', gold: -45, pick: 'transform', result: 'She reads it twice, counts the coins once, and seems satisfied.' },
      { label: 'Cut the net', detail: 'Guards a relic', fight: 'normal', result: 'The names go back in the water. She calls one of them out again.' },
    ],
  },
  {
    id: 'gallows-tree', name: 'The Gallows Tree', act: 0,
    text: 'Purses hang from it, not people. A sign asks travellers to take only what they need.',
    choices: [
      { label: 'Take one', detail: 'Gain 25 gold', gold: 25, result: 'The branch lifts, a little lighter. So does your conscience.' },
      { label: 'Take them all', detail: 'Lose 11 HP. Gain 85 gold', hp: -11, gold: 85, result: 'The tree has roots, and the roots have opinions.' },
    ],
  },
  {
    id: 'lost-pilgrim', name: 'The Lost Pilgrim', act: 0,
    text: 'He is sure the sea is that way. He has been sure for some time. His pack looks heavy and he looks tired.',
    choices: [
      { label: 'Walk with him', detail: 'Lose 20 gold. Heal 18 HP', gold: -20, hp: 18, result: 'You share supper. He was wrong about the sea, but right about the soup.' },
      { label: 'Trade stories', detail: 'Turn a card into a random rare card', pick: 'transform', result: 'You leave with his. It is better than yours was.' },
      { label: 'Point him home', detail: 'Gain 15 gold', gold: 15, result: 'He pays you for the directions, thanks you, and walks the other way.' },
    ],
  },
  {
    id: 'pier', name: 'The Pier', act: 0, hero: 'exile',
    text: 'The pier they rowed you out from is still standing. So is the boat, with a bench for six and a hook in the floor for you.',
    choices: [
      { label: 'Lie down on the floor', detail: 'Lose 11 HP. Upgrade 2 cards', hp: -11, pick: 'upgrade', times: 2, result: 'It comes back to you how the chain moved under the water. Your body has been wanting to use that.' },
      { label: 'Look under the bench', detail: 'Gain 60 gold. Add 1 Sea Grit to your deck', gold: 60, grit: 1, result: 'Six wages, still wrapped. Nobody came back for them.' },
      { label: 'Cut the rope', detail: 'Remove a card from your deck', pick: 'remove', result: 'The boat goes out by itself. It seems to know the way.' },
    ],
  },
  {
    id: 'wedding-table', name: 'The Wedding Table', act: 0,
    text: 'A long table stands in the shallows, laid for a wedding. The bread is warm. There is a coat on the back of every chair but two.',
    choices: [
      { label: 'Eat something', detail: 'Heal 12 HP', hp: 12, result: 'It is very good. Nobody asks which side of the family you belong to.' },
      { label: 'Leave a gift', detail: 'Lose 40 gold. Gain 7 maximum HP', gold: -40, maxHp: 7, result: 'You put it between the two empty chairs. All along the table, the glasses are raised.' },
      { label: 'Search the coats', detail: 'Lose 6 HP. Gain 60 gold', hp: -6, gold: 60, result: 'The seventh pocket has a hand in it.' },
    ],
  },

  // The Sunken Cloister. The abbey, and the cell and the forge under it.
  {
    id: 'saints-tomb', name: "The Saint's Tomb", act: 1,
    text: 'The lid has slipped. Inside, the saint is all knuckles and gold thread, and still seems to be keeping count.',
    choices: [
      { label: 'Kneel', detail: 'Gain 6 maximum HP', maxHp: 6, result: 'The count stops at your name.' },
      { label: 'Train', detail: 'Lose 5 HP. Upgrade a card', hp: -5, pick: 'upgrade', result: 'You copy the shape of the dead hands until yours bleed.' },
      { label: 'Break the lid', detail: 'Lose 14 HP. Gain a relic', hp: -14, relic: true, result: 'The stone does not forgive you. The relic does not mind.' },
    ],
  },
  {
    id: 'drowned-choir', name: 'The Drowned Choir', act: 1,
    text: 'Forty robes sing under the nave floor. They leave a gap in the harmony, just the size of your voice.',
    choices: [
      { label: 'Sing', detail: 'Lose 8 maximum HP. Gain a relic', maxHp: -8, relic: true, result: 'They keep the note you gave them, and wait for the next one. When it does not come, they hand something up through the grate anyway.' },
      { label: 'Listen', detail: 'Remove a card from your deck', pick: 'remove', result: 'You forget something, and feel lighter for it.' },
    ],
  },
  {
    id: 'sealed-library', name: 'The Sealed Library', act: 1,
    text: 'Every book is swollen shut but one. The page it lies open at is still wet, and still being written.',
    choices: [
      { label: 'Read on', detail: 'Lose 9 HP. Gain a random rare card', hp: -9, rare: true, result: 'The last line is an apology, addressed to you.' },
      { label: 'Tear a page out', detail: 'Remove a card from your deck', pick: 'remove', result: 'Something you knew goes with it.' },
      { label: 'Sell the bindings', detail: 'Gain 30 gold', gold: 30, result: 'Good leather. You decide not to ask what kind.' },
    ],
  },
  {
    id: 'cell', name: 'The Cell', act: 1, hero: 'exile',
    text: 'Your cell is as you left it. The straw still has your shape. From the window you can see one thing, which is the lighthouse, and it is lit.',
    choices: [
      { label: 'Sleep', detail: 'Heal 16 HP', hp: 16, result: 'It was never a good bed. You sleep the way you did then, with the light on your face.' },
      { label: 'Count the marks on the wall', detail: 'Lose 4 maximum HP. Upgrade 2 cards', maxHp: -4, pick: 'upgrade', times: 2, result: 'You made one for every night of the trial. They get closer together.' },
      { label: 'Pull out the loose stone', detail: 'Lose 10 HP. Gain a relic', hp: -10, relic: true, result: 'Somebody had been pushing it through to you from the other side. You never noticed.' },
    ],
  },
  {
    id: 'cold-forge', name: 'The Cold Forge', act: 1,
    text: 'The forge is under water and the anvil is still warm. Six moulds hang on the wall, each for one link of a chain. The fifth one shines.',
    choices: [
      { label: 'Light the fire', detail: 'Lose 11 HP. Upgrade 2 cards', hp: -11, pick: 'upgrade', times: 2, result: 'The fire remembers what it is for. So do your hands, once the blisters go down.' },
      { label: 'Scrape out the fifth mould', detail: 'Gain 40 gold', gold: 40, result: 'Gold dust. Whoever paid for this gave everything they had, and it was only just enough.' },
      { label: 'Burn a prayer sheet', detail: 'Remove a card from your deck', pick: 'remove', result: 'It burns for longer than paper should.' },
    ],
  },

  // The Ashen Belfry. The last stairs.
  {
    id: 'belfry-door', name: 'The Belfry Door', act: 2, hero: 'exile',
    text: 'This is the door where they caught you. The key is still in the lock, with a ribbon on it, the kind people tie to a thing they are only lending.',
    choices: [
      { label: 'Turn the key', detail: 'Guards a relic', fight: 'elite', result: 'It opens at once. Something on the other side had been leaning on it.' },
      { label: 'Climb the outside', detail: 'Lose 10 HP. Choose 1 of 4 rare cards', hp: -10, cards: 'rare', result: 'Your hands find the holds by themselves. They have done this before.' },
      { label: 'Take the ribbon', detail: 'Gain 6 maximum HP', maxHp: 6, result: 'You could not say why it matters. You tie it on anyway.' },
    ],
  },
  {
    id: 'empty-frame', name: 'The Empty Frame', act: 2,
    text: 'A great oak frame, made to hold a bell. There is no bell. The rope still goes down through the floor, and now and then somebody below pulls it.',
    choices: [
      { label: 'Pull back', detail: 'Lose 11 HP. Gain a relic', hp: -11, relic: true, result: 'It is a long pull. Something comes up on the end of it, tied on with great care.' },
      { label: 'Hum the note', detail: 'Upgrade a card', pick: 'upgrade', result: 'You hum what the bell used to say, and the whole tower hums it with you.' },
      { label: 'Cut the rope', detail: 'Remove a card from your deck', pick: 'remove', result: 'Far below, somebody sits down at last.' },
    ],
  },
  {
    id: 'cold-egg', name: 'The Cold Egg', act: 2,
    text: 'An egg as big as your two hands lies in the warm ash, and it is cold. Light comes through the shell. It is the wrong colour for evening.',
    choices: [
      { label: 'Hold it to your chest', detail: 'Heal 20 HP', hp: 20, result: 'For a minute it is morning. You had forgotten that there were birds.' },
      { label: 'Keep it warm', detail: 'Lose 9 HP. Gain a random rare card', hp: -9, rare: true, result: 'It takes a good deal of you. Then it knocks once, from the inside, and you know something you did not.' },
      { label: 'Cover it with ash', detail: 'Gain 5 maximum HP', maxHp: 5, result: 'It is not ready. You tuck it in, and feel better than you have for some time.' },
    ],
  },

  // Anywhere: those who travel, and water that goes everywhere.
  {
    id: 'tidal-font', name: 'The Tidal Font',
    text: 'A baptismal font breathes in and out with the sea. The water in it is warm, and something at the bottom is sharp.',
    choices: [
      { label: 'Drink', detail: 'Heal 14 HP', hp: 14, result: 'It tastes of iron and candle smoke. Your hands stop shaking.' },
      { label: 'Reach in', detail: 'Lose 7 HP. Upgrade a card', hp: -7, pick: 'upgrade', result: 'Your hand closes on a chain that runs down through the stone. The cut is clean. So is the lesson.' },
    ],
  },
  {
    id: 'candle-seller', name: 'The Candle Seller',
    text: '“Memory burns longest,” says a figure with no face, holding out an unlit wick. “Trade me one.”',
    choices: [
      { label: 'Trade', detail: 'Turn a card into a random rare card', pick: 'transform', result: 'The wick catches. What it shows you is not yours, but it will do.' },
      { label: 'Rob them', detail: 'Lose 10 HP. Gain a relic', hp: -10, relic: true, result: 'Wax is hotter than it looks. You run with your prize.' },
      { label: 'Walk on', detail: 'Nothing happens', result: 'Behind you, a small flame goes out.' },
    ],
  },
  {
    id: 'ferryman', name: 'The Ferryman',
    text: 'He has no oars and no boat, only an open palm and the look of someone who has never once been stiffed.',
    choices: [
      { label: 'Pay him', detail: 'Lose 45 gold. Gain a relic', gold: -45, relic: true, result: 'He closes his hand on the coins, and opens the other one.' },
      { label: 'Work the crossing', detail: 'Lose 6 HP. Gain 40 gold', hp: -6, gold: 40, result: 'You row with your arms. He pays by the blister.' },
      { label: 'Swim', detail: 'Nothing happens', result: 'He watches you go with professional interest.' },
    ],
  },
  {
    id: 'mirror-pool', name: 'The Mirror Pool',
    text: 'Your reflection is half a second late. It has been practising something, and seems keen to show you.',
    choices: [
      { label: 'Follow its hands', detail: 'Lose 5 maximum HP. Copy a card', maxHp: -5, pick: 'copy', result: 'You learn it twice. Your reflection does not come back.' },
      { label: 'Drain the pool', detail: 'Gain 35 gold', gold: 35, result: 'Forty years of wishes, mostly small change.' },
    ],
  },
  {
    id: 'old-master', name: 'The Old Master',
    text: 'She has fought the Heron forty times and lost forty times. She is happy to explain where you will go wrong.',
    choices: [
      { label: 'Listen', detail: 'Upgrade a card', pick: 'upgrade', result: 'It takes an hour. Thirty-nine of the lessons are about feet. The last is about chains, and she stops halfway through it.' },
      { label: 'Spar', detail: 'Lose 10 HP. Gain 5 maximum HP', hp: -10, maxHp: 5, result: 'She hits like a door. You will remember it.' },
    ],
  },
];
export const EVENTS: Record<string, EventDef> = Object.fromEntries(list.map(e => [e.id, e]));
export const EVENT_IDS = list.map(e => e.id);
