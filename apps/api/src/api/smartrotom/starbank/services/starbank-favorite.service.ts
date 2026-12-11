import { Inject, Injectable } from '@nestjs/common';
import { ValidationError } from '@/common/errors/domain-error';
import { ApiErrorCode } from '@/common/errors/error-codes.generated';
import {
  STARBANK_ACCOUNT_REPOSITORY_TOKEN,
  STARBANK_FAVORITE_REPOSITORY_TOKEN,
} from '@api/_utils/repositories/interfaces/repository.token';
import { AccountType } from '../enums/account-type.enum';
import type {
  IStarbankAccountRepository,
  RecipientMatch,
} from '../repositories/interfaces/starbank-account.repository';
import {
  IStarbankFavoriteRepository,
  MAX_FAVORITES,
} from '../repositories/interfaces/starbank-favorite.repository';

/**
 * «Favoritos» of the send-money picker: players the caller starred. Private to the caller and
 * keyed by the other player's MAIN account id, the handle the recipients search gives out.
 */
@Injectable()
export class StarbankFavoriteService {
  constructor(
    @Inject(STARBANK_ACCOUNT_REPOSITORY_TOKEN)
    private readonly accountRepository: IStarbankAccountRepository,
    @Inject(STARBANK_FAVORITE_REPOSITORY_TOKEN)
    private readonly favoriteRepository: IStarbankFavoriteRepository,
  ) {}

  async list(ownerUuid: string): Promise<RecipientMatch[]> {
    return await this.favoriteRepository.listByOwner(ownerUuid);
  }

  /** MAIN accounts of other players only; starring twice is not an error. */
  async add(ownerUuid: string, accountId: number): Promise<void> {
    const account = await this.accountRepository.findById(accountId);
    const targetUuid =
      account && account.type === AccountType.MAIN
        ? await this.accountRepository.findAccountOwnerUuid(accountId)
        : null;
    if (!targetUuid || targetUuid === ownerUuid) {
      throw new ValidationError(
        ApiErrorCode.BANK_FAVORITE_INVALID,
        'That player cannot be starred',
      );
    }
    await this.favoriteRepository.add(ownerUuid, accountId, MAX_FAVORITES);
  }

  async remove(ownerUuid: string, accountId: number): Promise<void> {
    await this.favoriteRepository.remove(ownerUuid, accountId);
  }
}
