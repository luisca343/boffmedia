import { rotomGET, rotomAuthedGET, rotomAuthedGETOrThrow, rotomAuthedPOST, rotomAuthedPOSTOrThrow, rotomAuthedPATCHOrThrow } from "@/services/boffAPI";
import { CreateMisionesEventDto, MisionesEventEntity, QuestActionResult, SuccessResponse, UpdateMisionesEventDto, UploadNpcImageDto, UserQuestData } from '@boffmedia/shared';
import { QuestSystemData } from '@/types/misiones';

export class MisionesService {
  /**
   * Get all quests
   */
  static getAllQuests(force: number) {
    return rotomAuthedGET<QuestSystemData>(`/misiones?force=${force}`);
  }

  /**
   * Every quest the quest server knows (staff only, cached by the API). The event admin picks
   * from this list because it is the same list the API validates event quest ids against.
   */
  static getQuestCatalogue() {
    return rotomAuthedGETOrThrow<QuestSystemData>('/misiones');
  }

  /**
   * The signed-in player's own quests: the website's read of what the mod serves in game.
   * Needs a session linked to a Minecraft player (403 otherwise); 503 while the quest server is down.
   */
  static getMyQuests() {
    return rotomAuthedGETOrThrow<UserQuestData>('/misiones/me');
  }

  /**
   * Accepts, abandons or finishes one of the signed-in player's quests (the API relays it to the quest server;
   * the player comes from the session only). 422 MISIONES_PLAYER_OFFLINE when they are not in the server,
   * 409 when the action is refused, 422 when finish is not allowed, 404 for an unknown quest.
   */
  static questAction(questId: number, action: 'accept' | 'abandon' | 'finish') {
    return rotomAuthedPOSTOrThrow<QuestActionResult>(`/misiones/me/${questId}/${action}`, {});
  }

  /**
   * The event missions open right now (visible to this player).
   * The API checks the window at request time; the board checks it again against the clock.
   */
  static getOpenEvents() {
    return rotomAuthedGETOrThrow<MisionesEventEntity[]>('/misiones/events/open');
  }

  /** Every event, newest first. Staff only (WINGULL2_ADMIN); 403 for anyone else. */
  static listEvents() {
    return rotomAuthedGETOrThrow<MisionesEventEntity[]>('/misiones/events');
  }

  /** Creates an event (staff). 400 names the field; a quest already in an overlapping open event is a 400 too. */
  static createEvent(data: Omit<CreateMisionesEventDto, 'server'>) {
    return rotomAuthedPOSTOrThrow<MisionesEventEntity>('/misiones/events', data);
  }

  /** Replaces an event's fields and its whole quest set (staff). */
  static updateEvent(id: number, data: Omit<UpdateMisionesEventDto, 'server'>) {
    return rotomAuthedPATCHOrThrow<MisionesEventEntity>(`/misiones/events/${id}`, data);
  }

  /** Closes an event early (staff). */
  static closeEvent(id: number) {
    return rotomAuthedPOSTOrThrow<MisionesEventEntity>(`/misiones/events/${id}/close`, {});
  }

  /**
   * Upload custom NPC image
   */
  static uploadCustomNpcImage(data: UploadNpcImageDto) {
    return rotomAuthedPOST<SuccessResponse>('/misiones/images/upload', data);
  }

  /**
   * Get custom NPC render
   */
  static getCustomNpcRender(npcName: string) {
    return rotomGET<SuccessResponse>(`/misiones/images/render/${npcName}`);
  }

  /**
   * Get custom NPC image
   */
  static getCustomNpcImage(npcName: string) {
    return rotomGET<SuccessResponse>(`/misiones/images/${npcName}`);
  }

  /**
   * Force refresh quest cache
   */
  static refreshCache() {
    return rotomAuthedPOST<SuccessResponse>('/misiones/cache/refresh', {});
  }

  /**
   * Get quest cache status
   */
  static getCacheStatus() {
    return rotomAuthedGET<SuccessResponse>('/misiones/cache/status');
  }

  /**
   * Check if custom NPC render exists
   */
  static checkCustomNPCRender(npcName: string) {
    return rotomGET<SuccessResponse>(`/misiones/images/render/${npcName}`);
  }

  /**
   * Validate if user exists in quest system
   */
  static validateUser(uuid: string) {
    return rotomAuthedGET<{ exists: boolean }>(`/misiones/validate/user/${uuid}`);
  }

  /**
   * Get comprehensive system health status
   */
  static getHealth() {
    return rotomAuthedGET<SuccessResponse>('/misiones/health');
  }
}
