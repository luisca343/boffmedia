import { HttpException, Inject, Injectable } from '@nestjs/common';
import { and, asc, count, eq } from 'drizzle-orm';
import { MySql2Database } from 'drizzle-orm/mysql2';
import { Logger } from 'nestjs-pino';
import { DRIZZLE } from '@api/_utils/drizzle/drizzle.module';
import { rotomUsers } from '@/_db/schema/SmartRotom';
import {
  starBankAccounts,
  starBankFavorites,
  starBankUserAccounts,
} from '@/_db/schema/SmartRotomStarBank';
import { ConflictError } from '@/common/errors/domain-error';
import { ApiErrorCode } from '@/common/errors/error-codes.generated';
import { AccountType } from '../enums/account-type.enum';
import type { RecipientMatch } from './interfaces/starbank-account.repository';
import type { IStarbankFavoriteRepository } from './interfaces/starbank-favorite.repository';

type Db = MySql2Database<Record<string, never>>;

@Injectable()
export class StarbankFavoriteRepository implements IStarbankFavoriteRepository {
  constructor(
    @Inject(DRIZZLE) private readonly db: Db,
    private readonly logger: Logger,
  ) {}

  async listByOwner(ownerUuid: string): Promise<RecipientMatch[]> {
    try {
      // The same player shape the recipients search returns: only MAIN accounts, the uuid is
      // for the caller to map to presence and then drop.
      return await this.db
        .select({
          uuid: rotomUsers.uuid,
          name: rotomUsers.username,
          accountId: starBankAccounts.id,
          lastSeenAt: rotomUsers.lastSeenAt,
        })
        .from(starBankFavorites)
        .innerJoin(
          starBankAccounts,
          eq(starBankAccounts.id, starBankFavorites.accountId),
        )
        .innerJoin(
          starBankUserAccounts,
          eq(starBankUserAccounts.accountId, starBankAccounts.id),
        )
        .innerJoin(rotomUsers, eq(rotomUsers.uuid, starBankUserAccounts.uuid))
        .where(
          and(
            eq(starBankFavorites.ownerUuid, ownerUuid),
            eq(starBankAccounts.type, AccountType.MAIN),
          ),
        )
        .orderBy(asc(rotomUsers.username))
        .execute();
    } catch (error: any) {
      this.logger.error('Failed to list favorites:', error);
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to list favorites: ${error.message}`);
    }
  }

  async add(ownerUuid: string, accountId: number, max: number): Promise<void> {
    try {
      await this.db.transaction(async (tx) => {
        const [existing] = await tx
          .select({ id: starBankFavorites.id })
          .from(starBankFavorites)
          .where(
            and(
              eq(starBankFavorites.ownerUuid, ownerUuid),
              eq(starBankFavorites.accountId, accountId),
            ),
          );
        if (existing) return;

        const [{ total }] = await tx
          .select({ total: count() })
          .from(starBankFavorites)
          .where(eq(starBankFavorites.ownerUuid, ownerUuid));
        if (total >= max) {
          throw new ConflictError(
            ApiErrorCode.BANK_FAVORITE_LIMIT,
            `At most ${max} favorites`,
          );
        }
        // A concurrent double-tap loses to the unique key and keeps one row.
        await tx
          .insert(starBankFavorites)
          .values({ ownerUuid, accountId })
          .onDuplicateKeyUpdate({ set: { accountId } });
      });
    } catch (error: any) {
      if (error instanceof HttpException || error instanceof ConflictError) {
        throw error;
      }
      this.logger.error('Failed to add favorite:', error);
      throw new Error(`Failed to add favorite: ${error.message}`);
    }
  }

  async remove(ownerUuid: string, accountId: number): Promise<void> {
    try {
      await this.db
        .delete(starBankFavorites)
        .where(
          and(
            eq(starBankFavorites.ownerUuid, ownerUuid),
            eq(starBankFavorites.accountId, accountId),
          ),
        );
    } catch (error: any) {
      this.logger.error('Failed to remove favorite:', error);
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to remove favorite: ${error.message}`);
    }
  }
}
