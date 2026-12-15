import { Module } from '@nestjs/common';
import { DrizzleModule } from '@api/_utils/drizzle/drizzle.module';
import { CajaController } from './caja.controller';
import { CajaService } from './caja.service';
import { CajaReservationSweeper } from './caja-reservation-sweeper.service';
import { CajaRepository } from './repositories/caja.repository';
import { BIDKEA_ORDERS_REPOSITORY_TOKEN } from '@api/_utils/repositories/interfaces/repository.token';
import { BidkeaOrdersRepository } from '../bidkea/repositories/orders.repository';

@Module({
  imports: [DrizzleModule],
  controllers: [CajaController],
  providers: [
    CajaService,
    CajaReservationSweeper,
    CajaRepository,
    // Fresh instance, same DB (as Bidkea does with StarBank's repositories): CajaService reads the
    // edition label join off it, and BidkeaModule exports nothing.
    {
      provide: BIDKEA_ORDERS_REPOSITORY_TOKEN,
      useClass: BidkeaOrdersRepository,
    },
  ],
  exports: [CajaService, CajaRepository],
})
export class CajaModule {}
