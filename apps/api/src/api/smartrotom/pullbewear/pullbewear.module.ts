import { Module } from '@nestjs/common';
import { LoggerModule } from '@api/_utils/logger/logger.module';
import { ResponseModule } from '@api/_utils/response/response.module';
import { DrizzleModule } from '@api/_utils/drizzle/drizzle.module';
import {
  PULLBEWEAR_REPOSITORY_TOKEN,
  STARBANK_ACCOUNT_REPOSITORY_TOKEN,
  STARBANK_TRANSACTION_REPOSITORY_TOKEN,
} from '@api/_utils/repositories/interfaces/repository.token';
import { WingullModule } from '../wingull/wingull.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { StarbankAccountRepository } from '../starbank/repositories/starbank-account.repository';
import { StarbankTransactionRepository } from '../starbank/repositories/starbank-transaction.repository';
import { StarbankHouseAccountService } from '../starbank/services/starbank-house-account.service';
import { PullbewearController } from './pullbewear.controller';
import { PullbewearFacadeService } from './pullbewear.facade.service';
import { PullbewearRepository } from './repositories/pullbewear.repository';
import { BasketService } from './services/basket.service';
import { CheckoutService } from './services/checkout.service';

@Module({
  imports: [
    LoggerModule,
    ResponseModule,
    DrizzleModule,
    WingullModule,
    NotificationsModule,
  ],
  controllers: [PullbewearController],
  providers: [
    // Reused directly from StarBank (fresh instances, same DB), as the taxi does, so the
    // purchase settles a real ledger row without StarbankModule exporting its internal tokens.
    {
      provide: STARBANK_ACCOUNT_REPOSITORY_TOKEN,
      useClass: StarbankAccountRepository,
    },
    {
      provide: STARBANK_TRANSACTION_REPOSITORY_TOKEN,
      useClass: StarbankTransactionRepository,
    },
    StarbankHouseAccountService,
    { provide: PULLBEWEAR_REPOSITORY_TOKEN, useClass: PullbewearRepository },
    BasketService,
    CheckoutService,
    PullbewearFacadeService,
  ],
})
export class PullbewearModule {}
