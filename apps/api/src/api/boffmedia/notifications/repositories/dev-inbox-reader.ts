import { Inject, Injectable } from '@nestjs/common';
import { MySql2Database } from 'drizzle-orm/mysql2';
import { DRIZZLE } from '@api/_utils/drizzle/drizzle.module';
import { DevReadPool } from '@api/_utils/drizzle/dev-read-pool';
import { SQL } from 'drizzle-orm';
export { devReadAlias as inboxAlias } from '@api/_utils/drizzle/dev-read-pool';

@Injectable()
export class DevInboxReader extends DevReadPool {
  constructor(@Inject(DRIZZLE) primary: MySql2Database) {
    super(primary, 4);
  }
  read(query: SQL) {
    return this.select((db) => db.execute(query));
  }
}
