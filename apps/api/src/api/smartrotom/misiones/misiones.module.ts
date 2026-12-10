import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { LoggerModule } from '@api/_utils/logger/logger.module';
import { ResponseModule } from '@api/_utils/response/response.module';
import { DrizzleModule } from '@api/_utils/drizzle/drizzle.module';

// Repository
import { QuestRepository } from './repositories/quest.repository';
import { QUEST_REPOSITORY_TOKEN } from '@api/_utils/repositories/interfaces/repository.token';

// Services
import { NPCService } from './services/npc.service';
import { ImageService } from './services/image.service';
import { QuestCacheService } from './services/quest.cache.service';
import { UserQuestService } from './services/user.quest.service';
import { QuestActionsService } from './services/quest-actions.service';

// Event missions
import { MisionesEventsRepository } from './events/repositories/misiones-events.repository';
import { MISIONES_EVENTS_REPOSITORY_TOKEN } from './events/repositories/interfaces/misiones-events.repository.interface';
import { MisionesEventsService } from './events/misiones-events.service';
import { MisionesEventsController } from './events/misiones-events.controller';

// Facade and Controller
import { MisionesFacadeService } from './misiones.facade.service';
import { MisionesController } from './misiones.controller';
import { MisionesPlayerController } from './misiones-player.controller';

@Module({
  imports: [
    ConfigModule, // Add this to make ConfigService available
    LoggerModule,
    ResponseModule,
    DrizzleModule,
  ],
  controllers: [
    MisionesController,
    MisionesPlayerController,
    MisionesEventsController,
  ],
  providers: [
    // Repository with token binding
    {
      provide: QUEST_REPOSITORY_TOKEN,
      useClass: QuestRepository,
    },

    // Event missions
    {
      provide: MISIONES_EVENTS_REPOSITORY_TOKEN,
      useClass: MisionesEventsRepository,
    },
    MisionesEventsService,

    // Core Services
    QuestCacheService,
    UserQuestService,
    QuestActionsService,
    NPCService,
    ImageService,

    // Facade Service
    MisionesFacadeService,
  ],
  exports: [
    // Export facade for other modules
    MisionesFacadeService,

    // Export services for potential reuse
    QuestCacheService,
    UserQuestService,
    NPCService,
    ImageService,

    // Export repository token for testing
    QUEST_REPOSITORY_TOKEN,
  ],
})
export class MisionesModule {}
