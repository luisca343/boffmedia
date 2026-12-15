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
  // An auction must end between now + AUCTION_MIN_HOURS and now + AUCTION_MAX_DAYS.
  AUCTION_MIN_HOURS: 1,
  AUCTION_MAX_DAYS: 7,
  // An offer or counter-offer not answered within this many hours reads as caducada.
  OFFER_TTL_HOURS: 48,
  // «Lo busco»: saved searches per player, and the minimum gap between two alerts of one search.
  SAVED_SEARCH_MAX: 10,
  SAVED_SEARCH_NAME_MAX: 40,
  ALERT_THROTTLE_MIN: 60,
  // A Lote: 2 to LOT_MAX Pokémon sold as one listing. Only these formats make sense for one.
  LOT_FORMATS: ['fixed', 'offer'],
  LOT_MIN: 2,
  LOT_MAX: 6,
  LOT_TITLE_MIN: 3,
  LOT_TITLE_MAX: 60,
} as const;

export type LotFormat = (typeof WIGGLYPOP_CONFIG.LOT_FORMATS)[number];
