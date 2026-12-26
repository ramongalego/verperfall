import type { TideDef } from '../core/types.ts';

/** What the ground itself does in some fights, one per act. Null where nothing happens yet. The map marks these fights with `mark`. */
export const TIDES: (TideDef | null)[] = [
  { name: 'High tide', art: 'high-tide', mark: 0, every: 2, gold: 10, text: 'After every second turn a wave leaves Water on everyone, you included. Pays 10 more gold.', short: 'Water on everyone every second turn, 10 more gold' },
  null,
  null,
];
