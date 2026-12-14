import { Body, Controller, Get, HttpStatus, Post } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Public } from '@api/_utils/decorators/public.decorator';
import { RequireSession } from '@api/_utils/decorators/require-session.decorator';
import { CurrentMcUuid } from '@api/_utils/decorators/current-user.decorator';
import { BidkeaCatalogueService } from './services/catalogue.service';
import { BidkeaCheckoutService } from './services/checkout.service';
import { CheckoutBodyDto } from './dto/checkout-body.dto';
import {
  BidkeaCheckoutResult,
  BidkeaOrders,
  BidkeaPiece,
} from './dto/bidkea-responses.dto';

@ApiTags('SmartRotom | Bidkea')
@Controller('smartrotom/bidkea')
export class BidkeaController {
  constructor(
    private readonly catalogue: BidkeaCatalogueService,
    private readonly checkoutService: BidkeaCheckoutService,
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

  @Post('checkout')
  @RequireSession()
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Pay for a basket',
    description:
      'The server prices every line from its catalogue. Charges StarBank once and records the pieces to collect in game. ' +
      'Retrying with the same key charges nothing again; use a new key after any refusal.',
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
      'BIDKEA_SHORT_BALANCE, BIDKEA_PIECE_UNAVAILABLE, BIDKEA_NO_ACCOUNT, BIDKEA_FAILED or BANK_IDEMPOTENCY_CONFLICT.',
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
      'Pending: paid and not yet collected in game. Delivered: the last 20 collected.',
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
}
