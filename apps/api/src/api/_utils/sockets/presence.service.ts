import { Injectable, Logger } from '@nestjs/common';
import { PresenceRepository } from './repositories/presence.repository';

export type PresenceStatus = 'online' | 'ingame' | 'offline';

/**
 * In-memory presence tracker. Written by the sockets gateway on connect/
 * disconnect and read by the chat services. A user is `ingame` when their
 * socket connection reported itself as running inside Minecraft, `online`
 * when connected from the web, and `offline` when not connected.
 *
 * The map forgets a player the moment they disconnect, so going offline also
 * stamps `rotom_users.last_seen_at` (one UPDATE per last-socket close, no cron,
 * no cache) for the "Desconectado hace…" line of the Starbank picker.
 */
@Injectable()
export class PresenceService {
  private readonly logger = new Logger(PresenceService.name);
  private readonly statuses = new Map<string, 'online' | 'ingame'>();

  constructor(private readonly repository: PresenceRepository) {}

  setOnline(uuid: string, inGame = false): void {
    this.statuses.set(uuid, inGame ? 'ingame' : 'online');
  }

  setOffline(uuid: string): void {
    this.statuses.delete(uuid);
    void this.recordLastSeen(uuid);
  }

  get(uuid: string): PresenceStatus {
    return this.statuses.get(uuid) ?? 'offline';
  }

  isOnline(uuid: string): boolean {
    return this.statuses.has(uuid);
  }

  /** Uuids with a live socket right now (web or in game). */
  onlineUuids(): string[] {
    return [...this.statuses.keys()];
  }

  /** Never throws: a failed stamp must not break the disconnect that triggered it. */
  private async recordLastSeen(uuid: string): Promise<void> {
    try {
      await this.repository.touchLastSeen(uuid, new Date());
    } catch (error) {
      this.logger.warn(
        `Could not record last seen for ${uuid}: ${(error as Error).message}`,
      );
    }
  }
}
