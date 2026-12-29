import { Inject, Injectable } from '@nestjs/common';
import { MySql2Database } from 'drizzle-orm/mysql2';
import { DRIZZLE } from '@api/_utils/drizzle/drizzle.module';
import { DevReadPool } from '@api/_utils/drizzle/dev-read-pool';
import { and, inArray, isNull } from 'drizzle-orm';
import { boffMediaUsers } from '@/_db/schema/BoffMedia';

export async function selectVersions(db: MySql2Database, ids: number[]) {
  return db
    .select({ id: boffMediaUsers.id, v: boffMediaUsers.sessionVersion })
    .from(boffMediaUsers)
    .where(
      and(inArray(boffMediaUsers.id, ids), isNull(boffMediaUsers.deletedAt)),
    );
}

@Injectable()
export class DevSessionReader extends DevReadPool {
  constructor(@Inject(DRIZZLE) primary: MySql2Database) {
    super(primary, 2);
  }

  versions(ids: number[]) {
    return this.select((db) => selectVersions(db, ids));
  }
}
