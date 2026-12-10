import { BaseDto } from '@api/_utils/dto/base.dto';

/** What a player can do to one of their quests from the website. */
export enum QuestAction {
  ACCEPT = 'accept',
  ABANDON = 'abandon',
  FINISH = 'finish',
}

/**
 * Body of `POST me/:questId/:action`. It carries nothing of its own: the quest and the action are
 * in the path and the player is the session's. It exists so the `server` field the web http core
 * adds to every non-GET body (the MinecraftMiddleware tripwire) is accepted and stripped.
 */
export class QuestActionBodyDto extends BaseDto {}
