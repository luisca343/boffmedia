import { Inject, Injectable } from '@nestjs/common';
import { sql } from 'drizzle-orm';
import { DRIZZLE } from '@api/_utils/drizzle/drizzle.module';
import { changeApp, hasPC, type DB } from '../ledger';

export type DockRow = { appId: number; order: number | null };
export type MoveApp = (appId: number, slot: number) => Promise<unknown>;

/** What other services may ask of the reward ledger: app rights and the player's dock. */
@Injectable()
export class RewardsRepository {
  constructor(@Inject(DRIZZLE) private readonly db: DB) {}

  hasPC(uuid: string) {
    return hasPC(this.db, uuid);
  }

  changeApp(uuid: string, appId: number, add: boolean) {
    return changeApp(this.db, uuid, appId, add);
  }

  /** Serialize drag-and-drop with a simultaneous reward or reinstall. */
  withLockedDock<T>(
    uuid: string,
    work: (apps: DockRow[], move: MoveApp) => Promise<T>,
  ): Promise<T> {
    return this.db.transaction(async (tx) => {
      await tx.execute(
        sql`SELECT uuid FROM rotom_users WHERE uuid=${uuid} FOR UPDATE`,
      );
      const [rows] = await tx.execute(
        sql`SELECT app_id AS appId, \`order\` AS slot FROM rotom_user_apps WHERE uuid=${uuid} FOR UPDATE`,
      );
      const apps = (
        rows as unknown as { appId: number; slot: number | null }[]
      ).map((r) => ({ appId: r.appId, order: r.slot }));
      return work(apps, (id, slot) =>
        tx.execute(
          sql`UPDATE rotom_user_apps SET \`order\`=${slot} WHERE uuid=${uuid} AND app_id=${id}`,
        ),
      );
    });
  }
}
