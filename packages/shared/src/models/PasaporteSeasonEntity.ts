/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { PasaporteLadderRungEntity } from './PasaporteLadderRungEntity';
import type { PasaporteRankingRowEntity } from './PasaporteRankingRowEntity';
import type { PasaporteSeasonBattleEntity } from './PasaporteSeasonBattleEntity';
import type { PasaporteSeasonInfoEntity } from './PasaporteSeasonInfoEntity';
import type { PasaporteStandingEntity } from './PasaporteStandingEntity';
export type PasaporteSeasonEntity = {
    /**
     * Null between cycles — the standing is then zeroed, not an error.
     */
    season?: PasaporteSeasonInfoEntity | null;
    standing: PasaporteStandingEntity;
    /**
     * Shipped so the client never duplicates the ladder definition.
     */
    ladder: Array<PasaporteLadderRungEntity>;
    /**
     * The trainer’s battles this season, newest first, capped at 100.
     */
    battles: Array<PasaporteSeasonBattleEntity>;
    /**
     * Server-wide season board window: top 8, plus the trainer and one neighbour each side when outside the top 8. No uuids.
     */
    ranking: Array<PasaporteRankingRowEntity>;
};

