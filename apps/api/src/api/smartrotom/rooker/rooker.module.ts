import { Module } from '@nestjs/common';
import { DrizzleModule } from '@api/_utils/drizzle/drizzle.module';
import { PresenceModule } from '@api/_utils/sockets/presence.module';
import { ModerationModule } from '../../boffmedia/moderation/moderation.module';
import { NotificationsModule } from '../notifications/notifications.module';
// PokemonModule exports PokemonDataManagementService — the only source of the
// total species count that dexPct is a percentage of.
import { PokemonModule } from '../pokemon/pokemon.module';
import { RookerController } from './rooker.controller';
import { RookerRepository } from './rooker.repository';
import { RookerService } from './rooker.service';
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
  providers: [RookerRepository, RookerService, RookerTodayService],
  exports: [RookerService],
})
export class RookerModule {}
