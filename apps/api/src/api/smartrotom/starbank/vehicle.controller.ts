import type { Response } from 'express';
import {
  ArgumentsHost,
  Body,
  Catch,
  Controller,
  ExceptionFilter,
  HttpCode,
  Inject,
  Post,
  UseFilters,
  UseGuards,
} from '@nestjs/common';
import { Public } from '@api/_utils/decorators/public.decorator';
import { GameServerAuthGuard } from '@api/_utils/guards/game-server-auth.guard';
import { STARBANK_TRANSACTION_REPOSITORY_TOKEN } from '@api/_utils/repositories/interfaces/repository.token';
import { StarbankTransactionRepository } from './repositories/starbank-transaction.repository';
import { CanonicalRefundConflict, vehicleRequest } from './vehicle-contract';

// The global filter strips additional keys. Only this authenticated reconciliation
// endpoint needs to return the canonical operation to the game.
@Catch(CanonicalRefundConflict)
class RefundConflictFilter implements ExceptionFilter {
  catch(error: CanonicalRefundConflict, host: ArgumentsHost) {
    host.switchToHttp().getResponse<Response>().status(409).json({
      canonicalOperationId: error.canonicalOperationId,
    });
  }
}

@Controller('smartrotom/starbank/vehicle')
@UseGuards(GameServerAuthGuard)
export class VehicleController {
  constructor(
    @Inject(STARBANK_TRANSACTION_REPOSITORY_TOKEN)
    private readonly bank: StarbankTransactionRepository,
  ) {}

  @Public()
  @Post('ready')
  @HttpCode(200)
  ready(@Body() body: unknown) {
    return this.bank.vehicleReady(vehicleRequest('ready', body).server);
  }

  @Public()
  @Post('receipt')
  @HttpCode(200)
  receipt(@Body() body: unknown) {
    return this.bank.lookupVehicle(vehicleRequest('receipt', body));
  }

  @Public()
  @Post('settle')
  @HttpCode(200)
  charge(@Body() body: unknown) {
    return this.bank.settleVehicle(vehicleRequest('settle', body));
  }

  @Public()
  @UseFilters(new RefundConflictFilter())
  @Post('refund')
  @HttpCode(200)
  refund(@Body() body: unknown) {
    return this.bank.settleVehicle(vehicleRequest('refund', body));
  }
}
