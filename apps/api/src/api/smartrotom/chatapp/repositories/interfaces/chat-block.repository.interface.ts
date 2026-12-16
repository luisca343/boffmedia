import type { BlockedPlayerRow } from '../chat-block.repository';

export interface IBlockRepository {
  findBlockedBy(blockerUuid: string): Promise<BlockedPlayerRow[]>;
  putBlock(blockerUuid: string, blockedUuid: string): Promise<void>;
  deleteBlock(blockerUuid: string, blockedUuid: string): Promise<void>;
  isBlockedEitherWay(a: string, b: string): Promise<boolean>;
  isAnyBlockedEitherWay(actor: string, others: string[]): Promise<boolean>;
}
