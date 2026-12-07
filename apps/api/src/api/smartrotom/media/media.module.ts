import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { DrizzleModule } from '@api/_utils/drizzle/drizzle.module';
import { LinkedAccountsModule } from '@api/boffmedia/linked-accounts/linked-accounts.module';
import { BoffMediaUsersModule } from '@api/boffmedia/users/users.module';
import { ModerationModule } from '@api/boffmedia/moderation/moderation.module';
import { MediaSourcesRepository } from './repositories/media-sources.repository';
import { MediaLibraryRepository } from './repositories/media-library.repository';
import { MediaHistoryRepository } from './repositories/media-history.repository';
import { MediaSettingsRepository } from './repositories/media-settings.repository';
import { HelixClient } from './clients/helix.client';
import { YouTubeClient } from './clients/youtube.client';
import { SourcesService } from './services/sources.service';
import { ServerSetService } from './services/server-set.service';
import { AccountsService } from './services/accounts.service';
import { LibraryService } from './services/library.service';
import { HistoryService } from './services/history.service';
import { SettingsService } from './services/settings.service';
import { RankingService } from './services/ranking.service';
import { MediaFacadeService } from './media.facade.service';
import { MediaController } from './media.controller';
import { MewtubeController } from './mewtube.controller';
import { MewtwitchController } from './mewtwitch.controller';

/** Server set of MewTube / MewTwitch: curated sources, Helix and YouTube reads. */
@Module({
  imports: [
    DrizzleModule,
    HttpModule,
    LinkedAccountsModule,
    BoffMediaUsersModule,
    ModerationModule,
  ],
  controllers: [MediaController, MewtubeController, MewtwitchController],
  providers: [
    MediaSourcesRepository,
    MediaLibraryRepository,
    MediaHistoryRepository,
    MediaSettingsRepository,
    HelixClient,
    YouTubeClient,
    SourcesService,
    ServerSetService,
    AccountsService,
    LibraryService,
    HistoryService,
    SettingsService,
    RankingService,
    MediaFacadeService,
  ],
  exports: [MediaFacadeService],
})
export class MediaModule {}
