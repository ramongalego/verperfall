import type { EventDef } from '../core/types.ts';

/** Each one stands where docs/LORE.md puts it. What a choice says afterwards may hint at the story and never explains it. */
const list: EventDef[] = [
  // The Drowned Shore. The town, its beach and its pier.
  {
    id: 'lit-wreck', name: 'The Lit Wreck', act: 0,
    text: 'A pilgrim ship has run aground with every lamp still lit. Something is moving in the hold.',
    choices: [
      { label: 'Go below', detail: 'Win a relic', fight: 'normal', result: 'The hatch shuts behind you.' },
      { label: 'Strip the deck', detail: 'Gain 50 gold', gold: 50, result: 'You pry off the brass fittings and leave.' },
      { label: 'Sit by the lamps', detail: 'Heal 9 HP', hp: 9, result: 'The lamps give off real heat. Your clothes dry.' },
    ],
  },
  {
    id: 'salt-confessor', name: 'The Salt Confessor', act: 0,
    text: 'A priest kneels in the shallows, listening to the tide’s confession. His arms are white with salt.',
    choices: [
      { label: 'Confess everything', detail: 'Lose 6 HP. Remove 2 cards', hp: -6, pick: 'remove', times: 2, result: 'He forgives you. Then he asks you to forgive him.' },
      { label: 'Take the penance', detail: 'Gain a relic. Add 1 Sea Grit (a useless card)', relic: true, grit: 1, result: 'He fills your pockets with salt and puts something heavier on top.' },
      { label: 'Say nothing', detail: 'Gain 3 max HP', maxHp: 3, result: 'He nods and goes back to listening.' },
    ],
  },
  {
    id: 'buried-bell', name: 'The Buried Bell', act: 0,
    text: 'A cracked bell lies in the sand. The waves keep burying it, but it is still ringing.',
    choices: [
      { label: 'Ring it back', detail: 'Win a relic', fight: 'elite', result: 'Someone comes to see who rang.' },
      { label: 'Dig between waves', detail: 'Lose 8 HP. Choose 1 of 4 rare cards', hp: -8, cards: 'rare', result: 'You dig until your hands are raw. There is something under the bell.' },
      { label: 'Wait for low tide', detail: 'Choose 1 of 4 cards', cards: 'common', result: 'The water pulls back and leaves a few things in front of you.' },
    ],
  },
  {
    id: 'gull-court', name: 'The Court of Gulls', act: 0,
    text: 'Thirty gulls sit in a ring around a pile of silver. The largest looks at you, then at your purse.',
    choices: [
      { label: 'Plead guilty', detail: 'Upgrade 2 cards. Add 1 Sea Grit (a useless card)', pick: 'upgrade', times: 2, grit: 1, result: 'They sentence you to hard labor in the sand.' },
      { label: 'Bribe the judge', detail: 'Lose 25 gold. Copy a card', gold: -25, pick: 'copy', result: 'The largest gull takes the coins and lets you go.' },
      { label: 'Grab the silver', detail: 'Lose 5 HP. Gain 70 gold', hp: -5, gold: 70, result: 'They chase you for half a mile.' },
    ],
  },
  {
    id: 'name-fisher', name: 'The Fisher of Names', act: 0,
    text: 'An old woman hauls in her net and reads out what she caught. It is all names. Yours is next.',
    choices: [
      { label: 'Let her keep it', detail: 'Lose 5 max HP. Upgrade 2 cards', maxHp: -5, pick: 'upgrade', times: 2, result: 'She folds your name and puts it in her basket.' },
      { label: 'Trade her another', detail: 'Lose 45 gold. Swap a card for a random rare card', gold: -45, pick: 'transform', result: 'She counts the coins and reads out the other name.' },
      { label: 'Cut the net', detail: 'Win a relic', fight: 'normal', result: 'The names sink. Something else comes up.' },
    ],
  },
  {
    id: 'gallows-tree', name: 'The Gallows Tree', act: 0,
    text: 'Purses hang from the branches, where people used to. A sign says to take only what you need.',
    choices: [
      { label: 'Take one', detail: 'Gain 25 gold', gold: 25, result: 'The branch springs back up.' },
      { label: 'Take them all', detail: 'Lose 11 HP. Gain 85 gold', hp: -11, gold: 85, result: 'The roots grab your legs before you get clear.' },
    ],
  },
  {
    id: 'lost-pilgrim', name: 'The Lost Pilgrim', act: 0,
    text: 'A tired man with a heavy pack is looking for the sea. He is walking away from it.',
    choices: [
      { label: 'Walk with him', detail: 'Lose 20 gold. Heal 18 HP', gold: -20, hp: 18, result: 'You stop to eat together. The soup is good.' },
      { label: 'Trade stories', detail: 'Swap a card for a random rare card', pick: 'transform', result: 'You tell him one of yours and leave with one of his.' },
      { label: 'Point him home', detail: 'Gain 15 gold', gold: 15, result: 'He pays you for the directions and walks off the other way.' },
    ],
  },
  {
    id: 'pier', name: 'The Pier', act: 0, hero: 'exile',
    text: 'The pier they rowed you out from is still standing. So is the boat, with six seats and a hook in the floor.',
    choices: [
      { label: 'Lie down on the floor', detail: 'Lose 11 HP. Upgrade 2 cards', hp: -11, pick: 'upgrade', times: 2, result: 'You remember how the chain moved underwater.' },
      { label: 'Look under the bench', detail: 'Gain 60 gold. Add 1 Sea Grit (a useless card)', gold: 60, grit: 1, result: 'Six packets of wages. Nobody came to collect them.' },
      { label: 'Cut the rope', detail: 'Remove a card', pick: 'remove', result: 'The boat drifts out to sea.' },
    ],
  },
  {
    id: 'wedding-table', name: 'The Wedding Table', act: 0,
    text: 'A long table stands in the shallows, set for a wedding. The bread is still warm. There is a coat on every chair but two.',
    choices: [
      { label: 'Eat something', detail: 'Heal 12 HP', hp: 12, result: 'The bread is fresh. You eat until you are full.' },
      { label: 'Leave a gift', detail: 'Lose 40 gold. Gain 7 max HP', gold: -40, maxHp: 7, result: 'You leave it by the two bare chairs. Along the table, the glasses rise.' },
      { label: 'Search the coats', detail: 'Lose 6 HP. Gain 60 gold', hp: -6, gold: 60, result: 'One of the pockets has a hand in it.' },
    ],
  },

  // The Sunken Cloister. The abbey, and the cell and the forge under it.
  {
    id: 'saints-tomb', name: 'The Saint’s Tomb', act: 1,
    text: 'The lid of the tomb has slipped. The saint inside is still counting beads.',
    choices: [
      { label: 'Kneel', detail: 'Gain 6 max HP', maxHp: 6, result: 'The counting stops at your name.' },
      { label: 'Train', detail: 'Lose 5 HP. Upgrade a card', hp: -5, pick: 'upgrade', result: 'You copy the position of the hands until yours bleed.' },
      { label: 'Break the lid', detail: 'Lose 14 HP. Gain a relic', hp: -14, relic: true, result: 'The lid breaks and cuts you. You take what was under it.' },
    ],
  },
  {
    id: 'drowned-choir', name: 'The Drowned Choir', act: 1,
    text: 'Forty singers stand under the floor grate, in the water. There is a gap in their song.',
    choices: [
      { label: 'Sing', detail: 'Lose 8 max HP. Gain a relic', maxHp: -8, relic: true, result: 'You sing the missing part. They pass something up through the grate.' },
      { label: 'Listen', detail: 'Remove a card', pick: 'remove', result: 'By the end of the song, you have forgotten something.' },
    ],
  },
  {
    id: 'sealed-library', name: 'The Sealed Library', act: 1,
    text: 'Every book is swollen shut except one. Someone is still writing the last page.',
    choices: [
      { label: 'Read on', detail: 'Lose 9 HP. Gain a random rare card', hp: -9, rare: true, result: 'The last line is an apology to you.' },
      { label: 'Tear a page out', detail: 'Remove a card', pick: 'remove', result: 'You no longer remember what it said.' },
      { label: 'Sell the bindings', detail: 'Gain 30 gold', gold: 30, result: 'You cut off the leather covers and sell them.' },
    ],
  },
  {
    id: 'cell', name: 'The Cell', act: 1, hero: 'exile',
    text: 'This was your cell. The straw is still flat where you slept. Through the window you can see the lighthouse, and it is lit.',
    choices: [
      { label: 'Sleep', detail: 'Heal 16 HP', hp: 16, result: 'You sleep with the light on your face, as you did then.' },
      { label: 'Count the marks on the wall', detail: 'Lose 4 max HP. Upgrade 2 cards', maxHp: -4, pick: 'upgrade', times: 2, result: 'One for each night of the trial. They get closer together.' },
      { label: 'Pull out the loose stone', detail: 'Lose 10 HP. Gain a relic', hp: -10, relic: true, result: 'Someone on the other side had been trying to pass this to you.' },
    ],
  },
  {
    id: 'cold-forge', name: 'The Cold Forge', act: 1,
    text: 'The forge is flooded, but the anvil is warm. Six molds hang on the wall, one for each link of a chain.',
    choices: [
      { label: 'Light the fire', detail: 'Lose 11 HP. Upgrade 2 cards', hp: -11, pick: 'upgrade', times: 2, result: 'You burn your hands, but the work is good.' },
      { label: 'Scrape out the fifth mold', detail: 'Gain 40 gold', gold: 40, result: 'There is still some gold dust in it.' },
      { label: 'Burn a prayer sheet', detail: 'Remove a card', pick: 'remove', result: 'It burns for a long time.' },
    ],
  },

  // The Ashen Belfry. The last stairs.
  {
    id: 'belfry-door', name: 'The Belfry Door', act: 2, hero: 'exile',
    text: 'This is the door where they caught you. The key is still in the lock, with a ribbon tied to it.',
    choices: [
      { label: 'Turn the key', detail: 'Win a relic', fight: 'elite', result: 'Something was leaning on the other side.' },
      { label: 'Climb the outside', detail: 'Lose 10 HP. Choose 1 of 4 rare cards', hp: -10, cards: 'rare', result: 'Your hands already know where the holds are.' },
      { label: 'Take the ribbon', detail: 'Gain 6 max HP', maxHp: 6, result: 'You tie it around your wrist.' },
    ],
  },
  {
    id: 'empty-frame', name: 'The Empty Frame', act: 2,
    text: 'An oak frame, built for a bell. The bell is gone, but someone below is still pulling the rope.',
    choices: [
      { label: 'Pull back', detail: 'Lose 11 HP. Gain a relic', hp: -11, relic: true, result: 'You haul up the rope. Something is tied to the end.' },
      { label: 'Hum the note', detail: 'Upgrade a card', pick: 'upgrade', result: 'The whole tower hums it with you.' },
      { label: 'Cut the rope', detail: 'Remove a card', pick: 'remove', result: 'Below, the pulling stops.' },
    ],
  },
  {
    id: 'cold-egg', name: 'The Cold Egg', act: 2,
    text: 'A large egg lies in the warm ash. It is cold, and daylight is shining through the shell.',
    choices: [
      { label: 'Hold it to your chest', detail: 'Heal 20 HP', hp: 20, result: 'For a minute it feels like morning.' },
      { label: 'Keep it warm', detail: 'Lose 9 HP. Gain a random rare card', hp: -9, rare: true, result: 'It takes most of your warmth. Something inside knocks once.' },
      { label: 'Cover it with ash', detail: 'Gain 5 max HP', maxHp: 5, result: 'You cover it up and let it sleep.' },
    ],
  },

  // Anywhere: those who travel, and water that goes everywhere.
  {
    id: 'tidal-font', name: 'The Tidal Font',
    text: 'The water in this font rises and falls with the sea. It is warm. Something sharp lies at the bottom.',
    choices: [
      { label: 'Drink', detail: 'Heal 14 HP', hp: 14, result: 'It tastes of iron. Your hands stop shaking.' },
      { label: 'Reach in', detail: 'Lose 7 HP. Upgrade a card', hp: -7, pick: 'upgrade', result: 'You cut your hand on a chain that runs down through the stone.' },
    ],
  },
  {
    id: 'candle-seller', name: 'The Candle Seller',
    text: 'A figure with no face holds out an unlit candle. “Trade me a memory for it.”',
    choices: [
      { label: 'Trade', detail: 'Swap a card for a random rare card', pick: 'transform', result: 'The candle lights and shows you someone else’s memory.' },
      { label: 'Rob them', detail: 'Lose 10 HP. Gain a relic', hp: -10, relic: true, result: 'Hot wax burns your arms as you run.' },
      { label: 'Walk on', detail: 'Nothing happens', result: 'Behind you, a small flame goes out.' },
    ],
  },
  {
    id: 'ferryman', name: 'The Ferryman',
    text: 'A man stands at the water’s edge with his hand out. He has no boat and no oars.',
    choices: [
      { label: 'Pay him', detail: 'Lose 45 gold. Gain a relic', gold: -45, relic: true, result: 'He closes his hand on the coins and opens the other one.' },
      { label: 'Work the crossing', detail: 'Lose 6 HP. Gain 40 gold', hp: -6, gold: 40, result: 'You tow him across, and he pays you for it.' },
      { label: 'Swim', detail: 'Nothing happens', result: 'He watches you swim.' },
    ],
  },
  {
    id: 'mirror-pool', name: 'The Mirror Pool',
    text: 'Your reflection moves half a second late. It is practicing something you have never seen.',
    choices: [
      { label: 'Follow its hands', detail: 'Lose 5 max HP. Copy a card', maxHp: -5, pick: 'copy', result: 'You learn the move. Your reflection does not come back.' },
      { label: 'Drain the pool', detail: 'Gain 35 gold', gold: 35, result: 'The bottom is covered in small coins.' },
    ],
  },
  {
    id: 'old-master', name: 'The Old Master',
    text: 'She has fought the Heron forty times and lost every time. She offers to show you what she knows.',
    choices: [
      { label: 'Listen', detail: 'Upgrade a card', pick: 'upgrade', result: 'Most of it is footwork. When she gets to the chain, she stops talking.' },
      { label: 'Spar', detail: 'Lose 10 HP. Gain 5 max HP', hp: -10, maxHp: 5, result: 'She hits hard. You learn to take it.' },
    ],
  },
];
export const EVENTS: Record<string, EventDef> = Object.fromEntries(list.map(e => [e.id, e]));
export const EVENT_IDS = list.map(e => e.id);
