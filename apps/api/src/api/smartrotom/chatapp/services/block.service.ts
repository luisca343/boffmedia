import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  CHAT_BLOCK_REPOSITORY_TOKEN,
  CHAT_USER_REPOSITORY_TOKEN,
} from '@api/_utils/repositories/interfaces/chatapp.repository.token';
import { ApiErrorCode } from '@/common/errors/error-codes.generated';
import { IBlockRepository } from '../repositories/interfaces/chat-block.repository.interface';
import { IUserRepository } from '../repositories/interfaces/chat-user.repository.interface';
import { BlockedPlayer } from '../dto/block.dto';

/**
 * Player blocks. A block stops the blocked player from opening a DM with the
 * blocker, writing in an existing DM and adding the blocker to a group. It does
 * not hide presence or group messages (plan Q6).
 */
@Injectable()
export class BlockService {
  constructor(
    @Inject(CHAT_BLOCK_REPOSITORY_TOKEN)
    private readonly blockRepository: IBlockRepository,
    @Inject(CHAT_USER_REPOSITORY_TOKEN)
    private readonly userRepository: IUserRepository,
  ) {}

  async list(blockerUuid: string): Promise<BlockedPlayer[]> {
    return this.blockRepository.findBlockedBy(blockerUuid);
  }

  async block(blockerUuid: string, targetUuid: string): Promise<void> {
    if (blockerUuid === targetUuid) {
      throw new BadRequestException('You cannot block yourself');
    }
    const target = await this.userRepository.findUserByUuid(targetUuid);
    if (!target) {
      throw new NotFoundException({
        message: 'Player not found',
        code: ApiErrorCode.CHAT_NOT_FOUND,
        userMessage: 'No se encontró a este jugador.',
      });
    }
    await this.blockRepository.putBlock(blockerUuid, targetUuid);
  }

  async unblock(blockerUuid: string, targetUuid: string): Promise<void> {
    await this.blockRepository.deleteBlock(blockerUuid, targetUuid);
  }

  isBlockedEitherWay(a: string, b: string): Promise<boolean> {
    return this.blockRepository.isBlockedEitherWay(a, b);
  }

  /**
   * 403 CHAT_BLOCKED when `actor` and any of `others` are blocked either way.
   * The answer never says who blocked whom.
   */
  async assertNotBlocked(actor: string, others: string[]): Promise<void> {
    const peers = others.filter((uuid) => uuid !== actor);
    if (await this.blockRepository.isAnyBlockedEitherWay(actor, peers)) {
      throw new ForbiddenException({
        message: 'A block exists between these players',
        code: ApiErrorCode.CHAT_BLOCKED,
        userMessage: 'No puedes escribir a este jugador.',
      });
    }
  }
}
