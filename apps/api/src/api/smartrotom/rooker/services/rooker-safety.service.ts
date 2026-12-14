import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  BlockRelation,
  RookerBlocksRepository,
} from '../repositories/rooker-blocks.repository';
import { institutionOfUuid } from '../institutions';

export interface RelationResult {
  viewerBlocked: boolean;
  viewerMuted: boolean;
}

/**
 * Mute and block (RF-61, RF-62). The actor always comes from the session. A mute is private
 * (the muted player is never told); a block also unfollows both ways and 403s the blocked
 * player's follow, reaction and reply. Institution accounts can be neither muted nor blocked:
 * they are the platform's official voice, so the routes answer 400 for them.
 */
@Injectable()
export class RookerSafetyService {
  constructor(private readonly blocks: RookerBlocksRepository) {}

  async block(actor: string, target: string): Promise<RelationResult> {
    await this.assertValidTarget(actor, target);
    await this.blocks.block(actor, target);
    return { viewerBlocked: true, viewerMuted: false };
  }

  async unblock(actor: string, target: string): Promise<RelationResult> {
    this.assertNotSelf(actor, target);
    await this.blocks.remove(actor, target, 'block');
    return this.result(actor, target);
  }

  async mute(actor: string, target: string): Promise<RelationResult> {
    await this.assertValidTarget(actor, target);
    await this.blocks.mute(actor, target);
    return this.result(actor, target);
  }

  async unmute(actor: string, target: string): Promise<RelationResult> {
    this.assertNotSelf(actor, target);
    await this.blocks.remove(actor, target, 'mute');
    return this.result(actor, target);
  }

  /** Whose trinos the viewer must not see (see RookerBlocksRepository.hiddenAuthorsFor). */
  hiddenAuthorsFor(viewer: string | undefined): Promise<string[]> {
    return this.blocks.hiddenAuthorsFor(viewer);
  }

  relationBetween(viewer: string, other: string): Promise<BlockRelation> {
    return this.blocks.relationBetween(viewer, other);
  }

  /**
   * 403 when either player blocked the other. Called before a follow, a reaction or a reply
   * lands on `owner`'s profile or trino. The actor is never told who blocked whom.
   */
  async assertNotBlocked(actor: string, owner: string): Promise<void> {
    if (actor === owner) return;
    const rel = await this.blocks.relationBetween(actor, owner);
    if (rel.viewerBlocked || rel.blockedYou) {
      throw new ForbiddenException('No puedes interactuar con este entrenador');
    }
  }

  private async result(actor: string, target: string): Promise<RelationResult> {
    const rel = await this.blocks.relationBetween(actor, target);
    return { viewerBlocked: rel.viewerBlocked, viewerMuted: rel.viewerMuted };
  }

  private assertNotSelf(actor: string, target: string): void {
    if (actor === target) {
      throw new BadRequestException(
        'No puedes silenciarte ni bloquearte a ti mismo',
      );
    }
  }

  private async assertValidTarget(
    actor: string,
    target: string,
  ): Promise<void> {
    this.assertNotSelf(actor, target);
    if (institutionOfUuid(target)) {
      throw new BadRequestException(
        'Las cuentas oficiales no se pueden silenciar ni bloquear',
      );
    }
    if (!(await this.blocks.userExists(target))) {
      throw new NotFoundException('Entrenador no encontrado');
    }
  }
}
