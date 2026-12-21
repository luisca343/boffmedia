import { ValidationError } from '@/common/errors/domain-error';
import { ApiErrorCode } from '@/common/errors/error-codes.generated';
import { AccountType } from '../enums/account-type.enum';
import { MAX_FAVORITES } from '../repositories/interfaces/starbank-favorite.repository';
import { StarbankFavoriteService } from './starbank-favorite.service';

const OWNER = '11111111-1111-1111-1111-111111111111';
const OTHER = '22222222-2222-2222-2222-222222222222';

function setup(
  account: { type: AccountType } | null,
  ownerOfAccount: string | null,
) {
  const accounts = {
    findById: jest.fn().mockResolvedValue(account),
    findAccountOwnerUuid: jest.fn().mockResolvedValue(ownerOfAccount),
  };
  const favorites = {
    listByOwner: jest.fn().mockResolvedValue([]),
    add: jest.fn().mockResolvedValue(undefined),
    remove: jest.fn().mockResolvedValue(undefined),
  };
  const service = new StarbankFavoriteService(
    accounts as never,
    favorites as never,
  );
  return { service, accounts, favorites };
}

describe('StarbankFavoriteService', () => {
  it('stars another player main account with the cap', async () => {
    const { service, favorites } = setup({ type: AccountType.MAIN }, OTHER);
    await service.add(OWNER, 7);
    expect(favorites.add).toHaveBeenCalledWith(OWNER, 7, MAX_FAVORITES);
  });

  it.each([
    ['an unknown account', null, null],
    ['a secondary account', { type: AccountType.SECONDARY }, OTHER],
    ['a house account', { type: AccountType.SYSTEM }, null],
    ['the caller themselves', { type: AccountType.MAIN }, OWNER],
  ])('rejects %s with BANK_FAVORITE_INVALID', async (_n, account, owner) => {
    const { service, favorites } = setup(account as never, owner);
    const error = await service.add(OWNER, 7).catch((e) => e);
    expect(error).toBeInstanceOf(ValidationError);
    expect(error.code).toBe(ApiErrorCode.BANK_FAVORITE_INVALID);
    expect(favorites.add).not.toHaveBeenCalled();
  });

  it('lists and removes under the caller uuid only', async () => {
    const { service, favorites } = setup(null, null);
    await service.list(OWNER);
    await service.remove(OWNER, 7);
    expect(favorites.listByOwner).toHaveBeenCalledWith(OWNER);
    expect(favorites.remove).toHaveBeenCalledWith(OWNER, 7);
  });
});
