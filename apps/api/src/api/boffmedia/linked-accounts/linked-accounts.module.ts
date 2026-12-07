import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { DrizzleModule } from '@api/_utils/drizzle/drizzle.module';
import { TwitchLinksRepository } from './repositories/twitch-links.repository';
import { TwitchOAuthClient } from './twitch-oauth.client';
import { TwitchLinkService } from './twitch-link.service';

/** Owns boffmedia_user_twitch_links. Other modules go through TwitchLinkService. */
@Module({
  imports: [DrizzleModule, HttpModule],
  providers: [TwitchLinksRepository, TwitchOAuthClient, TwitchLinkService],
  exports: [TwitchLinkService],
})
export class LinkedAccountsModule {}
