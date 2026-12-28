import {
  Body,
  Controller,
  Delete,
  Get,
  HttpStatus,
  NotFoundException,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Request } from 'express';
import { Public } from '@api/_utils/decorators/public.decorator';
import { GameOrUserAuthGuard } from '@api/_utils/guards/game-or-user-auth.guard';
import { RequireSession } from '@api/_utils/decorators/require-session.decorator';
import {
  AuthPrincipal,
  CurrentMcUuid,
  CurrentUser,
} from '@api/_utils/decorators/current-user.decorator';
import { JwtAuthGuard } from '@api/auth/jwt-auth.guard';
import { RolesGuard } from '@api/_utils/guards/roles.guard';
import { USER_ROLES } from '@api/_utils/auth/roles.constants';
import { Roles } from '@api/_utils/decorators/roles.decorator';
import { resolveActor } from '@api/_utils/auth/actor';
import { WigglypopFacadeService } from './wigglypop.facade.service';
import {
  CounterOfferDto,
  CreateBidDto,
  CreateListingDto,
  CreateOfferDto,
  CreateOrderDto,
  CreateReviewDto,
  CreateSavedSearchDto,
  CreateTradeDto,
  DeleteListingDto,
  DeleteSavedSearchDto,
  ListListingsQueryDto,
  OpenIncidentDto,
  OrderActorDto,
  PuestoQueryDto,
  ResolveIncidentDto,
  RespondOfferDto,
  RespondTradeDto,
  UpdateListingDto,
  UpdateSavedSearchDto,
  ValuateDto,
  WatchlistDto,
} from './dto/wigglypop.dto';
import {
  WigglypopBidEntity,
  WigglypopConfigEntity,
  WigglypopItemCatalogEntity,
  WigglypopListingEntity,
  WigglypopListingListEntity,
  WigglypopMyBidEntity,
  WigglypopOfferEntity,
  WigglypopOrderEntity,
  WigglypopPuestoEntity,
  WigglypopReviewEntity,
  WigglypopSavedSearchEntity,
  WigglypopSavedSearchListEntity,
  WigglypopSellerEntity,
  WigglypopSuccessEntity,
  WigglypopTradeOfferEntity,
  WigglypopValuationEntity,
  WigglypopWatchResultEntity,
  WigglypopWatchlistEntity,
} from './entities/wigglypop.entity';

@ApiTags('SmartRotom | Wigglypop')
// NO class-level @Public(). It used to be here, and it made the whole
// marketplace anonymous: a player's watchlist (their buying intent), their
// complete order book with prices and counterparties, and the pending bids on
// their listings were all readable by anyone who knew a uuid — and a rival
// bidder could read the competing bids before placing their own. JwtAuthGuard's
// own docblock warns against exactly this shape: mark the public routes
// individually, because a class-level @Public() also silently disables every
// route-level guard beneath it.
@Controller('smartrotom/wigglypop')
export class WigglypopController {
  constructor(private readonly wigglypop: WigglypopFacadeService) {}

  // ==================== CONFIG ====================

  // ownership-ok: public by design - fee rate, «Buen precio» threshold and incident text bounds;
  // nothing in it belongs to anyone.
  @Public()
  @Get('config')
  @ApiOperation({
    summary: 'The numbers the web shows and the server enforces',
    description:
      'Served from one server file (WIGGLYPOP_CONFIG) so the web holds no second copy: the ' +
      'protection fee rate, the «Buen precio» percentage and the incident text bounds.',
  })
  @ApiResponse({ status: HttpStatus.OK, type: WigglypopConfigEntity })
  getConfig(): WigglypopConfigEntity {
    return this.wigglypop.getConfig();
  }

  // ==================== LISTINGS ====================

  // ownership-ok: public by design - the marketplace listing board.
  @Public()
  @Get('listings')
  @ApiOperation({
    summary: 'Browse the market',
    description:
      'Paginated. `sort` accepts relevance | price-asc | price-desc | iv | recent | ending; ' +
      'every sort ends on id DESC. Filters: `types` (type1 or type2 of a listed mon), ' +
      '`sellerUuid`, `statuses` (public: only activo and vendido are served), `priceMin` ' +
      '(must not exceed `priceMax`), rarities and the flag filters.',
  })
  @ApiResponse({ status: HttpStatus.OK, type: WigglypopListingListEntity })
  async listListings(
    @Query() query: ListListingsQueryDto,
  ): Promise<WigglypopListingListEntity> {
    return this.wigglypop.listListings(query);
  }

  // ownership-ok: there is no uuid parameter at all; the service is called with
  // @CurrentMcUuid(), so a player only ever reads their own board - unpublished, paused and
  // cancelled listings plus sales figures are private.
  @RequireSession()
  @Get('puesto')
  @ApiOperation({
    summary: 'My stall: my own listings, tab counts and four KPIs',
    description:
      'tab = activos (activo + reservado) | pausados | vendidos | todos; ordered by last ' +
      'change. Returns {items (with saves and soldPrice), total, page, limit, counts, kpis}. ' +
      'vendidoMes is the current calendar month in server time.',
  })
  @ApiResponse({ status: HttpStatus.OK, type: WigglypopPuestoEntity })
  async getPuesto(
    @CurrentMcUuid() uuid: string,
    @Query() query: PuestoQueryDto,
  ): Promise<WigglypopPuestoEntity> {
    return this.wigglypop.getPuesto(uuid, query);
  }

  // ownership-ok: public by design - one listing on the public board.
  @Public()
  @Get('listings/:id')
  @ApiOperation({ summary: 'Get one listing (and count the view)' })
  @ApiParam({ name: 'id', type: Number })
  @ApiResponse({ status: HttpStatus.OK, type: WigglypopListingEntity })
  async getListing(
    @Param('id', ParseIntPipe) id: number,
  ): Promise<WigglypopListingEntity> {
    return this.wigglypop.getListing(id);
  }

  // @Public() is REQUIRED, and is not a loosening: GameOrUserAuthGuard below
  // authenticates the Minecraft mod's OPAQUE server token, which is not a JWT.
  // The global JwtAuthGuard runs before route guards and would reject the mod
  // with 401 before this guard ever ran.
  @Public()
  @Post('listings')
  @UseGuards(GameOrUserAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'List something for sale',
    description:
      "Every Pokémon is verified against the seller's LIVE PC before the listing exists: the " +
      'mon must still be at the given (box, index) AND still hash to the given pokemonKey.',
  })
  @ApiBody({ type: CreateListingDto })
  @ApiResponse({ status: HttpStatus.CREATED, type: WigglypopListingEntity })
  async createListing(
    @Body() dto: CreateListingDto,
    @Req() req: Request,
  ): Promise<WigglypopListingEntity> {
    return this.wigglypop.createListing(dto, resolveActor(req));
  }

  // @Public() is REQUIRED, and is not a loosening: GameOrUserAuthGuard below
  // authenticates the Minecraft mod's OPAQUE server token, which is not a JWT.
  // The global JwtAuthGuard runs before route guards and would reject the mod
  // with 401 before this guard ever ran.
  @Public()
  @Patch('listings/:id')
  @UseGuards(GameOrUserAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Edit a listing (price, note, pause or resume)',
    description:
      'status only moves activo <-> pausado. reservado, vendido and cancelado listings are ' +
      'refused with WP_STATUS_TRANSITION (409), and so is pausing or repricing an auction ' +
      'that already has bids.',
  })
  @ApiParam({ name: 'id', type: Number })
  @ApiBody({ type: UpdateListingDto })
  @ApiResponse({ status: HttpStatus.OK, type: WigglypopListingEntity })
  async updateListing(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateListingDto,
    @Req() req: Request,
  ): Promise<WigglypopListingEntity> {
    return this.wigglypop.updateListing(id, dto, resolveActor(req));
  }

  // @Public() is REQUIRED, and is not a loosening: GameOrUserAuthGuard below
  // authenticates the Minecraft mod's OPAQUE server token, which is not a JWT.
  // The global JwtAuthGuard runs before route guards and would reject the mod
  // with 401 before this guard ever ran.
  @Public()
  @Delete('listings/:id')
  @UseGuards(GameOrUserAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Cancel a listing (delete it)',
    description:
      'Only activo or pausado listings. reservado and vendido ones are refused with ' +
      'WP_STATUS_TRANSITION (409). Frees the Pokémon lock.',
  })
  @ApiParam({ name: 'id', type: Number })
  @ApiBody({ type: DeleteListingDto })
  @ApiResponse({ status: HttpStatus.OK, type: WigglypopSuccessEntity })
  async deleteListing(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: DeleteListingDto,
    @Req() req: Request,
  ): Promise<WigglypopSuccessEntity> {
    return this.wigglypop.deleteListing(id, dto.actorUuid, resolveActor(req));
  }

  // ownership-ok: public by design - the bid history on a public listing.
  @Public()
  @Get('listings/:id/bids')
  @ApiOperation({ summary: 'Bid history for an auction, highest first' })
  @ApiParam({ name: 'id', type: Number })
  @ApiResponse({ status: HttpStatus.OK, type: [WigglypopBidEntity] })
  async listBids(
    @Param('id', ParseIntPipe) id: number,
  ): Promise<WigglypopBidEntity[]> {
    return this.wigglypop.listBids(id);
  }

  // ==================== MARKET DATA ====================

  // ownership-ok: public by design - the item reference catalog.
  @Public()
  @Get('item-catalog')
  @ApiOperation({
    summary: 'The item catalogue that backs the sell flow’s item picker',
    description:
      'The game server exposes no bag API, so a seller DECLARES what they are selling by ' +
      'picking from this list rather than from a real inventory. Item ownership is therefore ' +
      'unverified by design — which is why an item sale still settles through escrow.',
  })
  @ApiResponse({ status: HttpStatus.OK, type: [WigglypopItemCatalogEntity] })
  async listItemCatalog(): Promise<WigglypopItemCatalogEntity[]> {
    return this.wigglypop.listItemCatalog();
  }

  // ownership-ok: public by design - aggregate market prices per species.
  @Public()
  @Get('price-history/:dex')
  @ApiOperation({
    summary: 'What players have actually paid for a species, oldest first',
    description:
      'DERIVED from completed order lines — there is no price-history table. Returns [] when ' +
      'there are fewer than 2 real sales: a fabricated curve would be worse than none.',
  })
  @ApiParam({ name: 'dex', type: Number })
  @ApiResponse({ status: HttpStatus.OK, type: [Number] })
  async priceHistory(
    @Param('dex', ParseIntPipe) dex: number,
  ): Promise<number[]> {
    return this.wigglypop.priceHistory(dex);
  }

  // @Public() is REQUIRED, and is not a loosening: GameOrUserAuthGuard below
  // authenticates the Minecraft mod's OPAQUE server token, which is not a JWT.
  // The global JwtAuthGuard runs before route guards and would reject the mod
  // with 401 before this guard ever ran.
  // ownership-ok: pure valuation of the Pokémon or items in the body; it reads
  // and writes no player's data, so there is no owner to compare.
  @Public()
  @Post('valuate')
  @UseGuards(GameOrUserAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Value a Pokémon or a stack of items',
    description:
      'Pure and deterministic — the same Pokémon always values the same. Never charges anyone.',
  })
  @ApiBody({ type: ValuateDto })
  @ApiResponse({ status: HttpStatus.OK, type: WigglypopValuationEntity })
  async valuate(@Body() dto: ValuateDto): Promise<WigglypopValuationEntity> {
    return this.wigglypop.valuate(dto);
  }

  // ownership-ok: public by design - a seller's PUBLIC reputation page - rating, sales count, reviews.
  @Public()
  @Get('sellers/:uuid')
  @ApiOperation({
    summary: 'A seller’s public reputation',
    description:
      'rating/sales/reviews are DERIVED from real orders and reviews. A seller with no sales ' +
      'gets sales: 0 and rating: null — never an invented score.',
  })
  @ApiParam({ name: 'uuid', type: String })
  @ApiResponse({ status: HttpStatus.OK, type: WigglypopSellerEntity })
  async getSeller(@Param('uuid') uuid: string): Promise<WigglypopSellerEntity> {
    return this.wigglypop.getSeller(uuid);
  }

  // ==================== WATCHLIST ====================

  // ownership-ok: the path uuid is discarded; the service is called with
  // @CurrentMcUuid(), so a player only ever reads their own - a watchlist is the player's own buying intent.
  @RequireSession()
  @Get('watchlist/:uuid')
  @ApiOperation({ summary: 'The listings a player is watching' })
  @ApiParam({ name: 'uuid', type: String })
  @ApiResponse({ status: HttpStatus.OK, type: WigglypopWatchlistEntity })
  async getWatchlist(
    @Param('uuid') _pathUuid: string,
    @CurrentMcUuid() uuid: string,
  ): Promise<WigglypopWatchlistEntity> {
    return this.wigglypop.getWatchlist(uuid);
  }

  // @Public() is REQUIRED, and is not a loosening: GameOrUserAuthGuard below
  // authenticates the Minecraft mod's OPAQUE server token, which is not a JWT.
  // The global JwtAuthGuard runs before route guards and would reject the mod
  // with 401 before this guard ever ran.
  @Public()
  @Put('watchlist')
  @UseGuards(GameOrUserAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Watch or unwatch a listing' })
  @ApiBody({ type: WatchlistDto })
  @ApiResponse({ status: HttpStatus.OK, type: WigglypopWatchResultEntity })
  async setWatching(
    @Body() dto: WatchlistDto,
    @Req() req: Request,
  ): Promise<WigglypopWatchResultEntity> {
    return this.wigglypop.setWatching(dto, resolveActor(req));
  }

  // ==================== SAVED SEARCHES («Lo busco») ====================

  // ownership-ok: there is no uuid parameter at all; the service is called with
  // @CurrentMcUuid(), so a player only ever reads their own saved searches.
  @RequireSession()
  @Get('saved-searches')
  @ApiOperation({
    summary: 'My saved searches («Lo busco»)',
    description:
      'Returns {items, total}, oldest first. Each item: {id, name, criteria, alerts, createdAt, ' +
      'lastNotifiedAt}. Alerts only fire while the server switch WIGGLYPOP_SAVED_SEARCH_ALERTS is on.',
  })
  @ApiResponse({ status: HttpStatus.OK, type: WigglypopSavedSearchListEntity })
  async listSavedSearches(
    @CurrentMcUuid() uuid: string,
  ): Promise<WigglypopSavedSearchListEntity> {
    return this.wigglypop.listSavedSearches(uuid);
  }

  // @Public() is REQUIRED, and is not a loosening: GameOrUserAuthGuard below
  // authenticates the Minecraft mod's OPAQUE server token, which is not a JWT.
  // The global JwtAuthGuard runs before route guards and would reject the mod
  // with 401 before this guard ever ran.
  @Public()
  @Post('saved-searches')
  @UseGuards(GameOrUserAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Save a search',
    description:
      'name 1-40 characters; criteria uses the list-query filter fields (search, kind, formats, ' +
      'rarities, types, shinyOnly, legendaryOnly, perfectOnly, priceMin, priceMax). At most 10 per ' +
      'player: the 11th is refused with WP_SAVED_LIMIT (409).',
  })
  @ApiBody({ type: CreateSavedSearchDto })
  @ApiResponse({ status: HttpStatus.CREATED, type: WigglypopSavedSearchEntity })
  async createSavedSearch(
    @Body() dto: CreateSavedSearchDto,
    @Req() req: Request,
  ): Promise<WigglypopSavedSearchEntity> {
    return this.wigglypop.createSavedSearch(dto, resolveActor(req));
  }

  // @Public() is REQUIRED, and is not a loosening: GameOrUserAuthGuard below
  // authenticates the Minecraft mod's OPAQUE server token, which is not a JWT.
  // The global JwtAuthGuard runs before route guards and would reject the mod
  // with 401 before this guard ever ran.
  @Public()
  @Patch('saved-searches/:id')
  @UseGuards(GameOrUserAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Rename a saved search or switch its alerts',
    description: "Another player's id is a 404, never a 403.",
  })
  @ApiParam({ name: 'id', type: Number })
  @ApiBody({ type: UpdateSavedSearchDto })
  @ApiResponse({ status: HttpStatus.OK, type: WigglypopSavedSearchEntity })
  async updateSavedSearch(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateSavedSearchDto,
    @Req() req: Request,
  ): Promise<WigglypopSavedSearchEntity> {
    const row = await this.wigglypop.updateSavedSearch(
      id,
      dto,
      resolveActor(req),
    );
    if (!row) throw new NotFoundException(`Saved search ${id} not found`);
    return row;
  }

  // @Public() is REQUIRED, and is not a loosening: GameOrUserAuthGuard below
  // authenticates the Minecraft mod's OPAQUE server token, which is not a JWT.
  // The global JwtAuthGuard runs before route guards and would reject the mod
  // with 401 before this guard ever ran.
  @Public()
  @Delete('saved-searches/:id')
  @UseGuards(GameOrUserAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Delete a saved search',
    description: "Another player's id is a 404, never a 403.",
  })
  @ApiParam({ name: 'id', type: Number })
  @ApiBody({ type: DeleteSavedSearchDto })
  @ApiResponse({ status: HttpStatus.OK, type: WigglypopSuccessEntity })
  async deleteSavedSearch(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: DeleteSavedSearchDto,
    @Req() req: Request,
  ): Promise<WigglypopSuccessEntity> {
    const removed = await this.wigglypop.deleteSavedSearch(
      id,
      dto,
      resolveActor(req),
    );
    if (!removed) throw new NotFoundException(`Saved search ${id} not found`);
    return { success: true };
  }

  // ==================== ORDERS ====================

  // @Public() is REQUIRED, and is not a loosening: GameOrUserAuthGuard below
  // authenticates the Minecraft mod's OPAQUE server token, which is not a JWT.
  // The global JwtAuthGuard runs before route guards and would reject the mod
  // with 401 before this guard ever ran.
  @Public()
  @Post('orders')
  @UseGuards(GameOrUserAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'THE BUY',
    description:
      'Moves REAL StarBank money: buyer → the market escrow account. What happens next depends ' +
      'on WIGGLYPOP_ATOMIC_CUSTODY. Today (flag off) the order parks at `escrow`, the players ' +
      'hand the Pokémon over in-game, and the seller is only paid when the buyer confirms. ' +
      'With the flag on, the goods are taken from the sellers before the buyer is charged and ' +
      'the order parks at `transferido`, with delivery driven asynchronously by the custody saga.',
  })
  @ApiBody({ type: CreateOrderDto })
  @ApiResponse({ status: HttpStatus.CREATED, type: WigglypopOrderEntity })
  async createOrder(
    @Body() dto: CreateOrderDto,
    @Req() req: Request,
  ): Promise<WigglypopOrderEntity> {
    // Read Idempotency-Key header to enable retry safety: if the same key is
    // submitted twice, the second request receives the original order without
    // creating a duplicate.
    const idempotencyKey = (
      req.headers['idempotency-key'] as string | undefined
    )?.trim();

    return this.wigglypop.createOrder(dto, resolveActor(req), idempotencyKey);
  }

  // ownership-ok: the path uuid is discarded; the service is called with
  // @CurrentMcUuid(), so a player only ever reads their own - an order book carries prices and counterparties.
  @RequireSession()
  @Get('orders/user/:uuid')
  @ApiOperation({
    summary:
      'A player’s orders — both the ones they bought and the ones they sold',
  })
  @ApiParam({ name: 'uuid', type: String })
  @ApiResponse({ status: HttpStatus.OK, type: [WigglypopOrderEntity] })
  async getUserOrders(
    @Param('uuid') _pathUuid: string,
    @CurrentMcUuid() uuid: string,
  ): Promise<WigglypopOrderEntity[]> {
    return this.wigglypop.getUserOrders(uuid);
  }

  // ownership-ok: the service checks the caller is the buyer, a seller on the order or a
  // WINGULL2_ADMIN, and answers 404 (not 403) to anyone else so ids cannot be enumerated.
  @RequireSession()
  @Get('orders/:id')
  @ApiOperation({
    summary: 'One order, for a party to it or a WINGULL2_ADMIN',
    description:
      'Backs the deal detail and a notification deep link. The buyer, any seller on one of ' +
      'its lines and a WINGULL2_ADMIN may read it; for anyone else it does not exist (404).',
  })
  @ApiParam({ name: 'id', type: Number })
  @ApiResponse({ status: HttpStatus.OK, type: WigglypopOrderEntity })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'No such order, or the caller is not a party to it.',
  })
  async getOrder(
    @Param('id', ParseIntPipe) id: number,
    @CurrentMcUuid() uuid: string,
    @CurrentUser() principal: AuthPrincipal,
  ): Promise<WigglypopOrderEntity> {
    return this.wigglypop.getOrderForViewer(id, uuid, principal.roles);
  }

  // @Public() is REQUIRED, and is not a loosening: GameOrUserAuthGuard below
  // authenticates the Minecraft mod's OPAQUE server token, which is not a JWT.
  // The global JwtAuthGuard runs before route guards and would reject the mod
  // with 401 before this guard ever ran.
  @Public()
  @Post('orders/:id/transferred')
  @UseGuards(GameOrUserAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'The seller marks the in-game hand-off done',
    description: 'A claim, not a settlement. No money moves here.',
  })
  @ApiParam({ name: 'id', type: Number })
  @ApiBody({ type: OrderActorDto })
  @ApiResponse({ status: HttpStatus.OK, type: WigglypopOrderEntity })
  async markTransferred(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: OrderActorDto,
    @Req() req: Request,
  ): Promise<WigglypopOrderEntity> {
    return this.wigglypop.markTransferred(id, dto.actorUuid, resolveActor(req));
  }

  // @Public() is REQUIRED, and is not a loosening: GameOrUserAuthGuard below
  // authenticates the Minecraft mod's OPAQUE server token, which is not a JWT.
  // The global JwtAuthGuard runs before route guards and would reject the mod
  // with 401 before this guard ever ran.
  @Public()
  @Post('orders/:id/confirm')
  @UseGuards(GameOrUserAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'The buyer confirms receipt — this is what pays the seller',
    description: 'Releases the escrow: escrow → seller, per line. Idempotent.',
  })
  @ApiParam({ name: 'id', type: Number })
  @ApiBody({ type: OrderActorDto })
  @ApiResponse({ status: HttpStatus.OK, type: WigglypopOrderEntity })
  async confirmOrder(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: OrderActorDto,
    @Req() req: Request,
  ): Promise<WigglypopOrderEntity> {
    return this.wigglypop.confirmOrder(id, dto.actorUuid, resolveActor(req));
  }

  // @Public() is REQUIRED, and is not a loosening: GameOrUserAuthGuard below
  // authenticates the Minecraft mod's OPAQUE server token, which is not a JWT.
  // The global JwtAuthGuard runs before route guards and would reject the mod
  // with 401 before this guard ever ran.
  @Public()
  @Post('orders/:id/cancel')
  @UseGuards(GameOrUserAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Cancel and refund the escrow back to the buyer' })
  @ApiParam({ name: 'id', type: Number })
  @ApiBody({ type: OrderActorDto })
  @ApiResponse({ status: HttpStatus.OK, type: WigglypopOrderEntity })
  async cancelOrder(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: OrderActorDto,
    @Req() req: Request,
  ): Promise<WigglypopOrderEntity> {
    return this.wigglypop.cancelOrder(id, dto.actorUuid, resolveActor(req));
  }

  // @Public() is REQUIRED, and is not a loosening: GameOrUserAuthGuard below
  // authenticates the Minecraft mod's OPAQUE server token, which is not a JWT.
  // The global JwtAuthGuard runs before route guards and would reject the mod
  // with 401 before this guard ever ran.
  @Public()
  @Post('orders/:id/incident')
  @UseGuards(GameOrUserAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Open the order’s one incident (buyer or seller)',
    description:
      'Only from `transferido`, once per order, by the buyer or a seller on it. Moves the ' +
      'order to `revision`; the money stays in escrow until a WINGULL2_ADMIN resolves it. ' +
      'Refused with WP_ORDER_STATE_LOCKED in any other state.',
  })
  @ApiParam({ name: 'id', type: Number })
  @ApiBody({ type: OpenIncidentDto })
  @ApiResponse({ status: HttpStatus.CREATED, type: WigglypopOrderEntity })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    description:
      'WP_ORDER_STATE_LOCKED: not transferido, or already has an incident.',
  })
  async openIncident(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: OpenIncidentDto,
    @Req() req: Request,
  ): Promise<WigglypopOrderEntity> {
    return this.wigglypop.openIncident(id, dto, resolveActor(req));
  }

  // WINGULL2_ADMIN only, same guard stack as arcade's lootbox/give. The admin is read from the
  // session (@CurrentMcUuid), never from the body.
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(USER_ROLES.WINGULL2_ADMIN)
  @RequireSession()
  @Post('orders/:id/resolve')
  @ApiOperation({
    summary: 'Resolve an order’s incident (WINGULL2_ADMIN)',
    description:
      '`liberar` pays the seller(s) and completes the order; `devolver` refunds the buyer ' +
      'and cancels the order and its listings. Refused with WP_ORDER_STATE_LOCKED unless the ' +
      'order is in `revision` AND has an incident (an atomic-custody revision has none).',
  })
  @ApiParam({ name: 'id', type: Number })
  @ApiBody({ type: ResolveIncidentDto })
  @ApiResponse({ status: HttpStatus.CREATED, type: WigglypopOrderEntity })
  @ApiResponse({
    status: HttpStatus.FORBIDDEN,
    description: 'Not a WINGULL2_ADMIN.',
  })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    description: 'WP_ORDER_STATE_LOCKED: no open incident to resolve.',
  })
  async resolveIncident(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ResolveIncidentDto,
    @CurrentMcUuid() adminUuid: string,
  ): Promise<WigglypopOrderEntity> {
    return this.wigglypop.resolveIncident(id, adminUuid, dto);
  }

  // ==================== BIDS ====================

  // @Public() is REQUIRED, and is not a loosening: GameOrUserAuthGuard below
  // authenticates the Minecraft mod's OPAQUE server token, which is not a JWT.
  // The global JwtAuthGuard runs before route guards and would reject the mod
  // with 401 before this guard ever ran.
  @Public()
  @Post('bids')
  @UseGuards(GameOrUserAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Bid on an auction',
    description:
      'No money is held, but a bid above the bidder main balance is refused (WP_INSUFFICIENT_FUNDS). ' +
      'One conditional UPDATE decides races: WP_BID_TOO_LOW (409, with the new minimum in userMessage), ' +
      'WP_AUCTION_ENDED (409) or WP_OWN_LISTING (403). The auction closer turns the winning bid into a real escrowed order.',
  })
  @ApiBody({ type: CreateBidDto })
  @ApiResponse({ status: HttpStatus.CREATED, type: WigglypopBidEntity })
  async createBid(
    @Body() dto: CreateBidDto,
    @Req() req: Request,
  ): Promise<WigglypopBidEntity> {
    return this.wigglypop.createBid(dto, resolveActor(req));
  }

  // ownership-ok: the path uuid is discarded; the service is called with
  // @CurrentMcUuid(), so a player only ever reads their own bids - another bidder's ceiling must not be readable.
  @RequireSession()
  @Get('bids/user/:uuid')
  @ApiOperation({
    summary: "The player's bids: one row per auction, with where it stands",
  })
  @ApiParam({ name: 'uuid', type: String })
  @ApiResponse({ status: HttpStatus.OK, type: [WigglypopMyBidEntity] })
  async getUserBids(
    @Param('uuid') _pathUuid: string,
    @CurrentMcUuid() uuid: string,
  ): Promise<WigglypopMyBidEntity[]> {
    return this.wigglypop.getUserBids(uuid);
  }

  // ==================== OFFERS ====================

  // @Public() is REQUIRED, and is not a loosening: GameOrUserAuthGuard below
  // authenticates the Minecraft mod's OPAQUE server token, which is not a JWT.
  // The global JwtAuthGuard runs before route guards and would reject the mod
  // with 401 before this guard ever ran.
  @Public()
  @Post('offers')
  @UseGuards(GameOrUserAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Make an offer on a listing' })
  @ApiBody({ type: CreateOfferDto })
  @ApiResponse({ status: HttpStatus.CREATED, type: WigglypopOfferEntity })
  async createOffer(
    @Body() dto: CreateOfferDto,
    @Req() req: Request,
  ): Promise<WigglypopOfferEntity> {
    return this.wigglypop.createOffer(dto, resolveActor(req));
  }

  // ownership-ok: the path uuid is discarded; the service is called with
  // @CurrentMcUuid(), so a player only ever reads their own - pending bids must not be readable by a rival bidder.
  @RequireSession()
  @Get('offers/seller/:uuid')
  @ApiOperation({ summary: 'Offers waiting on a seller' })
  @ApiParam({ name: 'uuid', type: String })
  @ApiResponse({ status: HttpStatus.OK, type: [WigglypopOfferEntity] })
  async getSellerOffers(
    @Param('uuid') _pathUuid: string,
    @CurrentMcUuid() uuid: string,
  ): Promise<WigglypopOfferEntity[]> {
    return this.wigglypop.getSellerOffers(uuid);
  }

  // ownership-ok: the path uuid is discarded; the service is called with
  // @CurrentMcUuid(), so a player only ever reads offers they made or received.
  @RequireSession()
  @Get('offers/user/:uuid')
  @ApiOperation({
    summary:
      'Offers on both sides: made by the player and received on their listings',
    description:
      'Status is effective: an offer past expiresAt is written and returned as caducada.',
  })
  @ApiParam({ name: 'uuid', type: String })
  @ApiResponse({ status: HttpStatus.OK, type: [WigglypopOfferEntity] })
  async getUserOffers(
    @Param('uuid') _pathUuid: string,
    @CurrentMcUuid() uuid: string,
  ): Promise<WigglypopOfferEntity[]> {
    return this.wigglypop.getUserOffers(uuid);
  }

  // @Public() is REQUIRED, and is not a loosening: GameOrUserAuthGuard below
  // authenticates the Minecraft mod's OPAQUE server token, which is not a JWT.
  // The global JwtAuthGuard runs before route guards and would reject the mod
  // with 401 before this guard ever ran.
  @Public()
  @Post('offers/:id/accept')
  @UseGuards(GameOrUserAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Accept an offer — creates an order at the offered price',
    description:
      'Runs through the ordinary purchase path, so an accepted offer settles through exactly ' +
      'the same escrow and custody code as any other buy.',
  })
  @ApiParam({ name: 'id', type: Number })
  @ApiBody({ type: RespondOfferDto })
  @ApiResponse({ status: HttpStatus.CREATED, type: WigglypopOrderEntity })
  async acceptOffer(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: RespondOfferDto,
    @Req() req: Request,
  ): Promise<WigglypopOrderEntity> {
    return this.wigglypop.acceptOffer(id, dto.actorUuid, resolveActor(req));
  }

  // @Public() is REQUIRED, and is not a loosening: GameOrUserAuthGuard below
  // authenticates the Minecraft mod's OPAQUE server token, which is not a JWT.
  // The global JwtAuthGuard runs before route guards and would reject the mod
  // with 401 before this guard ever ran.
  @Public()
  @Post('offers/:id/reject')
  @UseGuards(GameOrUserAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Reject an offer' })
  @ApiParam({ name: 'id', type: Number })
  @ApiBody({ type: RespondOfferDto })
  @ApiResponse({ status: HttpStatus.OK, type: WigglypopOfferEntity })
  async rejectOffer(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: RespondOfferDto,
    @Req() req: Request,
  ): Promise<WigglypopOfferEntity> {
    return this.wigglypop.rejectOffer(id, dto.actorUuid, resolveActor(req));
  }

  // @Public() is REQUIRED, and is not a loosening: GameOrUserAuthGuard below
  // authenticates the Minecraft mod's OPAQUE server token, which is not a JWT.
  // The global JwtAuthGuard runs before route guards and would reject the mod
  // with 401 before this guard ever ran.
  @Public()
  @Post('offers/:id/counter')
  @UseGuards(GameOrUserAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Seller counters a pending offer with a different price',
    description:
      'Seller only; status becomes contraoferta with a new answer window.',
  })
  @ApiParam({ name: 'id', type: Number })
  @ApiBody({ type: CounterOfferDto })
  @ApiResponse({ status: HttpStatus.CREATED, type: WigglypopOfferEntity })
  async counterOffer(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CounterOfferDto,
    @Req() req: Request,
  ): Promise<WigglypopOfferEntity> {
    return this.wigglypop.counterOffer(id, dto, resolveActor(req));
  }

  // @Public() is REQUIRED, and is not a loosening: GameOrUserAuthGuard below
  // authenticates the Minecraft mod's OPAQUE server token, which is not a JWT.
  // The global JwtAuthGuard runs before route guards and would reject the mod
  // with 401 before this guard ever ran.
  @Public()
  @Post('offers/:id/withdraw')
  @UseGuards(GameOrUserAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'The author withdraws their offer or counter',
    description: 'Buyer only; status becomes retirada.',
  })
  @ApiParam({ name: 'id', type: Number })
  @ApiBody({ type: RespondOfferDto })
  @ApiResponse({ status: HttpStatus.CREATED, type: WigglypopOfferEntity })
  async withdrawOffer(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: RespondOfferDto,
    @Req() req: Request,
  ): Promise<WigglypopOfferEntity> {
    return this.wigglypop.withdrawOffer(id, dto.actorUuid, resolveActor(req));
  }

  // @Public() is REQUIRED, and is not a loosening: GameOrUserAuthGuard below
  // authenticates the Minecraft mod's OPAQUE server token, which is not a JWT.
  // The global JwtAuthGuard runs before route guards and would reject the mod
  // with 401 before this guard ever ran.
  @Public()
  @Post('offers/:id/accept-counter')
  @UseGuards(GameOrUserAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({
    summary:
      "Buyer accepts the seller's counter — creates an order at the counter price",
    description:
      'Buyer only. After expiry it is WP_OFFER_EXPIRED. Settles through the ordinary purchase path.',
  })
  @ApiParam({ name: 'id', type: Number })
  @ApiBody({ type: RespondOfferDto })
  @ApiResponse({ status: HttpStatus.CREATED, type: WigglypopOrderEntity })
  async acceptCounter(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: RespondOfferDto,
    @Req() req: Request,
  ): Promise<WigglypopOrderEntity> {
    return this.wigglypop.acceptCounter(id, dto.actorUuid, resolveActor(req));
  }

  // ==================== TRADES ====================

  // @Public() is REQUIRED, and is not a loosening: GameOrUserAuthGuard below
  // authenticates the Minecraft mod's OPAQUE server token, which is not a JWT.
  // The global JwtAuthGuard runs before route guards and would reject the mod
  // with 401 before this guard ever ran.
  @Public()
  @Post('trades')
  @UseGuards(GameOrUserAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Propose a trade',
    description:
      "The offered Pokémon is verified against the proposer's live PC, exactly like a listed one.",
  })
  @ApiBody({ type: CreateTradeDto })
  @ApiResponse({ status: HttpStatus.CREATED, type: WigglypopTradeOfferEntity })
  async createTrade(
    @Body() dto: CreateTradeDto,
    @Req() req: Request,
  ): Promise<WigglypopTradeOfferEntity> {
    return this.wigglypop.createTrade(dto, resolveActor(req));
  }

  // ownership-ok: the path uuid is discarded; the service is called with
  // @CurrentMcUuid(), so a player only ever reads their own - a trade proposal names the proposer and the offered Pokemon.
  @RequireSession()
  @Get('trades/seller/:uuid')
  @ApiOperation({ summary: 'Trade proposals waiting on a seller' })
  @ApiParam({ name: 'uuid', type: String })
  @ApiResponse({ status: HttpStatus.OK, type: [WigglypopTradeOfferEntity] })
  async getSellerTrades(
    @Param('uuid') _pathUuid: string,
    @CurrentMcUuid() uuid: string,
  ): Promise<WigglypopTradeOfferEntity[]> {
    return this.wigglypop.getSellerTrades(uuid);
  }

  // @Public() is REQUIRED, and is not a loosening: GameOrUserAuthGuard below
  // authenticates the Minecraft mod's OPAQUE server token, which is not a JWT.
  // The global JwtAuthGuard runs before route guards and would reject the mod
  // with 401 before this guard ever ran.
  @Public()
  @Post('trades/:id/accept')
  @UseGuards(GameOrUserAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Accept a trade proposal',
    description:
      'Agrees the swap: the listing becomes `reservado`, the proposer’s Pokémon is locked too and ' +
      'the other pending proposals are rejected. The players then hand over in-game and each ' +
      'confirms (trades/:id/delivered, trades/:id/confirm).',
  })
  @ApiParam({ name: 'id', type: Number })
  @ApiBody({ type: RespondTradeDto })
  @ApiResponse({ status: HttpStatus.OK, type: WigglypopTradeOfferEntity })
  async acceptTrade(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: RespondTradeDto,
    @Req() req: Request,
  ): Promise<WigglypopTradeOfferEntity> {
    return this.wigglypop.acceptTrade(id, dto.actorUuid, resolveActor(req));
  }

  // @Public() is REQUIRED, and is not a loosening: GameOrUserAuthGuard below
  // authenticates the Minecraft mod's OPAQUE server token, which is not a JWT.
  // The global JwtAuthGuard runs before route guards and would reject the mod
  // with 401 before this guard ever ran.
  @Public()
  @Post('trades/:id/reject')
  @UseGuards(GameOrUserAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Reject a trade proposal' })
  @ApiParam({ name: 'id', type: Number })
  @ApiBody({ type: RespondTradeDto })
  @ApiResponse({ status: HttpStatus.OK, type: WigglypopTradeOfferEntity })
  async rejectTrade(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: RespondTradeDto,
    @Req() req: Request,
  ): Promise<WigglypopTradeOfferEntity> {
    return this.wigglypop.rejectTrade(id, dto.actorUuid, resolveActor(req));
  }

  // ownership-ok: the path uuid is discarded; the service is called with
  // @CurrentMcUuid(), so a player only ever reads their own trades, as proposer or as owner.
  @RequireSession()
  @Get('trades/user/:uuid')
  @ApiOperation({
    summary: 'The player’s trades, both as proposer and as listing owner',
  })
  @ApiParam({ name: 'uuid', type: String })
  @ApiResponse({ status: HttpStatus.OK, type: [WigglypopTradeOfferEntity] })
  async getUserTrades(
    @Param('uuid') _pathUuid: string,
    @CurrentMcUuid() uuid: string,
  ): Promise<WigglypopTradeOfferEntity[]> {
    return this.wigglypop.getUserTrades(uuid);
  }

  // ownership-ok: the service checks the caller is the proposer, the listing owner or a
  // WINGULL2_ADMIN, and answers 404 (not 403) to anyone else so ids cannot be enumerated.
  @RequireSession()
  @Get('trades/:id')
  @ApiOperation({
    summary: 'One trade, for a party to it or a WINGULL2_ADMIN',
    description:
      'Backs the deal detail and a notification deep link (an admin reaches an incident this way).',
  })
  @ApiParam({ name: 'id', type: Number })
  @ApiResponse({ status: HttpStatus.OK, type: WigglypopTradeOfferEntity })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'No such trade, or the caller is not a party to it.',
  })
  async getTrade(
    @Param('id', ParseIntPipe) id: number,
    @CurrentMcUuid() uuid: string,
    @CurrentUser() principal: AuthPrincipal,
  ): Promise<WigglypopTradeOfferEntity> {
    return this.wigglypop.getTradeForViewer(id, uuid, principal.roles);
  }

  // @Public() is REQUIRED, and is not a loosening: GameOrUserAuthGuard below
  // authenticates the Minecraft mod's OPAQUE server token, which is not a JWT.
  // The global JwtAuthGuard runs before route guards and would reject the mod
  // with 401 before this guard ever ran.
  @Public()
  @Post('trades/:id/cancel')
  @UseGuards(GameOrUserAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Cancel a trade before anyone handed anything over',
    description:
      'The proposer (pending or accepted) or the listing owner (accepted). Puts the listing back ' +
      'on the shelf and drops the proposer’s lock. WP_TRADE_STATE_LOCKED once a hand-over is marked.',
  })
  @ApiParam({ name: 'id', type: Number })
  @ApiBody({ type: OrderActorDto })
  @ApiResponse({ status: HttpStatus.CREATED, type: WigglypopTradeOfferEntity })
  async cancelTrade(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: OrderActorDto,
    @Req() req: Request,
  ): Promise<WigglypopTradeOfferEntity> {
    return this.wigglypop.cancelTrade(id, dto.actorUuid, resolveActor(req));
  }

  // @Public() is REQUIRED, and is not a loosening: GameOrUserAuthGuard below
  // authenticates the Minecraft mod's OPAQUE server token, which is not a JWT.
  // The global JwtAuthGuard runs before route guards and would reject the mod
  // with 401 before this guard ever ran.
  @Public()
  @Post('trades/:id/delivered')
  @UseGuards(GameOrUserAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'This side says they handed their Pokémon over in-game',
    description:
      'A claim, not a settlement. Either side of an accepted trade, once each.',
  })
  @ApiParam({ name: 'id', type: Number })
  @ApiBody({ type: OrderActorDto })
  @ApiResponse({ status: HttpStatus.CREATED, type: WigglypopTradeOfferEntity })
  async markTradeDelivered(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: OrderActorDto,
    @Req() req: Request,
  ): Promise<WigglypopTradeOfferEntity> {
    return this.wigglypop.markTradeDelivered(
      id,
      dto.actorUuid,
      resolveActor(req),
    );
  }

  // @Public() is REQUIRED, and is not a loosening: GameOrUserAuthGuard below
  // authenticates the Minecraft mod's OPAQUE server token, which is not a JWT.
  // The global JwtAuthGuard runs before route guards and would reject the mod
  // with 401 before this guard ever ran.
  @Public()
  @Post('trades/:id/confirm')
  @UseGuards(GameOrUserAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'This side confirms they received the other Pokémon',
    description:
      'Needs the other side to have marked delivered. When both sides have confirmed the trade ' +
      'is completada and the listing sold.',
  })
  @ApiParam({ name: 'id', type: Number })
  @ApiBody({ type: OrderActorDto })
  @ApiResponse({ status: HttpStatus.CREATED, type: WigglypopTradeOfferEntity })
  async confirmTradeReceived(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: OrderActorDto,
    @Req() req: Request,
  ): Promise<WigglypopTradeOfferEntity> {
    return this.wigglypop.confirmTradeReceived(
      id,
      dto.actorUuid,
      resolveActor(req),
    );
  }

  // @Public() is REQUIRED, and is not a loosening: GameOrUserAuthGuard below
  // authenticates the Minecraft mod's OPAQUE server token, which is not a JWT.
  // The global JwtAuthGuard runs before route guards and would reject the mod
  // with 401 before this guard ever ran.
  @Public()
  @Post('trades/:id/incident')
  @UseGuards(GameOrUserAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Open the trade’s one incident (either side)',
    description:
      'Only from an accepted trade after a hand-over was marked, once. Moves it to `revision` ' +
      'until a WINGULL2_ADMIN resolves it. WP_TRADE_STATE_LOCKED in any other state.',
  })
  @ApiParam({ name: 'id', type: Number })
  @ApiBody({ type: OpenIncidentDto })
  @ApiResponse({ status: HttpStatus.CREATED, type: WigglypopTradeOfferEntity })
  async openTradeIncident(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: OpenIncidentDto,
    @Req() req: Request,
  ): Promise<WigglypopTradeOfferEntity> {
    return this.wigglypop.openTradeIncident(id, dto, resolveActor(req));
  }

  // WINGULL2_ADMIN only, same guard stack as orders/:id/resolve. The admin is read from the
  // session (@CurrentMcUuid), never from the body.
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(USER_ROLES.WINGULL2_ADMIN)
  @RequireSession()
  @Post('trades/:id/resolve')
  @ApiOperation({
    summary: 'Resolve a trade’s incident (WINGULL2_ADMIN)',
    description:
      'A status outcome only: nothing is held by the server, so no Pokémon or money moves. ' +
      '`liberar` completes the trade and sells the listing; `devolver` cancels the trade and ' +
      'the listing and releases both custody locks.',
  })
  @ApiParam({ name: 'id', type: Number })
  @ApiBody({ type: ResolveIncidentDto })
  @ApiResponse({ status: HttpStatus.CREATED, type: WigglypopTradeOfferEntity })
  @ApiResponse({
    status: HttpStatus.FORBIDDEN,
    description: 'Not a WINGULL2_ADMIN.',
  })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    description: 'WP_TRADE_STATE_LOCKED: no open incident to resolve.',
  })
  async resolveTradeIncident(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ResolveIncidentDto,
    @CurrentMcUuid() adminUuid: string,
  ): Promise<WigglypopTradeOfferEntity> {
    return this.wigglypop.resolveTradeIncident(id, adminUuid, dto);
  }

  // ==================== REVIEWS ====================

  // @Public() is REQUIRED, and is not a loosening: GameOrUserAuthGuard below
  // authenticates the Minecraft mod's OPAQUE server token, which is not a JWT.
  // The global JwtAuthGuard runs before route guards and would reject the mod
  // with 401 before this guard ever ran.
  @Public()
  @Post('reviews')
  @UseGuards(GameOrUserAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Review a completed order',
    description:
      'Only the real buyer of a completed order may review, once per seller on it. `sellerUuid` ' +
      'is optional (default: the first line seller) and must be a seller with a line in the ' +
      'order; a second review of the same seller is a 409.',
  })
  @ApiBody({ type: CreateReviewDto })
  @ApiResponse({ status: HttpStatus.CREATED, type: WigglypopReviewEntity })
  async createReview(
    @Body() dto: CreateReviewDto,
    @Req() req: Request,
  ): Promise<WigglypopReviewEntity> {
    return this.wigglypop.createReview(dto, resolveActor(req));
  }
}
