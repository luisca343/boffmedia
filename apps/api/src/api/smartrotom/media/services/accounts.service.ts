import { Injectable } from '@nestjs/common';
import { ApiErrorCode } from '@/common/errors/error-codes.generated';
import { ConflictError } from '@/common/errors/domain-error';
import { BoffMediaUsersFacadeService } from '@api/boffmedia/users/users.facade.service';
import { TwitchLinkService } from '@api/boffmedia/linked-accounts/twitch-link.service';
import { HelixClient } from '../clients/helix.client';
import { mapUpstreamError } from '../clients/media-upstream.error';
import { AccountsDto } from '../dto/accounts.dto';
import { ServerSetService } from './server-set.service';

/** The caller's own link state and the wall switch. Identity is the session's. */
@Injectable()
export class AccountsService {
  constructor(
    private readonly users: BoffMediaUsersFacadeService,
    private readonly twitchLinks: TwitchLinkService,
    private readonly helix: HelixClient,
    private readonly serverSet: ServerSetService,
  ) {}

  async accounts(userId: number): Promise<AccountsDto> {
    const user = await this.users.getUserById(userId);
    const summary = await this.twitchLinks.summary(userId);
    return {
      twitch: {
        linked: Boolean(user?.twitchId),
        login: user?.twitchId ? (summary?.login ?? null) : null,
        wallConsent: user?.twitchId ? (summary?.wallConsent ?? false) : false,
      },
      google: { linked: Boolean(user?.googleId) },
    };
  }

  async setWallConsent(userId: number, enabled: boolean): Promise<AccountsDto> {
    const user = await this.users.getUserById(userId);
    if (!user?.twitchId) throw this.notLinked();
    try {
      await this.twitchLinks.setWallConsent(userId, enabled, {
        twitchId: user.twitchId,
        // Links made before P2 have no row; the login comes from Helix.
        resolveLogin: async (twitchId) => {
          const found = (await this.helix.usersByIds([twitchId]))[0];
          if (!found) throw this.notLinked();
          return found.login;
        },
      });
    } catch (error) {
      throw mapUpstreamError(error);
    }
    this.serverSet.invalidate();
    return this.accounts(userId);
  }

  private notLinked(): ConflictError {
    return new ConflictError(
      ApiErrorCode.MEDIA_TWITCH_NOT_LINKED,
      'This account has no Twitch link',
    );
  }
}
