/** Buy-amount options shared by the Shop and the Sprint upgrade list. */
import type { BuyMode } from '../game/types';

export const BUY_MODES = [
  { id: 1, label: '×1' },
  { id: 10, label: '×10' },
  { id: 100, label: '×100' },
  { id: 'max', label: 'MAX' },
] as const satisfies readonly { id: BuyMode; label: string }[];
