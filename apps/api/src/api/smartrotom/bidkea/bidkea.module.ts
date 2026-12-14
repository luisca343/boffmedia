import { Module } from '@nestjs/common';
import { LoggerModule } from '@api/_utils/logger/logger.module';
import { ResponseModule } from '@api/_utils/response/response.module';
import { DrizzleModule } from '@api/_utils/drizzle/drizzle.module';
import {
  BIDKEA_ORDERS_REPOSITORY_TOKEN,
  BIDKEA_PIECES_REPOSITORY_TOKEN,
  STARBANK_ACCOUNT_REPOSITORY_TOKEN,
  STARBANK_TRANSACTION_REPOSITORY_TOKEN,
} from '@api/_utils/repositories/interfaces/repository.token';
import { WingullModule } from '../wingull/wingull.module';
import { StarbankAccountRepository } from '../starbank/repositories/starbank-account.repository';
import { StarbankTransactionRepository } from '../starbank/repositories/starbank-transaction.repository';
import { StarbankHouseAccountService } from '../starbank/services/starbank-house-account.service';
import { BidkeaController } from './bidkea.controller';
import { BidkeaOrdersRepository } from './repositories/orders.repository';
import { BidkeaPiecesRepository } from './repositories/pieces.repository';
import { BidkeaCatalogueService } from './services/catalogue.service';
import { BidkeaCheckoutService } from './services/checkout.service';

@Module({
  imports: [LoggerModule, ResponseModule, DrizzleModule, WingullModule],
  controllers: [BidkeaController],
  providers: [
    // Reused directly from StarBank (fresh instances, same DB), as the taxi and Pull&Bewear do:
    // StarbankModule exports only its facade, not the house-account service this charge needs.
    {
      provide: STARBANK_ACCOUNT_REPOSITORY_TOKEN,
      useClass: StarbankAccountRepository,
    },
    {
      provide: STARBANK_TRANSACTION_REPOSITORY_TOKEN,
      useClass: StarbankTransactionRepository,
    },
    StarbankHouseAccountService,
    {
      provide: BIDKEA_PIECES_REPOSITORY_TOKEN,
      useClass: BidkeaPiecesRepository,
    },
    {
      provide: BIDKEA_ORDERS_REPOSITORY_TOKEN,
      useClass: BidkeaOrdersRepository,
    },
    BidkeaCatalogueService,
    BidkeaCheckoutService,
  ],
})
export class BidkeaModule {}
