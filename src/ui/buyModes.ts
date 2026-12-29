/** Buy-amount options shared by the Shop, shelf and Sprint upgrade list. */
import { createContext, useContext } from 'react';
import type { BuyMode } from '../game/types';

export const BUY_MODES = [
  { id: 1, label: '×1' },
  { id: 10, label: '×10' },
  { id: 100, label: '×100' },
  { id: 'max', label: 'MAX' },
] as const satisfies readonly { id: BuyMode; label: string }[];

export interface BuyModeState {
  mode: BuyMode;
  setMode: (mode: BuyMode) => void;
}

export const BuyModeContext = createContext<BuyModeState>({ mode: 1, setMode: () => undefined });

export function useBuyMode(): BuyModeState {
  return useContext(BuyModeContext);
}
