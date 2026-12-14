/**
 * Pull&Bewear's catalogue: typed constants plus the pure helpers over them. There is no table:
 * the garments are code, so a price or a skin id changes with a deploy, and the checkout prices
 * from here and never from the client.
 *
 * Every owner-supplied field of the first garments is a PLACEHOLDER (owner question OQ2). They
 * are replaced before the app row is activated (task SL1-T16). `isPlaceholder` lets a guard or a
 * test tell which garments are still stand-ins.
 */

/** The wearable slots, in the order the shop lists them. */
export const PB_SLOTS = ['cabeza', 'torso', 'piernas', 'pies'] as const;
export type PbSlot = (typeof PB_SLOTS)[number];

/** The item every skin is delivered as (Armourer's Workshop's skin stack). */
export const CARRIER_ITEM = 'armourers_workshop:skin';

/** Bare AW skin type names, as the mod resolves them (`SkinTypes.byName`). */
const SKIN_TYPE_BY_SLOT: Record<PbSlot, string> = {
  cabeza: 'head',
  torso: 'chest',
  piernas: 'legs',
  pies: 'feet',
};

export function skinTypeFor(slot: PbSlot): string {
  return SKIN_TYPE_BY_SLOT[slot];
}

export interface PbCollectionDef {
  id: string;
  name: string;
  /** Hex colour the web tints the collection with. */
  accent: string;
  /** ISO instant the sale opens (inclusive). Absent = already open. */
  saleStart?: string;
  /** ISO instant the sale closes (exclusive). Absent = never closes. */
  saleEnd?: string;
}

export interface PbGarmentDef {
  /** Stable id, at most 48 chars (rotom_pb_owned.garment_id). */
  id: string;
  collectionId: string;
  slot: PbSlot;
  name: string;
  /** Source reference shown in the shop (character / series). */
  ref: string;
  description: string;
  /** List price in StarBank coins, a positive integer. */
  price: number;
  /** Armourer's Workshop skin id the Caja delivers. Never sent to the web. */
  skinId: string;
  /** Slug of the files the asset script writes: /smartrotom/armourers/pullbewear/<asset>.{obj,mtl,png,still.png}. */
  asset: string;
}

/** A set of garments sold together at one price. A garment belongs to at most one set. */
export interface PbSetDef {
  id: string;
  collectionId: string;
  name: string;
  /** Source reference shown in the shop. */
  ref: string;
  /** Price of the whole set in StarBank coins (a non-negative integer). */
  price: number;
  /** Garment ids, in the order the shop lists them. */
  items: string[];
}

export type SaleState = 'upcoming' | 'on' | 'ended';

const PLACEHOLDER = 'PLACEHOLDER';
/** Stand-in price: obviously not a real one. Replaced in SL1-T16. */
const PLACEHOLDER_PRICE = 1;

export const PB_COLLECTIONS: readonly PbCollectionDef[] = [
  { id: 'personajes', name: `${PLACEHOLDER} Personajes`, accent: '#808080' },
];

function stub(
  id: string,
  slot: PbSlot,
  character: string,
  part: string,
): PbGarmentDef {
  return {
    id,
    collectionId: 'personajes',
    slot,
    name: `${PLACEHOLDER} ${character} · ${part}`,
    ref: `${PLACEHOLDER} ${character}`,
    description: `${PLACEHOLDER}: texto pendiente del propietario.`,
    price: PLACEHOLDER_PRICE,
    skinId: `${PLACEHOLDER}:${id}`,
    asset: id,
  };
}

export const PB_GARMENTS: readonly PbGarmentDef[] = [
  stub('a-cabeza', 'cabeza', 'A', 'cabeza'),
  stub('luffy-cabeza', 'cabeza', 'Luffy', 'pelo y sombrero'),
  stub('luffy-torso', 'torso', 'Luffy', 'torso'),
  stub('luffy-piernas', 'piernas', 'Luffy', 'piernas'),
  stub('sayori-cabeza', 'cabeza', 'Sayori', 'cabeza'),
  stub('sayori-torso', 'torso', 'Sayori', 'torso'),
  stub('sayori-piernas', 'piernas', 'Sayori', 'piernas'),
  stub('sayori-pies', 'pies', 'Sayori', 'pies'),
];

/**
 * The two launch sets (owner answer SL3-T02). Name, ref and price are PLACEHOLDERS until the owner
 * supplies them (task SL1-T16): the prices are chosen only so that no share rounds to zero. The
 * A helmet stays a single garment.
 */
export const PB_SETS: readonly PbSetDef[] = [
  {
    id: 'luffy',
    collectionId: 'personajes',
    name: `${PLACEHOLDER} Conjunto Luffy`,
    ref: `${PLACEHOLDER} Luffy`,
    price: 15,
    items: ['luffy-cabeza', 'luffy-torso', 'luffy-piernas'],
  },
  {
    id: 'sayori',
    collectionId: 'personajes',
    name: `${PLACEHOLDER} Conjunto Sayori`,
    ref: `${PLACEHOLDER} Sayori`,
    price: 20,
    items: ['sayori-cabeza', 'sayori-torso', 'sayori-piernas', 'sayori-pies'],
  },
];

export function isPlaceholder(garment: PbGarmentDef): boolean {
  return garment.name.startsWith(PLACEHOLDER);
}

export function garmentById(id: string): PbGarmentDef | undefined {
  return PB_GARMENTS.find((g) => g.id === id);
}

export function collectionById(id: string): PbCollectionDef | undefined {
  return PB_COLLECTIONS.find((c) => c.id === id);
}

/** Whether the collection is on sale at `now`: the start is inclusive, the end exclusive. */
export function saleState(
  collection: Pick<PbCollectionDef, 'saleStart' | 'saleEnd'>,
  now: Date,
): SaleState {
  const t = now.getTime();
  if (collection.saleStart && t < Date.parse(collection.saleStart)) {
    return 'upcoming';
  }
  if (collection.saleEnd && t >= Date.parse(collection.saleEnd)) {
    return 'ended';
  }
  return 'on';
}

/** Whole days left in an open sale, rounded up; null when it never closes or is not open. */
export function daysLeft(
  collection: Pick<PbCollectionDef, 'saleStart' | 'saleEnd'>,
  now: Date,
): number | null {
  if (!collection.saleEnd || saleState(collection, now) !== 'on') return null;
  return Math.ceil(
    (Date.parse(collection.saleEnd) - now.getTime()) / 86_400_000,
  );
}

export function setById(id: string): PbSetDef | undefined {
  return PB_SETS.find((s) => s.id === id);
}

/** The set a garment belongs to, if any. */
export function setOf(garmentId: string): PbSetDef | undefined {
  return PB_SETS.find((s) => s.items.includes(garmentId));
}

/**
 * The ids a quote needs ownership for: the basket's garments plus every sibling of a set they
 * belong to (a set completes with pieces the player already owns, which are not in the basket).
 */
export function quoteScope(garmentIds: readonly string[]): string[] {
  const out = new Set(garmentIds);
  for (const id of garmentIds) {
    for (const sibling of setOf(id)?.items ?? []) out.add(sibling);
  }
  return [...out];
}

/**
 * What each piece of a set costs when buying it completes the set: shares proportional to list
 * prices, each rounded to the nearest 5, the rounding remainder on the dearest piece (the first
 * of them in set order), so the shares always add up to the set price.
 */
export function setShares(
  set: Pick<PbSetDef, 'price' | 'items'>,
  garments: readonly Pick<PbGarmentDef, 'id' | 'price'>[] = PB_GARMENTS,
): Record<string, number> {
  const price = (id: string) => garments.find((g) => g.id === id)?.price ?? 0;
  const sum = set.items.reduce((acc, id) => acc + price(id), 0);
  const shares: Record<string, number> = {};
  let top: string | null = null;
  let assigned = 0;
  for (const id of set.items) {
    shares[id] =
      sum > 0 ? Math.round((price(id) * set.price) / sum / 5) * 5 : 0;
    assigned += shares[id];
    if (top === null || price(id) > price(top)) top = id;
  }
  if (top !== null) shares[top] += set.price - assigned;
  return shares;
}
