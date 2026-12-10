import {
  Injectable,
  Logger,
  ServiceUnavailableException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { wingullHttp } from '@/api/_utils/http/wingull-http';
import {
  ConflictError,
  DomainError,
  NotFoundError,
  ValidationError,
} from '@/common/errors/domain-error';
import { ApiErrorCode, userError } from '@/common/errors/user-error';
import { QuestAction } from '../dto/quest-action.dto';
import {
  QUEST_ACTION_STATUSES,
  QuestActionResult,
} from '../entities/quest-action-result.entity';

/** teras route per website action. */
const TERAS_ROUTE: Record<QuestAction, string> = {
  [QuestAction.ACCEPT]: 'start',
  [QuestAction.ABANDON]: 'stop',
  [QuestAction.FINISH]: 'finish',
};

/**
 * Relays a player's accept / abandon / finish to the game server. The player is always the
 * session's uuid, handed in by the controller; teras decides everything else (online, acceptable,
 * Instant completion, objectives met). Nothing is stored here and nothing is cached: `GET me`
 * reads the player's quests live, so the next read already shows the change.
 *
 * teras answers `{ ok:false, error:<code>, message:<prose> }`. Only `error` is branched on; the
 * prose is for logs and never reaches the player, and the upstream host never does either.
 */
@Injectable()
export class QuestActionsService {
  private readonly logger = new Logger(QuestActionsService.name);
  private readonly baseUrl: string | undefined;

  constructor(private readonly configService: ConfigService) {
    // No fallback address: unset means the game server is not configured, and the player gets
    // the generic 503. (quest.repository.ts still carries its own hard-coded fallback; that is
    // pre-existing and out of this slice.)
    this.baseUrl = this.configService.get<string>('WINGULL_API') || undefined;
    if (!this.baseUrl) {
      this.logger.error(
        'WINGULL_API is not set: quest actions will answer 503 until it is',
      );
    }
  }

  async run(
    uuid: string,
    questId: number,
    action: QuestAction,
  ): Promise<QuestActionResult> {
    if (!uuid || uuid.trim() === '') {
      throw new ValidationError(
        ApiErrorCode.MISIONES_ACTION_INVALID,
        'UUID is required',
      );
    }

    if (!this.baseUrl) {
      throw this.unavailable();
    }

    let data: any;
    try {
      const response = await wingullHttp.post(
        `${this.baseUrl}/quests/${TERAS_ROUTE[action]}`,
        { uuid, questId },
        {
          timeout: 10000,
          headers: {
            'Content-Type': 'application/json',
            'User-Agent': 'FicusLabs-QuestService/1.0',
          },
        },
      );
      data = response.data;
    } catch (error: any) {
      throw this.mapFailure(error, uuid, questId, action);
    }

    const status = data?.status;
    if (
      data?.ok !== true ||
      !Number.isInteger(data?.questId) ||
      !QUEST_ACTION_STATUSES.includes(status)
    ) {
      this.logger.error(
        `Unexpected teras answer to ${action} of quest ${questId} for ${uuid}`,
      );
      throw this.unavailable();
    }
    return { questId: data.questId, status };
  }

  private mapFailure(
    error: any,
    uuid: string,
    questId: number,
    action: QuestAction,
  ): DomainError | UnprocessableEntityException | ServiceUnavailableException {
    const httpStatus: number | undefined = error?.response?.status;
    const code: unknown = error?.response?.data?.error;
    const prose: unknown = error?.response?.data?.message;
    this.logger.warn(
      `teras refused ${action} of quest ${questId} for ${uuid}: ${httpStatus ?? 'no response'} ${String(code ?? '')} ${String(prose ?? error?.code ?? '')}`,
    );

    switch (code) {
      case 'player_offline':
        return new UnprocessableEntityException(
          userError(
            ApiErrorCode.MISIONES_PLAYER_OFFLINE,
            'Player is not online',
          ),
        );
      case 'unknown_quest':
        return new NotFoundError(
          ApiErrorCode.MISIONES_QUEST_NOT_FOUND,
          'Quest not found',
        );
      case 'bad_request':
        return new ValidationError(
          ApiErrorCode.MISIONES_ACTION_INVALID,
          'Invalid quest action',
        );
      case 'already_active':
      case 'cannot_accept':
      case 'not_active':
        return new ConflictError(
          ApiErrorCode.MISIONES_ACTION_REFUSED,
          'Quest action refused',
        );
      case 'completion_not_instant':
      case 'objectives_not_met':
        return new UnprocessableEntityException(
          userError(
            ApiErrorCode.MISIONES_FINISH_NOT_ALLOWED,
            'Quest cannot be finished from here',
          ),
        );
      default:
        // unauthorized, method_not_allowed, server_busy, quests_unavailable,
        // internal_error, a transport failure or a code we do not know.
        return this.unavailable();
    }
  }

  private unavailable(): ServiceUnavailableException {
    return new ServiceUnavailableException({
      message: 'Quest server unavailable',
      userMessage:
        'El servidor de misiones no responde ahora mismo. Inténtalo de nuevo en un momento.',
    });
  }
}
