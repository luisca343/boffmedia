import { rotomAuthedGET, rotomAuthedPOST, rotomAuthedPOSTOrThrow, rotomGET } from '@/services/boffAPI';
import type {
  PlayGameDto,
  ClaimRewardsDto,
  EndGameDto,
  MineReward,
  EnergyStatus,
  GameStartResponse,
  GameEndResponse,
  DropRates,
  PlayerHistory,
  RankingEntry,
  UnclaimedItem,
  ClaimResponse,
  PlayerStatistics,
} from '@boffmedia/shared';

/** Paging of the history endpoint: numbers only, never personal data. Both omitted = the whole history. */
export interface HistoryPageParams {
  limit?: number
  before?: number
}

export class MinaService {
  // ==================== ENERGY OPERATIONS ====================
  
  /**
   * Get energy status for a player
   */
  static getPlayerEnergy(uuid: string) {
    return rotomAuthedGET<EnergyStatus>(`/mine/energy/${uuid}`);
  }

  // ==================== GAME OPERATIONS ====================
  
  /**
   * Start a new mining game
   */
  static playGame(data: PlayGameDto) {
    // Authed (the route reads the player from the Bearer) and NON-throwing on purpose:
    // the dig screen reads the envelope to tell "no energy" (400 or 200 {error}) from a failure.
    return rotomAuthedPOST<GameStartResponse>('/mine/play', data);
  }
  
  /**
   * End a mining game and submit rewards
   */
  static endGame(data: EndGameDto) {
    // OrThrow: ApiError.statusCode tells the caller a 409 (haul already saved) from a real failure.
    return rotomAuthedPOSTOrThrow<GameEndResponse>('/mine/endgame', data);
  }

  // ==================== REWARD OPERATIONS ====================
  
  /**
   * Get all available rewards
   */
  static getAllRewards() {
    return rotomGET<MineReward[]>('/mine/rewards');
  }
  
  /**
   * Get reward drop rates
   */
  static getRewardDropRates() {
    return rotomGET<DropRates>('/mine/rewards/droprates');
  }

  // ==================== PLAYER OPERATIONS ====================
  
  /**
   * Get game history for a player
   */
  static getPlayerHistory(uuid: string, page?: HistoryPageParams) {
    const query = new URLSearchParams()
    if (page?.limit !== undefined) query.set('limit', String(page.limit))
    if (page?.before !== undefined) query.set('before', String(page.before))
    const qs = query.toString()
    return rotomAuthedGET<Record<string, PlayerHistory[]>>(`/mine/history/${uuid}${qs ? `?${qs}` : ''}`);
  }
  
  /**
   * Get player rankings
   */
  static getPlayerRanking() {
    return rotomGET<RankingEntry[]>('/mine/ranking');
  }
  
  /**
   * Get specific player rank
   */
  static getPlayerRank(uuid: string) {
    return rotomGET<{ rank: number; totalValue: number }>(`/mine/rank/${uuid}`);
  }
  
  /**
   * Get unclaimed rewards for a player
   */
  static getUnclaimedRewards(uuid: string) {
    return rotomAuthedGET<UnclaimedItem[]>(`/mine/unclaimed/${uuid}`);
  }
  
  /**
   * Claim all unclaimed rewards for a player
   */
  static claimRewards(data: ClaimRewardsDto) {
    // OrThrow: rotomPOST resolves {success:false} on an HTTP error, so a plain
    // truthiness check treats a failed claim as a successful one.
    return rotomAuthedPOSTOrThrow<ClaimResponse>('/mine/claim', data);
  }
  
  /**
   * Get player statistics
   */
  static getPlayerStatistics(uuid: string) {
    return rotomGET<PlayerStatistics>(`/mine/stats/${uuid}`);
  }

  // ==================== VALIDATION OPERATIONS ====================
  
  /**
   * Validate if player exists
   */
  static validatePlayer(uuid: string) {
    return rotomGET<{ exists: boolean }>(`/mine/validate/player/${uuid}`);
  }
}
