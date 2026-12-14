import { Module } from '@nestjs/common';
import { DrizzleModule } from '@api/_utils/drizzle/drizzle.module';
import { PresenceModule } from '@api/_utils/sockets/presence.module';
import { ModerationModule } from '../../boffmedia/moderation/moderation.module';
import { NotificationsModule } from '../notifications/notifications.module';
// PokemonModule exports PokemonDataManagementService — the only source of the
// total species count that dexPct is a percentage of.
import { PokemonModule } from '../pokemon/pokemon.module';
import { RookerController } from './rooker.controller';
import { RookerBlocksRepository } from './repositories/rooker-blocks.repository';
import { RookerNotificationRefsRepository } from './repositories/rooker-notification-refs.repository';
import { RookerPollsRepository } from './repositories/rooker-polls.repository';
import { RookerRepository } from './rooker.repository';
import { RookerService } from './rooker.service';
import { RookerPhotoStorageService } from './services/rooker-photo-storage.service';
import { RookerNotifyService } from './services/rooker-notify.service';
import { RookerPollsService } from './services/rooker-polls.service';
import { RookerSafetyService } from './services/rooker-safety.service';
import { RookerTodayService } from './services/rooker-today.service';

@Module({
  imports: [
    DrizzleModule,
    NotificationsModule,
    PokemonModule,
    ModerationModule,
    PresenceModule,
  ],
  controllers: [RookerController],
  providers: [
    RookerRepository,
    RookerBlocksRepository,
    RookerNotificationRefsRepository,
    RookerPollsRepository,
    RookerService,
    RookerNotifyService,
    RookerPhotoStorageService,
    RookerPollsService,
    RookerSafetyService,
    RookerTodayService,
  ],
  exports: [RookerService],
})
export class RookerModule {}
