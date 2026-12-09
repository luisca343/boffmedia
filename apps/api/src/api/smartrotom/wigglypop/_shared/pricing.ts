// Escrow keeps the fee. The seller receives the subtotal.
export const WIGGLYPOP_FEE_RATE = 0.025;

export function computeFee(subtotal: number): number {
  return Math.round(subtotal * WIGGLYPOP_FEE_RATE);
}
