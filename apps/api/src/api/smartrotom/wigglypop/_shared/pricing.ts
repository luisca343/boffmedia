import { WIGGLYPOP_CONFIG } from './wigglypop.config';

// Escrow keeps the fee. The seller receives the subtotal.
export const WIGGLYPOP_FEE_RATE = WIGGLYPOP_CONFIG.FEE_RATE;

export function computeFee(subtotal: number): number {
  return Math.round(subtotal * WIGGLYPOP_FEE_RATE);
}
