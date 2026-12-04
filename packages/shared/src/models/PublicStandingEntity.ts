/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type PublicStandingEntity = {
    /**
     * Global leaderboard position (1-based), or null when the user has not earned anything yet and is not on the board.
     */
    rank: number | null;
    /**
     * Players on the global board (the denominator of `rank`).
     */
    totalRanked: number;
    totalPoints: number;
    achievementPoints: number;
    medalPoints: number;
    achievementCount: number;
    medalCount: number;
};

