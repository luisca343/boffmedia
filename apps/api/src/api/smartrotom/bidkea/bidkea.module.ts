import { Module } from '@nestjs/common';
import { LoggerModule } from '@api/_utils/logger/logger.module';
import { ResponseModule } from '@api/_utils/response/response.module';
import { DrizzleModule } from '@api/_utils/drizzle/drizzle.module';
import {
  BIDKEA_EDITIONS_REPOSITORY_TOKEN,
  BIDKEA_ORDERS_REPOSITORY_TOKEN,
  BIDKEA_PIECES_REPOSITORY_TOKEN,
  BIDKEA_SAVED_REPOSITORY_TOKEN,
  STARBANK_ACCOUNT_REPOSITORY_TOKEN,
  STARBANK_TRANSACTION_REPOSITORY_TOKEN,
} from '@api/_utils/repositories/interfaces/repository.token';
import { WingullModule } from '../wingull/wingull.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { StarbankAccountRepository } from '../starbank/repositories/starbank-account.repository';
import { StarbankTransactionRepository } from '../starbank/repositories/starbank-transaction.repository';
import { StarbankHouseAccountService } from '../starbank/services/starbank-house-account.service';
import { BidkeaController } from './bidkea.controller';
import { BidkeaEditionsRepository } from './repositories/editions.repository';
import { BidkeaOrdersRepository } from './repositories/orders.repository';
import { BidkeaPiecesRepository } from './repositories/pieces.repository';
import { BidkeaSavedRepository } from './repositories/saved.repository';
import { BidkeaCatalogueService } from './services/catalogue.service';
import { BidkeaCheckoutService } from './services/checkout.service';
import { BidkeaSavedService } from './services/saved.service';

@Module({
  imports: [
    LoggerModule,
    ResponseModule,
    DrizzleModule,
    WingullModule,
    // The gift notice (SL4) goes through the existing notifications service.
    NotificationsModule,
  ],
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
    {
      provide: BIDKEA_SAVED_REPOSITORY_TOKEN,
      useClass: BidkeaSavedRepository,
    },
    {
      provide: BIDKEA_EDITIONS_REPOSITORY_TOKEN,
      useClass: BidkeaEditionsRepository,
    },
    BidkeaCatalogueService,
    BidkeaCheckoutService,
    BidkeaSavedService,
  ],
})
export class BidkeaModule {}
