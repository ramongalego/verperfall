import type { EventDef } from '../core/types.ts';

const list: EventDef[] = [
  {
    id: 'tidal-font', name: 'The Tidal Font',
    text: 'A baptismal font breathes in and out with the sea. The water in it is warm, and something at the bottom is sharp.',
    choices: [
      { label: 'Drink', detail: 'Heal 14 HP', hp: 14, result: 'It tastes of iron and candle smoke. Your hands stop shaking.' },
      { label: 'Reach in', detail: 'Lose 7 HP. Upgrade a card', hp: -7, pick: 'upgrade', result: 'The cut is clean. So is the lesson.' },
    ],
  },
  {
    id: 'drowned-choir', name: 'The Drowned Choir',
    text: 'Forty robes sing under the nave floor. They leave a gap in the harmony, just the size of your voice.',
    choices: [
      { label: 'Sing', detail: 'Lose 8 maximum HP. Gain a relic', maxHp: -8, relic: true, result: 'They keep the note you gave them, and hand something up through the grate.' },
      { label: 'Listen', detail: 'Remove a card from your deck', pick: 'remove', result: 'You forget something, and feel lighter for it.' },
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
    id: 'saints-tomb', name: "The Saint's Tomb",
    text: 'The lid has slipped. Inside, the saint is all knuckles and gold thread, and still seems to be keeping count.',
    choices: [
      { label: 'Kneel', detail: 'Gain 6 maximum HP', maxHp: 6, result: 'The count stops at your name.' },
      { label: 'Train', detail: 'Lose 5 HP. Upgrade a card', hp: -5, pick: 'upgrade', result: 'You copy the shape of the dead hands until yours bleed.' },
      { label: 'Break the lid', detail: 'Lose 14 HP. Gain a relic', hp: -14, relic: true, result: 'The stone does not forgive you. The relic does not mind.' },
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
    id: 'sealed-library', name: 'The Sealed Library',
    text: 'Every book is swollen shut but one. The page it lies open at is still wet, and still being written.',
    choices: [
      { label: 'Read on', detail: 'Lose 9 HP. Gain a random rare card', hp: -9, rare: true, result: 'The last line is an apology, addressed to you.' },
      { label: 'Tear a page out', detail: 'Remove a card from your deck', pick: 'remove', result: 'Something you knew goes with it.' },
      { label: 'Sell the bindings', detail: 'Gain 30 gold', gold: 30, result: 'Good leather. You decide not to ask what kind.' },
    ],
  },
  {
    id: 'gallows-tree', name: 'The Gallows Tree',
    text: 'Purses hang from it, not people. A sign asks travellers to take only what they need.',
    choices: [
      { label: 'Take one', detail: 'Gain 25 gold', gold: 25, result: 'The branch lifts, a little lighter. So does your conscience.' },
      { label: 'Take them all', detail: 'Lose 11 HP. Gain 85 gold', hp: -11, gold: 85, result: 'The tree has roots, and the roots have opinions.' },
    ],
  },
  {
    id: 'old-master', name: 'The Old Master',
    text: 'She has fought the Heron forty times and lost forty times. She is happy to explain where you will go wrong.',
    choices: [
      { label: 'Listen', detail: 'Upgrade a card', pick: 'upgrade', result: 'It takes an hour. Thirty-nine of the lessons are about feet.' },
      { label: 'Spar', detail: 'Lose 10 HP. Gain 5 maximum HP', hp: -10, maxHp: 5, result: 'She hits like a door. You will remember it.' },
    ],
  },
  {
    id: 'lost-pilgrim', name: 'The Lost Pilgrim',
    text: 'He is sure the sea is that way. He has been sure for some time. His pack looks heavy and he looks tired.',
    choices: [
      { label: 'Walk with him', detail: 'Lose 20 gold. Heal 18 HP', gold: -20, hp: 18, result: 'You share supper. He was wrong about the sea, but right about the soup.' },
      { label: 'Trade stories', detail: 'Turn a card into a random rare card', pick: 'transform', result: 'You leave with his. It is better than yours was.' },
      { label: 'Point him home', detail: 'Nothing happens', result: 'He thanks you, and walks the other way.' },
    ],
  },
];
export const EVENTS: Record<string, EventDef> = Object.fromEntries(list.map(e => [e.id, e]));
export const EVENT_IDS = list.map(e => e.id);
