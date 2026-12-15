// One server-side home for the numbers the Wigglypop web shows or the services enforce.
// GET smartrotom/wigglypop/config serves the public subset; the web never holds a second copy.
// Fields grow per slice; nothing is added before its reader exists.
export const WIGGLYPOP_CONFIG = {
  // Escrow keeps the fee. The seller receives the subtotal.
  FEE_RATE: 0.025,
  // A price this many percent (or more) under the valuation reads «Buen precio».
  GOOD_PRICE_PCT: 5,
  // Incident text length, shared by the DTO and the web counter.
  INCIDENT_TEXT_MIN: 10,
  INCIDENT_TEXT_MAX: 500,
} as const;
