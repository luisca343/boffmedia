import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Logger } from 'nestjs-pino';
import { WingullFacadeService } from '../../wingull/wingull.facade.service';
import { PokemonFacadeService } from '../../pokemon/pokemon.facade.service';
import {
  ListingWithContents,
  WigglypopListingsRepository,
} from '../repositories/wigglypop-listings.repository';
import { WigglypopTradingRepository } from '../repositories/wigglypop-trading.repository';
import { WigglypopOrdersRepository } from '../repositories/wigglypop-orders.repository';
import { WigglypopValuationService } from './wigglypop-valuation.service';
import { WigglypopSavedSearchesService } from './wigglypop-saved-searches.service';
import { pokemonKey } from '../_shared/pokemon-key.util';
import { generateWpCode } from '../_shared/code.util';
import { typesFor } from '../_shared/species-types.util';
import { WIGGLYPOP_CONFIG } from '../_shared/wigglypop.config';
import { ApiErrorCode, userError } from '@/common/errors/user-error';
import {
  CreateListingDto,
  ListListingsQueryDto,
  ListingItemInputDto,
  ListingMonInputDto,
  PuestoQueryDto,
  UpdateListingDto,
  ValuateDto,
  isItemsKind,
  resolveMonSlot,
} from '../dto/wigglypop.dto';
import {
  WigglypopItemCatalogEntity,
  WigglypopListingEntity,
  WigglypopListingListEntity,
  WigglypopPuestoEntity,
  WigglypopSellerEntity,
  WigglypopValuationEntity,
  WigglypopWatchlistEntity,
} from '../entities/wigglypop.entity';

// What the public listings route may serve through the `statuses` filter.
const PUBLIC_STATUSES: string[] = ['activo', 'vendido'];

// The shape the Pixelmon /pc endpoint hands back. Mirrors apps/web's PCData — the API stores
// no PC of its own, it re-reads the live one every time it needs to prove something.
interface PcSlot {
  pokemon: Record<string, any>;
  index: number;
  box: number;
}
interface PcBox {
  boxNumber: number;
  pokemon: (PcSlot | null)[];
}
interface PcData {
  boxes: PcBox[];
}

// A mon is not sellable if the seller does not actually have it. Everything in this file that
// touches a mon goes through verifyMonInPc().
export interface VerifiedMon {
  raw: Record<string, any>;
  input: ListingMonInputDto;
  box: number;
  index: number;
}

@Injectable()
export class WigglypopListingsService {
  constructor(
    private readonly logger: Logger,
    private readonly listingsRepository: WigglypopListingsRepository,
    private readonly tradingRepository: WigglypopTradingRepository,
    private readonly ordersRepository: WigglypopOrdersRepository,
    private readonly valuation: WigglypopValuationService,
    private readonly wingull: WingullFacadeService,
    private readonly pokemon: PokemonFacadeService,
    private readonly savedSearches: WigglypopSavedSearchesService,
  ) {}

  // ─── PC verification ────────────────────────────────────────────────────────

  /**
   * Proves a player really holds the mon they claim to, at the slot they claim it is in.
   *
   * This is the load-bearing anti-fraud check of the whole market: without it a player could
   * list a Pokémon they never owned, or list one, move it away, and still take the money. We
   * re-read the LIVE PC and recompute the same content hash the web app computed — position
   * alone proves nothing, because slots are reused the moment a mon is moved.
   */
  async verifyMonInPc(
    uuid: string,
    input: ListingMonInputDto,
  ): Promise<VerifiedMon> {
    const { box: boxNo, index } = resolveMonSlot(input);

    let pc: PcData;
    try {
      pc = (await this.wingull.getPC(uuid)) as PcData;
    } catch (error: any) {
      throw new BadRequestException(
        `Could not read the PC of ${uuid} to verify the Pokémon: ${error?.message}`,
      );
    }

    const box = pc?.boxes?.find((b) => b.boxNumber === boxNo);
    const slot = box?.pokemon?.find(
      (p): p is PcSlot => !!p && p.index === index,
    );
    if (!slot?.pokemon) {
      throw new ConflictException(
        userError(
          ApiErrorCode.WP_MON_GONE,
          `There is no Pokémon in box ${boxNo}, slot ${index} of your PC — it may have been moved.`,
        ),
      );
    }

    // The hash is recomputed from the LIVE mon, never from anything the client sent. This is
    // what the "Propiedad verificada (PC)" badge actually means.
    const actualKey = pokemonKey({
      dex: Number(slot.pokemon.dex),
      palette: slot.pokemon.palette,
      nature: slot.pokemon.nature,
      ability: slot.pokemon.ability,
      ivs: slot.pokemon.ivs,
    });

    if (actualKey !== input.pokemonKey) {
      throw new ConflictException(
        userError(
          ApiErrorCode.WP_MON_GONE,
          `The Pokémon in box ${boxNo}, slot ${index} is not the one you selected — it may have ` +
            `been moved or changed. Reopen your PC and try again.`,
        ),
      );
    }

    return { raw: slot.pokemon, input, box: boxNo, index };
  }

  /**
   * The check a BUYER triggers (RF-15): is each listed Pokémon still in its seller's PC?
   *
   * One live PC read per seller, however many of their listings are in the order, and the
   * whole PC is searched by key, not just the original slot: a Pokémon moved to another box
   * is still the seller's to hand over. Two outcomes only:
   *  - the read succeeded and a key is absent: the listing is cancelled (which releases its
   *    lock) and the buy is refused WP_MON_GONE, so nobody pays for a Pokémon that is gone;
   *  - the read threw: warn and carry on, because the market must not stop whenever the game
   *    server is down. The seller's hand-delivery and the buyer's confirmation still guard it.
   */
  async verifyStillInPc(listings: ListingWithContents[]): Promise<void> {
    const bySeller = new Map<string, ListingWithContents[]>();
    for (const l of listings) {
      if (l.mons.length === 0) continue;
      bySeller.set(l.sellerUuid, [...(bySeller.get(l.sellerUuid) ?? []), l]);
    }

    for (const [sellerUuid, theirs] of bySeller) {
      let held: Set<string>;
      try {
        const pc = (await this.wingull.getPC(sellerUuid)) as PcData;
        held = new Set<string>();
        for (const box of pc?.boxes ?? []) {
          for (const slot of box?.pokemon ?? []) {
            if (!slot?.pokemon) continue;
            held.add(
              pokemonKey({
                dex: Number(slot.pokemon.dex),
                palette: slot.pokemon.palette,
                nature: slot.pokemon.nature,
                ability: slot.pokemon.ability,
                ivs: slot.pokemon.ivs,
              }),
            );
          }
        }
      } catch (error: any) {
        this.logger.warn(
          `Wigglypop: could not re-read the PC of ${sellerUuid} to confirm a sale ` +
            `(${error?.message}); letting the purchase continue`,
        );
        continue;
      }

      for (const listing of theirs) {
        if (listing.mons.every((m) => held.has(m.pokemonKey))) continue;
        await this.listingsRepository.transition(
          listing.id,
          ['activo', 'pausado'],
          'cancelado',
        );
        throw new ConflictException(
          userError(
            ApiErrorCode.WP_MON_GONE,
            `A Pokémon in listing ${listing.code} is no longer in the seller's PC`,
          ),
        );
      }
    }
  }

  /** Turns a verified live mon into the frozen listing snapshot, valued deterministically. */
  private snapshotMon(v: VerifiedMon) {
    const p = v.raw;
    const legendary = Boolean(p.legendary ?? false);
    // Pixelmon calls a non-standard colouring a "palette"; anything that is not `none` is a
    // shiny for our purposes, which is also exactly what the PC app shows.
    const shiny =
      Boolean(p.shiny) ||
      (typeof p.palette === 'string' &&
        p.palette !== '' &&
        p.palette.toLowerCase() !== 'none');

    const { value, rarity } = this.valuation.valuateMon({
      level: Number(p.level ?? 1),
      ivs: Array.isArray(p.ivs) ? p.ivs.map(Number) : [],
      shiny,
      legendary,
      // PokemonW calls the held item `item`, not `heldItem` — the column is `held_item`.
      heldItem: p.item ?? p.heldItem ?? null,
    });

    // Species types from the datapack (the same JSON the web's typesOf reads), frozen onto the
    // snapshot so the type filter is a plain indexed read. Unknown dex -> NULL, never a throw.
    const { type1, type2 } = typesFor(
      this.pokemon.getPokemonByDex(Number(p.dex)),
      p.form ?? null,
    );

    return {
      pokemonKey: v.input.pokemonKey,
      sourceBox: v.box,
      sourceIndex: v.index,
      dex: Number(p.dex),
      species: String(p.species ?? p.name ?? 'Pokémon'),
      form: p.form ?? null,
      palette: p.palette ?? null,
      name: p.name ?? null,
      level: Number(p.level ?? 1),
      nature: p.nature ?? null,
      ability: p.ability ?? null,
      gender: p.gender ?? null,
      heldItem: p.item ?? p.heldItem ?? null,
      ball: p.ball ?? null,
      ot: p.ot ?? null,
      caughtIn: p.caughtIn ?? null,
      ivs: Array.isArray(p.ivs) ? p.ivs.map(Number) : null,
      evs: Array.isArray(p.evs) ? p.evs.map(Number) : null,
      stats: Array.isArray(p.stats) ? p.stats.map(Number) : null,
      moves: Array.isArray(p.moves) ? p.moves : null,
      rarity,
      legendary,
      shiny,
      value,
      type1,
      type2,
    };
  }

  /**
   * Items are DECLARED, not verified.
   *
   * There is no way to read a player's bag — the game server exposes no such route — so an item
   * listing cannot be checked the way a mon can. The seller picks from the catalogue and says
   * what they have. That is a real hole and the UI says so; it is also why an item sale still
   * settles through escrow, with the buyer confirming receipt before the seller sees a coin.
   *
   * The catalogue fills in whatever the client did not send (name, category, price). An id
   * that is not in it is rejected: the sell flow only offers catalogue items.
   */
  private async snapshotItems(inputs: ListingItemInputDto[]) {
    const catalog = await this.listingsRepository.findCatalogEntries(
      inputs.map((i) => i.itemId),
    );
    const byId = new Map(catalog.map((c) => [c.id, c]));

    // An id the catalogue does not know is refused: the picker only offers catalogue items.
    const unknown = inputs.find((i) => !byId.has(i.itemId));
    if (unknown) {
      throw new BadRequestException(
        `Unknown catalogue item "${unknown.itemId}"`,
      );
    }

    return inputs.map((i) => {
      const entry = byId.get(i.itemId);
      return {
        itemId: i.itemId,
        itemName: i.itemName ?? entry?.name ?? i.itemId,
        category: i.category ?? entry?.category ?? 'otros',
        qty: i.qty,
        // An item with no catalog price and no declared price is worth 0 — never a guess.
        unitPrice: i.unitPrice ?? entry?.refPrice ?? 0,
      };
    });
  }

  /** The item picker's source of truth. Public, unparameterised, cacheable. */
  async listCatalog(): Promise<WigglypopItemCatalogEntity[]> {
    const entries = await this.listingsRepository.listCatalog();
    return entries.map((e) => ({
      id: e.id,
      name: e.name,
      category: e.category,
      refPrice: e.refPrice,
      sprite: e.sprite,
    }));
  }

  // ─── Entity mapping ─────────────────────────────────────────────────────────

  private async toEntity(
    listing: ListingWithContents,
  ): Promise<WigglypopListingEntity> {
    const username = await this.listingsRepository.findSellerUsername(
      listing.sellerUuid,
    );
    return this.toEntitySync(listing, username);
  }

  private toEntitySync(
    listing: ListingWithContents,
    username: string | null,
  ): WigglypopListingEntity {
    return {
      id: listing.id,
      code: listing.code,
      seller: { uuid: listing.sellerUuid, username },
      kind: listing.kind,
      format: listing.format,
      title: listing.title,
      note: listing.note,
      status: listing.status,
      price: listing.price,
      value: listing.value,
      escrow: listing.escrow,
      views: listing.views,
      watchers: listing.watchers,
      offers: listing.offers,
      mons: listing.mons.map((m) => ({ ...m })) as any,
      items: listing.items.map((i) => ({ ...i })) as any,
      startsAt: listing.startsAt,
      endsAt: listing.endsAt,
      currentBid: listing.currentBid,
      bids: listing.bids,
      minIncrement: listing.minIncrement,
      buyNow: listing.buyNow,
      wants: listing.wants,
      tradePlus: listing.tradePlus,
      soldAt: listing.soldAt,
      soldFor: listing.soldFor,
      soldOrderId: listing.soldOrderId,
      createdAt: listing.createdAt,
      updatedAt: listing.updatedAt,
    };
  }

  /** Batches the seller-name lookup across a page instead of firing one query per card. */
  async toEntities(
    listings: ListingWithContents[],
  ): Promise<WigglypopListingEntity[]> {
    const names = await this.listingsRepository.findUsernamesByUuids([
      ...new Set(listings.map((l) => l.sellerUuid)),
    ]);
    return listings.map((l) =>
      this.toEntitySync(l, names.get(l.sellerUuid) ?? null),
    );
  }

  // ─── Queries ────────────────────────────────────────────────────────────────

  async list(query: ListListingsQueryDto): Promise<WigglypopListingListEntity> {
    if (
      query.priceMin !== undefined &&
      query.priceMax !== undefined &&
      query.priceMin > query.priceMax
    ) {
      throw new BadRequestException('priceMin must not exceed priceMax');
    }
    // This route is public: through `statuses` it only ever serves what is for sale or sold.
    // A seller reads their own paused/cancelled listings through GET puesto, never here.
    // `ids` is the exception (RF-51): a lookup by key for the Cesta, which must see sold,
    // paused and cancelled lines to mark them. It lists only the ids asked for.
    const statuses = query.statuses
      ? query.statuses.filter((s) => PUBLIC_STATUSES.includes(s))
      : undefined;
    const { items, total } = await this.listingsRepository.search({
      ...query,
      statuses: statuses?.length
        ? statuses
        : query.statuses
          ? ['activo']
          : undefined,
    });
    return {
      items: await this.toEntities(items),
      total,
      page: query.page ?? 1,
      limit: query.limit ?? 24,
    };
  }

  /**
   * The seller's own board: their listings of any status for the tab, the count per tab and the
   * four KPIs. Private, so it is keyed by the session uuid the caller passes, never by a path.
   */
  async puesto(
    sellerUuid: string,
    query: PuestoQueryDto,
  ): Promise<WigglypopPuestoEntity> {
    const tab = query.tab ?? 'activos';
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const [{ items, total }, counts, kpis] = await Promise.all([
      this.listingsRepository.puestoPage(sellerUuid, tab, page, limit),
      this.listingsRepository.puestoCounts(sellerUuid),
      this.listingsRepository.puestoKpis(sellerUuid, new Date()),
    ]);
    const entities = await this.toEntities(items);
    return {
      items: entities.map((e) => ({
        ...e,
        saves: e.watchers,
        soldPrice: e.soldFor,
      })),
      total,
      page,
      limit,
      counts,
      kpis,
    };
  }

  async get(id: number): Promise<WigglypopListingEntity> {
    const listing = await this.listingsRepository.findById(id);
    if (!listing) throw new NotFoundException(`Listing ${id} not found`);
    await this.listingsRepository.incrementViews(id);
    return this.toEntity(listing);
  }

  // ─── Mutations ──────────────────────────────────────────────────────────────

  /** A WP_STATUS_TRANSITION refusal (409): the listing's state does not allow that change. */
  private statusTransition(message: string): ConflictException {
    return new ConflictException(
      userError(ApiErrorCode.WP_STATUS_TRANSITION, message),
    );
  }

  /** A WP_AUCTION_BOUNDS refusal; the message starts with the offending field's name. */
  private auctionBounds(field: string, detail: string): BadRequestException {
    return new BadRequestException(
      userError(ApiErrorCode.WP_AUCTION_BOUNDS, `${field}: ${detail}`),
    );
  }

  /** A Lote is 2-LOT_MAX Pokémon, a 3-60 character title, a price above 0 and a fixed or offer format. */
  private assertLotShape(
    dto: CreateListingDto,
    format: string,
    monCount: number,
    itemCount: number,
  ): void {
    const { LOT_MIN, LOT_MAX, LOT_TITLE_MIN, LOT_TITLE_MAX, LOT_FORMATS } =
      WIGGLYPOP_CONFIG;
    if (itemCount > 0) {
      throw new BadRequestException('A lot holds Pokémon only');
    }
    if (monCount < LOT_MIN || monCount > LOT_MAX) {
      throw new BadRequestException(
        `A lot must carry between ${LOT_MIN} and ${LOT_MAX} Pokémon`,
      );
    }
    const title = dto.title?.trim() ?? '';
    if (title.length < LOT_TITLE_MIN || title.length > LOT_TITLE_MAX) {
      throw new BadRequestException(
        `A lot title must be ${LOT_TITLE_MIN}-${LOT_TITLE_MAX} characters`,
      );
    }
    if (!(LOT_FORMATS as readonly string[]).includes(format)) {
      throw new BadRequestException(
        `A lot can only be sold as ${LOT_FORMATS.join(' or ')}`,
      );
    }
    if (dto.price <= 0) {
      throw new BadRequestException('A lot needs a price above 0');
    }
  }

  async create(dto: CreateListingDto): Promise<WigglypopListingEntity> {
    const format = dto.format ?? 'fixed';

    // The sell flow sends a singular `mon` / `item`; the bundle form sends `mons` / `items`.
    // Both are accepted and collapse to the same thing here.
    const monInputs = dto.mons?.length ? dto.mons : dto.mon ? [dto.mon] : [];
    const itemInputs = dto.items?.length
      ? dto.items
      : dto.item
        ? [dto.item]
        : [];

    if (dto.kind === 'mon' && monInputs.length !== 1) {
      throw new BadRequestException(
        'A `mon` listing must carry exactly one Pokémon',
      );
    }
    if (isItemsKind(dto.kind) && itemInputs.length === 0) {
      throw new BadRequestException('An item listing must carry an item');
    }
    if (dto.kind === 'bundle') {
      this.assertLotShape(dto, format, monInputs.length, itemInputs.length);
    }

    // An auction's end is computed HERE, from durationDays, and never taken from a client
    // clock — a skewed or hostile browser must not be able to decide when bidding closes.
    // Whatever way it arrives, the end must fall in [now + AUCTION_MIN_HOURS, now + AUCTION_MAX_DAYS].
    let endsAt: Date | null = null;
    if (format === 'auction') {
      const now = Date.now();
      if (dto.durationDays) {
        endsAt = new Date(now + dto.durationDays * 24 * 60 * 60 * 1000);
      } else if (dto.endsAt) {
        endsAt = new Date(dto.endsAt);
      } else {
        throw new BadRequestException(
          'An auction needs a `durationDays` (1-7) or an explicit `endsAt`',
        );
      }
      const earliest = now + WIGGLYPOP_CONFIG.AUCTION_MIN_HOURS * 3_600_000;
      const latest = now + WIGGLYPOP_CONFIG.AUCTION_MAX_DAYS * 86_400_000;
      if (
        Number.isNaN(endsAt.getTime()) ||
        endsAt.getTime() < earliest ||
        endsAt.getTime() > latest
      ) {
        throw this.auctionBounds(
          'endsAt',
          `An auction must end between ${WIGGLYPOP_CONFIG.AUCTION_MIN_HOURS} hour and ${WIGGLYPOP_CONFIG.AUCTION_MAX_DAYS} days from now`,
        );
      }
      if (dto.buyNow != null && dto.buyNow < dto.price) {
        throw this.auctionBounds(
          'buyNow',
          'The buy-now price cannot be below the starting price',
        );
      }
      if (
        dto.minIncrement != null &&
        (dto.minIncrement < 1 || dto.minIncrement > dto.price)
      ) {
        throw this.auctionBounds(
          'minIncrement',
          'The minimum increment must be between 1 and the starting price',
        );
      }
    }

    // Every mon is verified against the seller's LIVE PC before the listing exists. A mon they
    // do not hold never reaches the market. Items cannot be verified — see snapshotItems().
    const verified: VerifiedMon[] = [];
    for (const mon of monInputs) {
      verified.push(await this.verifyMonInPc(dto.sellerUuid, mon));
    }

    const mons = verified.map((v) => this.snapshotMon(v));
    if (new Set(mons.map((m) => m.pokemonKey)).size !== mons.length) {
      throw new BadRequestException('A Pokémon cannot be in the lot twice');
    }
    const items = itemInputs.length ? await this.snapshotItems(itemInputs) : [];

    // CUSTODY LOCK: Before creating the listing, check if any mon is already locked.
    // This is the single guarded transition that prevents double-listing.
    for (const mon of mons) {
      const existingLock = await this.listingsRepository.findCustodyLock(
        dto.sellerUuid,
        mon.pokemonKey,
      );
      if (existingLock !== null) {
        throw new ConflictException(
          userError(
            ApiErrorCode.WP_ALREADY_LISTED,
            'This Pokémon is already listed',
          ),
        );
      }
    }

    // The listing's tasación is the sum of what is inside it — the asking price is whatever
    // the seller chose, and the two are shown side by side.
    const value =
      mons.reduce((acc, m) => acc + m.value, 0) +
      this.valuation.valuateItems(
        items.map((i) => ({ qty: i.qty, refPrice: i.unitPrice })),
      ).value;

    const title =
      dto.title?.trim() ||
      mons[0]?.species ||
      items[0]?.itemName ||
      'Lote Wigglypop';

    const listing = await this.listingsRepository.create(
      {
        code: generateWpCode('LST'),
        sellerUuid: dto.sellerUuid,
        // Stored exactly as sent, so a listing reads back with the `kind` it was created with.
        kind: dto.kind,
        format,
        title,
        note: dto.note ?? null,
        price: dto.price,
        value,
        escrow: dto.escrow,
        endsAt,
        minIncrement: dto.minIncrement,
        buyNow: dto.buyNow ?? null,
        wants: dto.wants ?? null,
        tradePlus: dto.tradePlus,
      },
      mons as any,
      items as any,
    );

    // CUSTODY LOCK: Now that the listing exists, lock each mon to prevent concurrent
    // modifications. If locking fails (mon was just listed by another request), we
    // cascade-delete the listing we just created via the FK.
    try {
      for (const mon of mons) {
        await this.listingsRepository.lockMon(
          dto.sellerUuid,
          mon.pokemonKey,
          listing.id,
        );
      }
    } catch (error: any) {
      // All or nothing: release whatever was locked, then delete the listing (the cascade
      // removes its mon rows), so a half-locked lot never stays on the books.
      await this.listingsRepository.releaseCustodyByListing(listing.id);
      await this.listingsRepository.delete(listing.id);
      // The unique key on (seller, pokemon_key) lost a race with another listing request.
      if (
        error?.code === 'ER_DUP_ENTRY' ||
        error?.message === 'This Pokémon is already listed'
      ) {
        throw new ConflictException(
          userError(
            ApiErrorCode.WP_ALREADY_LISTED,
            'This Pokémon is already listed',
          ),
        );
      }
      throw new BadRequestException(
        error?.message ?? 'Could not lock the Pokémon',
      );
    }

    // «Lo busco»: tell the players whose saved search this listing matches. Best-effort and
    // behind its own kill switch: it never fails or delays the create.
    await this.savedSearches.notifyNewListing({
      id: listing.id,
      sellerUuid: listing.sellerUuid,
      title: listing.title,
      kind: listing.kind,
      format: listing.format,
      price: listing.price,
      mons: mons.map((m) => ({
        species: m.species,
        rarity: m.rarity,
        shiny: m.shiny,
        legendary: m.legendary,
        ivs: m.ivs ?? null,
        type1: m.type1 ?? null,
        type2: m.type2 ?? null,
      })),
      items: items.map((i) => ({ itemName: i.itemName })),
    });

    return this.toEntity(listing);
  }

  async update(
    id: number,
    dto: UpdateListingDto,
  ): Promise<WigglypopListingEntity> {
    const listing = await this.listingsRepository.findById(id);
    if (!listing) throw new NotFoundException(`Listing ${id} not found`);
    this.assertSeller(listing, dto.actorUuid);

    // D13: a seller edits an open listing only. reservado (an order holds it), vendido and
    // cancelado are not theirs to touch; the only status they move is activo <-> pausado.
    if (listing.status !== 'activo' && listing.status !== 'pausado') {
      throw this.statusTransition(
        `A ${listing.status} listing can no longer be edited`,
      );
    }
    const target = dto.status;
    if (target !== undefined && target !== 'activo' && target !== 'pausado') {
      throw this.statusTransition(`A listing cannot be moved to ${target}`);
    }
    // An auction with bids is frozen: its price is what bidders agreed to chase and pausing
    // it would stop the clock on them.
    if (
      listing.format === 'auction' &&
      listing.bids > 0 &&
      (dto.price !== undefined ||
        (target !== undefined && target !== listing.status))
    ) {
      throw this.statusTransition(
        'An auction that already has bids cannot be paused or repriced',
      );
    }

    if (target !== undefined && target !== listing.status) {
      // Conditional on the status we just read: an order that reserved it meanwhile wins.
      const moved = await this.listingsRepository.transition(
        id,
        [listing.status],
        target,
      );
      if (moved === 0) {
        throw this.statusTransition(
          'This listing changed state while you were editing it',
        );
      }
    }

    const updated = await this.listingsRepository.update(id, {
      price: dto.price,
      note: dto.note,
    });
    return this.toEntity(updated as ListingWithContents);
  }

  async remove(id: number, actorUuid?: string): Promise<{ success: boolean }> {
    const listing = await this.listingsRepository.findById(id);
    if (!listing) throw new NotFoundException(`Listing ${id} not found`);
    this.assertSeller(listing, actorUuid);

    if (listing.status === 'reservado') {
      throw this.statusTransition(
        'This listing has a pending order against it and cannot be deleted',
      );
    }
    // A sold listing is a receipt — the order lines point at it. Deleting it would cascade the
    // sale out of existence.
    if (listing.status === 'vendido') {
      throw this.statusTransition(
        'A sold listing cannot be deleted — it is part of an order',
      );
    }

    // CUSTODY LOCK: the transition to cancelado is what releases the Pokémon (same transaction),
    // and it is conditional: an order that reserved the listing since we read it refuses it.
    const released = await this.listingsRepository.transition(
      id,
      ['activo', 'pausado', 'cancelado'],
      'cancelado',
    );
    if (released === 0) {
      throw this.statusTransition(
        'This listing has a pending order against it and cannot be deleted',
      );
    }

    await this.listingsRepository.delete(id);
    return { success: true };
  }

  private assertSeller(listing: ListingWithContents, actorUuid?: string): void {
    // actorUuid is optional on the DTO because these routes are @Public() and the client is
    // trusted to send it, like the rest of SmartRotom. When it IS sent, it must match.
    if (actorUuid && actorUuid !== listing.sellerUuid) {
      throw new ForbiddenException('Only the seller can modify this listing');
    }
  }

  // ─── Valuation ──────────────────────────────────────────────────────────────

  async valuate(dto: ValuateDto): Promise<WigglypopValuationEntity> {
    if (dto.items?.length) {
      const snapshot = await this.snapshotItems(dto.items);
      return this.valuation.valuateItems(
        snapshot.map((i) => ({ qty: i.qty, refPrice: i.unitPrice })),
      );
    }
    return this.valuation.valuateMon({
      level: dto.level,
      ivs: dto.ivs,
      shiny: dto.shiny,
      legendary: dto.legendary,
      heldItem: dto.heldItem,
    });
  }

  /**
   * What people have ACTUALLY paid for this species, oldest first.
   *
   * Derived from completed order lines — there is no price-history table and there must not be
   * one. Fewer than two real sales returns [], because a one-point "trend" is not a trend and a
   * fabricated curve would be worse than an empty chart.
   */
  async priceHistory(dex: number): Promise<number[]> {
    const prices = await this.listingsRepository.findSalePricesByDex(dex);
    return prices.length < 2 ? [] : prices;
  }

  // ─── Watchlist ──────────────────────────────────────────────────────────────

  async getWatchlist(uuid: string): Promise<WigglypopWatchlistEntity> {
    const ids = await this.tradingRepository.findWatchedListingIds(uuid);
    const listings = await this.listingsRepository.findManyByIds(ids);
    return {
      items: await this.toEntities(listings),
      total: listings.length,
    };
  }

  async setWatching(
    userUuid: string,
    listingId: number,
    watching: boolean,
  ): Promise<{ watching: boolean }> {
    const listing = await this.listingsRepository.findById(listingId);
    if (!listing) throw new NotFoundException(`Listing ${listingId} not found`);
    const result = await this.tradingRepository.setWatching(
      userUuid,
      listingId,
      watching,
    );
    return { watching: result };
  }

  // ─── Sellers ────────────────────────────────────────────────────────────────

  /**
   * A seller's public reputation. Every number is derived from real rows: `sales` counts
   * confirmed order lines, `rating` averages real reviews. A seller nobody has bought from has
   * sales: 0 and rating: null — the API never invents a rating for a newcomer.
   */
  async getSeller(uuid: string): Promise<WigglypopSellerEntity> {
    const [username, { rating, count }, sales, activeListings, reviews] =
      await Promise.all([
        this.listingsRepository.findSellerUsername(uuid),
        this.tradingRepository.sellerRating(uuid),
        this.ordersRepository.countCompletedSales(uuid),
        this.listingsRepository.countActiveBySeller(uuid),
        this.tradingRepository.findReviewsForSeller(uuid),
      ]);

    const reviewerNames = await this.listingsRepository.findUsernamesByUuids([
      ...new Set(reviews.map((r) => r.reviewerUuid)),
    ]);

    return {
      seller: { uuid, username },
      rating,
      sales,
      reviewCount: count,
      activeListings,
      reviews: reviews.map((r) => ({
        id: r.id,
        orderId: r.orderId,
        reviewer: {
          uuid: r.reviewerUuid,
          username: reviewerNames.get(r.reviewerUuid) ?? null,
        },
        rating: r.rating,
        body: r.body,
        createdAt: r.createdAt,
      })),
    };
  }
}
