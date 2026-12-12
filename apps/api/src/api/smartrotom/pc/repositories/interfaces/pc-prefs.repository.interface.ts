import { PcPrefs } from '../../entities/pc-prefs.entity';

export type PcPrefsWrite = Pick<PcPrefs, 'boxMeta' | 'savedViews' | 'settings'>;

export interface IPcPrefsRepository {
  findByUser(uuid: string): Promise<PcPrefs | null>;
  upsert(uuid: string, data: PcPrefsWrite): Promise<PcPrefs>;
}
