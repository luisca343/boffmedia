import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Put,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Public } from '@api/_utils/decorators/public.decorator';
import { RequireSession } from '@api/_utils/decorators/require-session.decorator';
import { OptionalAuth } from '@api/_utils/decorators/optional-auth.decorator';
import {
  CurrentMcUuid,
  CurrentMcUuidOptional,
} from '@api/_utils/decorators/current-user.decorator';
import { BidkeaCatalogueService } from './services/catalogue.service';
import { BidkeaCheckoutService } from './services/checkout.service';
import { BidkeaSavedService } from './services/saved.service';
import { CheckoutBodyDto } from './dto/checkout-body.dto';
import {
  BidkeaCheckoutResult,
  BidkeaOrders,
  BidkeaPiece,
} from './dto/bidkea-responses.dto';
import { BidkeaSavedPiece } from './dto/saved.dto';
import { BidkeaEdition } from './dto/editions.dto';

@ApiTags('SmartRotom | Bidkea')
@Controller('smartrotom/bidkea')
export class BidkeaController {
  constructor(
    private readonly catalogue: BidkeaCatalogueService,
    private readonly checkoutService: BidkeaCheckoutService,
    private readonly savedService: BidkeaSavedService,
  ) {}

  // Method-level @Public only: a class-level one would silently open every route below.
  @Get('catalogue')
  @Public()
  @ApiOperation({
    summary: 'Furniture on sale',
    description: 'Public. Active pieces in catalogue order; no skin ids.',
  })
  @ApiResponse({ status: HttpStatus.OK, type: [BidkeaPiece] })
  getCatalogue(): Promise<BidkeaPiece[]> {
    return this.catalogue.list();
  }

  // Optional session, not @Public(): anyone sees the runs; a signed-in player also gets `mine`.
  @Get('editions')
  @OptionalAuth()
  @ApiOperation({
    summary: 'Numbered editions',
    description:
      "Runs of pieces on sale with their stock and window. `mine` is the caller's own unit (null anonymously).",
  })
  @ApiResponse({ status: HttpStatus.OK, type: [BidkeaEdition] })
  getEditions(
    @CurrentMcUuidOptional() uuid: string | undefined,
  ): Promise<BidkeaEdition[]> {
    return this.catalogue.listEditions(uuid);
  }

  @Post('checkout')
  @RequireSession()
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Pay for a basket, or for one piece as a gift',
    description:
      'The server prices every line from its catalogue. Charges StarBank once and records the pieces to collect in game. ' +
      'Retrying with the same key charges nothing again; use a new key only after a definitive refusal (never after BIDKEA_PENDING, an error status or no answer).',
  })
  @ApiResponse({ status: HttpStatus.CREATED, type: BidkeaCheckoutResult })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Invalid basket.',
  })
  @ApiResponse({
    status: HttpStatus.FORBIDDEN,
    description: 'No linked Minecraft account.',
  })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    description:
      'BIDKEA_PENDING: charged or of unknown outcome, retry with the SAME key (never a new one). ' +
      'Definitive refusals, nothing charged, use a new key: BIDKEA_PRICE_CHANGED (the total differs from expectedTotal, or an uncharged retry whose stored total no longer matches the catalogue), BIDKEA_SHORT_BALANCE, BIDKEA_PIECE_UNAVAILABLE, BIDKEA_EDITION_SOLD_OUT, BIDKEA_EDITION_CLOSED, BIDKEA_EDITION_OWNED, BIDKEA_NO_ACCOUNT, BIDKEA_FAILED (the key was refused before, or StarBank refused the charge for good) or BANK_IDEMPOTENCY_CONFLICT (the key belongs to another purchase: an earlier payment may exist); ' +
      'for a gift also BIDKEA_GIFT_INVALID (not one regular piece once, or to yourself), BIDKEA_GIFT_UNKNOWN_PLAYER or BIDKEA_GIFT_NO_ACCOUNT. ' +
      'An edition refusal names the piece by slug and nothing is charged.',
  })
  checkout(
    @CurrentMcUuid() uuid: string,
    @Body() dto: CheckoutBodyDto,
  ): Promise<BidkeaCheckoutResult> {
    return this.checkoutService.checkout(uuid, dto);
  }

  @Get('orders')
  @RequireSession()
  @ApiBearerAuth()
  @ApiOperation({
    summary: "The caller's paid pieces",
    description:
      'Pending: paid (by the caller, or a gift to the caller) and not yet collected in game. Delivered: the last 20 collected. ' +
      'Sent: the last 20 gifts the caller paid for others, with whether each was collected.',
  })
  @ApiResponse({ status: HttpStatus.OK, type: BidkeaOrders })
  @ApiResponse({ status: HttpStatus.UNAUTHORIZED, description: 'No session.' })
  @ApiResponse({
    status: HttpStatus.FORBIDDEN,
    description: 'No linked Minecraft account.',
  })
  getOrders(@CurrentMcUuid() uuid: string): Promise<BidkeaOrders> {
    return this.checkoutService.listOrders(uuid);
  }

  @Get('saved')
  @RequireSession()
  @ApiBearerAuth()
  @ApiOperation({
    summary: "The caller's Guardados",
    description:
      "Saved pieces with today's price, newest first. A piece taken off sale stays listed with active false.",
  })
  @ApiResponse({ status: HttpStatus.OK, type: [BidkeaSavedPiece] })
  @ApiResponse({ status: HttpStatus.UNAUTHORIZED, description: 'No session.' })
  @ApiResponse({
    status: HttpStatus.FORBIDDEN,
    description: 'No linked Minecraft account.',
  })
  getSaved(@CurrentMcUuid() uuid: string): Promise<BidkeaSavedPiece[]> {
    return this.savedService.list(uuid);
  }

  @Put('saved/:slug')
  @RequireSession()
  @ApiBearerAuth()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Save a piece',
    description: 'Idempotent: saving it again changes nothing.',
  })
  @ApiResponse({ status: HttpStatus.NO_CONTENT, description: 'Saved.' })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'BIDKEA_PIECE_UNAVAILABLE: no piece on sale with that slug.',
  })
  async save(
    @CurrentMcUuid() uuid: string,
    @Param('slug') slug: string,
  ): Promise<void> {
    await this.savedService.save(uuid, slug);
  }

  @Delete('saved/:slug')
  @RequireSession()
  @ApiBearerAuth()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Remove a piece from Guardados',
    description:
      'Idempotent: removing a piece that is not saved changes nothing. Works for pieces off sale.',
  })
  @ApiResponse({ status: HttpStatus.NO_CONTENT, description: 'Removed.' })
  async unsave(
    @CurrentMcUuid() uuid: string,
    @Param('slug') slug: string,
  ): Promise<void> {
    await this.savedService.unsave(uuid, slug);
  }
}
