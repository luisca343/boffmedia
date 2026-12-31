import { MarketController, MarketLedger } from './market-ledger';
import { ServiceController, ServiceLedger } from './service-ledger';
import { VehicleController } from './vehicle.controller';
import { Module } from '@nestjs/common';
import { LoggerModule } from '@api/_utils/logger/logger.module';
import { ResponseModule } from '@api/_utils/response/response.module';
import { DrizzleModule } from '@api/_utils/drizzle/drizzle.module';
import { PresenceModule } from '@api/_utils/sockets/presence.module';
import { WingullModule } from '../wingull/wingull.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { ModerationModule } from '@api/boffmedia/moderation/moderation.module';
import { StarbankAccountRepository } from './repositories/starbank-account.repository';
import { StarbankTransactionRepository } from './repositories/starbank-transaction.repository';
import { StarbankPaymentRequestRepository } from './repositories/starbank-payment-request.repository';
import { StarbankMemberRepository } from './repositories/starbank-member.repository';
import { StarbankFavoriteRepository } from './repositories/starbank-favorite.repository';
import { StarbankAccountService } from './services/starbank-account.service';
import { StarbankTransactionService } from './services/starbank-transaction.service';
import { StarbankPaymentRequestService } from './services/starbank-payment-request.service';
import { StarbankMemberService } from './services/starbank-member.service';
import { StarbankFavoriteService } from './services/starbank-favorite.service';
import { StarbankHouseAccountService } from './services/starbank-house-account.service';
import { StarbankFacadeService } from './starbank.facade.service';
import { StarbankController } from './starbank.controller';
import {
  STARBANK_ACCOUNT_REPOSITORY_TOKEN,
  STARBANK_TRANSACTION_REPOSITORY_TOKEN,
  STARBANK_PAYMENT_REQUEST_REPOSITORY_TOKEN,
  STARBANK_MEMBER_REPOSITORY_TOKEN,
  STARBANK_FAVORITE_REPOSITORY_TOKEN,
} from '@api/_utils/repositories/interfaces/repository.token';

@Module({
  imports: [
    LoggerModule,
    ResponseModule,
    DrizzleModule,
    WingullModule,
    // Presence is the source of the picker's online dot.
    PresenceModule,
    // Requests tell the other player through the existing SmartRotom bell.
    NotificationsModule,
    // Movement reports go to the shared moderation registry.
    ModerationModule,
  ],
  controllers: [
    MarketController,
    VehicleController,
    ServiceController,
    StarbankController,
  ],
  providers: [
    MarketLedger,
    ServiceLedger,
    // Repository providers with dependency injection tokens
    {
      provide: STARBANK_ACCOUNT_REPOSITORY_TOKEN,
      useClass: StarbankAccountRepository,
    },
    {
      provide: STARBANK_TRANSACTION_REPOSITORY_TOKEN,
      useClass: StarbankTransactionRepository,
    },
    {
      provide: STARBANK_PAYMENT_REQUEST_REPOSITORY_TOKEN,
      useClass: StarbankPaymentRequestRepository,
    },
    {
      provide: STARBANK_MEMBER_REPOSITORY_TOKEN,
      useClass: StarbankMemberRepository,
    },
    {
      provide: STARBANK_FAVORITE_REPOSITORY_TOKEN,
      useClass: StarbankFavoriteRepository,
    },

    // Service providers
    StarbankAccountService,
    StarbankTransactionService,
    StarbankPaymentRequestService,
    StarbankMemberService,
    StarbankFavoriteService,
    // Resolves the ownerless house accounts by (type, name); StarbankTransactionService
    // settles its mint/burn flows against the SYSTEM one.
    StarbankHouseAccountService,

    // Facade provider
    StarbankFacadeService,
  ],
  exports: [StarbankFacadeService],
})
export class StarbankModule {}
