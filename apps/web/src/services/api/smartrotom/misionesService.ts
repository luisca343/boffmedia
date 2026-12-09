import { rotomGET, rotomAuthedGETOrThrow, rotomAuthedPOST } from "@/services/boffAPI";
import { SuccessResponse, UploadNpcImageDto, UserQuestData } from '@boffmedia/shared';
import { QuestSystemData } from '@/types/misiones';

export class MisionesService {
  /**
   * Get all quests
   */
  static getAllQuests(force: number) {
    return rotomGET<QuestSystemData>(`/misiones?force=${force}`);
  }

  /**
   * The signed-in player's own quests: the website's read of what the mod serves in game.
   * Needs a session linked to a Minecraft player (403 otherwise); 503 while the quest server is down.
   */
  static getMyQuests() {
    return rotomAuthedGETOrThrow<UserQuestData>('/misiones/me');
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
    return rotomGET<SuccessResponse>('/misiones/cache/status');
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
    return rotomGET<{ exists: boolean }>(`/misiones/validate/user/${uuid}`);
  }

  /**
   * Get comprehensive system health status
   */
  static getHealth() {
    return rotomGET<SuccessResponse>('/misiones/health');
  }
}
