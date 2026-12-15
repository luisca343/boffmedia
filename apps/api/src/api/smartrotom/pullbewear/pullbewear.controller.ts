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
import { CurrentMcUuid } from '@api/_utils/decorators/current-user.decorator';
import { PullbewearFacadeService } from './pullbewear.facade.service';
import { CheckoutDto, QuoteDto } from './dto/pullbewear.dto';
import {
  PbCatalogue,
  PbQuote,
  PbSavedItem,
  PbTicket,
  PbWardrobeItem,
} from './entities/pullbewear.entity';

@ApiTags('SmartRotom | Pull&Bewear')
@Controller('smartrotom/pullbewear')
export class PullbewearController {
  constructor(private readonly facade: PullbewearFacadeService) {}

  // Handler-level @Public only: a class-level one would silently open every route below.
  @Get('catalogue')
  @Public()
  @ApiOperation({
    summary: 'Collections and garments on sale',
    description:
      'Public. Carries the sale state of each collection, computed on read. The skin ids are not part of it.',
  })
  @ApiResponse({ status: HttpStatus.OK, type: PbCatalogue })
  getCatalogue(): PbCatalogue {
    return this.facade.getCatalogue();
  }

  @Get('wardrobe')
  @ApiBearerAuth()
  @ApiOperation({
    summary: "The caller's garments",
    description:
      'Each with its delivery state: pending (not collected yet) or delivered.',
  })
  @ApiResponse({ status: HttpStatus.OK, type: [PbWardrobeItem] })
  @ApiResponse({ status: HttpStatus.UNAUTHORIZED, description: 'No session.' })
  @ApiResponse({
    status: HttpStatus.FORBIDDEN,
    description: 'The session has no linked Minecraft account.',
  })
  getWardrobe(@CurrentMcUuid() uuid: string): Promise<PbWardrobeItem[]> {
    return this.facade.getWardrobe(uuid);
  }

  @Get('saved')
  @ApiBearerAuth()
  @ApiOperation({
    summary: "The caller's saved garments (the heart)",
    description: 'Newest first. Saved garments stay listed after buying them.',
  })
  @ApiResponse({ status: HttpStatus.OK, type: [PbSavedItem] })
  @ApiResponse({ status: HttpStatus.UNAUTHORIZED, description: 'No session.' })
  @ApiResponse({
    status: HttpStatus.FORBIDDEN,
    description: 'The session has no linked Minecraft account.',
  })
  getSaved(@CurrentMcUuid() uuid: string): Promise<PbSavedItem[]> {
    return this.facade.getSaved(uuid);
  }

  @Put('saved/:garmentId')
  @ApiBearerAuth()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Save a garment',
    description: 'Idempotent: saving it again changes nothing.',
  })
  @ApiResponse({ status: HttpStatus.NO_CONTENT, description: 'Saved.' })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'No garment with that id in the catalogue.',
  })
  async save(
    @CurrentMcUuid() uuid: string,
    @Param('garmentId') garmentId: string,
  ): Promise<void> {
    await this.facade.save(uuid, garmentId);
  }

  @Delete('saved/:garmentId')
  @ApiBearerAuth()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Remove a garment from Guardados',
    description: 'Idempotent: removing one that is not saved changes nothing.',
  })
  @ApiResponse({ status: HttpStatus.NO_CONTENT, description: 'Removed.' })
  async unsave(
    @CurrentMcUuid() uuid: string,
    @Param('garmentId') garmentId: string,
  ): Promise<void> {
    await this.facade.unsave(uuid, garmentId);
  }

  @Post('quote')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Price a basket',
    description:
      'Per line: ok, owned, ended or unknown, with the price the server would charge, plus the total and the caller balance.',
  })
  @ApiResponse({ status: HttpStatus.CREATED, type: PbQuote })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Invalid basket.',
  })
  @ApiResponse({
    status: HttpStatus.FORBIDDEN,
    description: 'No linked Minecraft account.',
  })
  quote(
    @CurrentMcUuid() uuid: string,
    @Body() dto: QuoteDto,
  ): Promise<PbQuote> {
    return this.facade.quote(uuid, dto.lines);
  }

  @Post('checkout')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Pay for a basket',
    description:
      'One atomic purchase: the StarBank charge, the garments and their delivery rows commit together or not at all. ' +
      'Retrying with the same basketKey returns the stored ticket and charges nothing.',
  })
  @ApiResponse({ status: HttpStatus.CREATED, type: PbTicket })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description:
      'Invalid basket, or PB_GIFT_INVALID: a gift to oneself, to nobody or of a garment no longer sold.',
  })
  @ApiResponse({
    status: HttpStatus.FORBIDDEN,
    description: 'No linked Minecraft account.',
  })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    description:
      'PB_ALREADY_OWNED (also when the recipient of a gift has it), PB_QUOTE_CHANGED, BANK_INSUFFICIENT_FUNDS_PURCHASE or BANK_IDEMPOTENCY_CONFLICT.',
  })
  checkout(
    @CurrentMcUuid() uuid: string,
    @Body() dto: CheckoutDto,
  ): Promise<PbTicket> {
    return this.facade.checkout(uuid, dto);
  }
}
