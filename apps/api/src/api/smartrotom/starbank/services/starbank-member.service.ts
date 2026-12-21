import { Inject, Injectable } from '@nestjs/common';
import { Logger } from 'nestjs-pino';
import {
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from '@/common/errors/domain-error';
import { ApiErrorCode } from '@/common/errors/error-codes.generated';
import {
  STARBANK_ACCOUNT_REPOSITORY_TOKEN,
  STARBANK_MEMBER_REPOSITORY_TOKEN,
} from '@api/_utils/repositories/interfaces/repository.token';
import { NotificationsService } from '../../notifications/notifications.service';
import { AccountType } from '../enums/account-type.enum';
import { DEFAULT_DAILY_LIMIT } from '../dto/shared-account.dto';
import {
  StarBankAccountInvite,
  StarBankAccountMember,
  StarBankAccountSharing,
} from '../entities/starbank-shared-account.entity';
import { IStarbankAccountRepository } from '../repositories/interfaces/starbank-account.repository';
import {
  IStarbankMemberRepository,
  InviteRecord,
} from '../repositories/interfaces/starbank-member.repository';

const INBOX_LINK = '/smartrotom/starbank';
const fmt = (amount: number) => `${amount.toLocaleString('es-ES')} ₽`;
const limitText = (limit: number | null) =>
  limit === null ? 'sin límite' : fmt(limit);

/**
 * Shared accounts: who may use a SECONDARY account besides its creator. The Titular (the
 * creator, whose uuid is the account's name_scope) invites, sets limits and removes; a Miembro
 * can read the account and pay from it up to their daily limit. The money-side rules (the link
 * check and the limit) live in the transfer's own transaction, see StarbankTransactionRepository.
 */
@Injectable()
export class StarbankMemberService {
  constructor(
    private readonly logger: Logger,
    @Inject(STARBANK_ACCOUNT_REPOSITORY_TOKEN)
    private readonly accountRepository: IStarbankAccountRepository,
    @Inject(STARBANK_MEMBER_REPOSITORY_TOKEN)
    private readonly memberRepository: IStarbankMemberRepository,
    private readonly notifications: NotificationsService,
  ) {}

  /** Notifying never fails the operation it reports on: best-effort, logged. */
  private async notify(
    userUuid: string,
    type: string,
    title: string,
    body: string,
  ): Promise<void> {
    try {
      await this.notifications.createNotification({
        userUuid,
        type,
        title,
        body,
        link: INBOX_LINK,
      });
    } catch (error: any) {
      this.logger.error(
        `Starbank notification ${type} to ${userUuid} failed: ${error?.message}`,
      );
    }
  }

  private toInviteView(record: InviteRecord): StarBankAccountInvite {
    return {
      id: record.id,
      accountId: record.accountId,
      accountName: record.accountName,
      inviterName: record.inviterName,
      inviteeName: record.inviteeName,
      dailyLimit: record.dailyLimit,
      status: record.status,
      createdAt: record.createdAt,
    };
  }

  /** The caller must be the account's Titular; anything else (Miembro, stranger) is refused. */
  private async assertTitular(
    accountId: number,
    callerUuid: string,
  ): Promise<void> {
    const account = await this.accountRepository.findById(accountId);
    if (!account) {
      throw new NotFoundError(
        ApiErrorCode.BANK_SOURCE_ACCOUNT_NOT_FOUND,
        `Account ${accountId} does not exist`,
      );
    }
    const owner = await this.accountRepository.findAccountOwnerUuid(accountId);
    if (!owner || owner !== callerUuid) {
      throw new ForbiddenError(
        ApiErrorCode.BANK_ACCOUNT_NOT_TITULAR,
        'Only the Titular of the account may do that',
      );
    }
    if (account.type !== AccountType.SECONDARY) {
      throw new ForbiddenError(
        ApiErrorCode.BANK_ACCOUNT_NOT_SHAREABLE,
        'Only secondary accounts can be shared',
      );
    }
  }

  /** A player is addressed by their MAIN account id, the handle the recipients search gives. */
  private async playerUuidByMainAccount(
    mainAccountId: number,
  ): Promise<string | null> {
    const account = await this.accountRepository.findById(mainAccountId);
    if (!account || account.type !== AccountType.MAIN) return null;
    return await this.accountRepository.findAccountOwnerUuid(mainAccountId);
  }

  // ==================== INVITE / ACCEPT / DECLINE ====================

  async invite(
    accountId: number,
    titularUuid: string,
    inviteeAccountId: number,
    dailyLimit: number | null = DEFAULT_DAILY_LIMIT,
  ): Promise<StarBankAccountInvite> {
    await this.assertTitular(accountId, titularUuid);
    const inviteeUuid = await this.playerUuidByMainAccount(inviteeAccountId);
    if (!inviteeUuid || inviteeUuid === titularUuid) {
      throw new ValidationError(
        ApiErrorCode.BANK_MEMBER_INVALID,
        'That player cannot be invited',
      );
    }

    const { invite, created } = await this.memberRepository.createInvite({
      accountId,
      inviteeUuid,
      inviterUuid: titularUuid,
      dailyLimit,
    });
    if (created) {
      await this.notify(
        inviteeUuid,
        'starbank.invite',
        `${invite.inviterName} te invita a usar «${invite.accountName}»`,
        `Cuenta compartida · límite diario: ${limitText(invite.dailyLimit)}`,
      );
    }
    return this.toInviteView(invite);
  }

  async listMyInvites(uuid: string): Promise<StarBankAccountInvite[]> {
    const records = await this.memberRepository.listPendingFor(uuid);
    return records.map((record) => this.toInviteView(record));
  }

  async accept(id: number, uuid: string): Promise<StarBankAccountInvite> {
    const invite = await this.memberRepository.accept(id, uuid);
    await this.notify(
      invite.inviterUuid,
      'starbank.invite.accepted',
      `${invite.inviteeName} ya usa «${invite.accountName}»`,
      `Límite diario: ${limitText(invite.dailyLimit)}`,
    );
    return this.toInviteView(invite);
  }

  async decline(id: number, uuid: string): Promise<StarBankAccountInvite> {
    const invite = await this.memberRepository.decline(id, uuid);
    await this.notify(
      invite.inviterUuid,
      'starbank.invite.declined',
      `${invite.inviteeName} ha rechazado usar «${invite.accountName}»`,
      '',
    );
    return this.toInviteView(invite);
  }

  // ==================== MEMBERS ====================

  /** Anyone linked to the account may see who uses it; only the Titular also sees open invitations. */
  async getSharing(
    accountId: number,
    callerUuid: string,
  ): Promise<StarBankAccountSharing> {
    const role = await this.memberRepository.roleOf(accountId, callerUuid);
    if (!role) {
      throw new ForbiddenError(
        ApiErrorCode.BANK_ACCOUNT_NOT_YOURS,
        'That account does not belong to you.',
      );
    }
    const members = await this.memberRepository.listMembers(accountId);
    const invites =
      role === 'TITULAR'
        ? await this.memberRepository.listPendingForAccount(accountId)
        : [];
    return {
      members: members.map(
        (member): StarBankAccountMember => ({
          name: member.name,
          memberAccountId: member.memberAccountId,
          role: member.role,
          isYou: member.uuid === callerUuid,
          dailyLimit: member.dailyLimit,
          spentToday: member.spentToday,
        }),
      ),
      invites: invites.map((record) => this.toInviteView(record)),
    };
  }

  private async memberUuidOrThrow(memberAccountId: number): Promise<string> {
    const uuid = await this.playerUuidByMainAccount(memberAccountId);
    if (!uuid) {
      throw new NotFoundError(
        ApiErrorCode.BANK_MEMBER_NOT_FOUND,
        'That player does not use the account',
      );
    }
    return uuid;
  }

  async setLimit(
    accountId: number,
    titularUuid: string,
    memberAccountId: number,
    dailyLimit: number | null,
  ): Promise<StarBankAccountSharing> {
    await this.assertTitular(accountId, titularUuid);
    const memberUuid = await this.memberUuidOrThrow(memberAccountId);
    if (
      !(await this.memberRepository.setLimit(accountId, memberUuid, dailyLimit))
    ) {
      throw new NotFoundError(
        ApiErrorCode.BANK_MEMBER_NOT_FOUND,
        'That player does not use the account',
      );
    }
    return await this.getSharing(accountId, titularUuid);
  }

  async remove(
    accountId: number,
    titularUuid: string,
    memberAccountId: number,
  ): Promise<StarBankAccountSharing> {
    await this.assertTitular(accountId, titularUuid);
    const memberUuid = await this.memberUuidOrThrow(memberAccountId);
    if (!(await this.memberRepository.remove(accountId, memberUuid))) {
      throw new NotFoundError(
        ApiErrorCode.BANK_MEMBER_NOT_FOUND,
        'That player does not use the account',
      );
    }
    return await this.getSharing(accountId, titularUuid);
  }
}
