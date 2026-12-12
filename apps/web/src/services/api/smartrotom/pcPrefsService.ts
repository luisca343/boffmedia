import { rotomAuthedGETOrThrow, rotomAuthedPUTOrThrow } from '@/services/boffAPI';
import type { PcPrefs, UpsertPcPrefsDto } from '@boffmedia/shared';

/**
 * PC preferences that follow the account: box names and wallpapers, saved views
 * and the tile-marks setting. The owner comes from the session, never the caller.
 */
export class PcPrefsService {
  /**
   * Get the caller's prefs. `null` when they were never synced (the API answers
   * with an empty body, which the client reads as no data).
   */
  static async getPrefs(): Promise<PcPrefs | null> {
    return (await rotomAuthedGETOrThrow<PcPrefs | null>('/pc-prefs')) ?? null;
  }

  /**
   * Replace the caller's prefs. A full replace, not a patch.
   */
  static putPrefs(body: UpsertPcPrefsDto): Promise<PcPrefs> {
    return rotomAuthedPUTOrThrow<PcPrefs>('/pc-prefs', body);
  }
}
