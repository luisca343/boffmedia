/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { FurretPosterDto } from './FurretPosterDto';
import type { FurretQuizDto } from './FurretQuizDto';
export type UpdateFurretIssueDto = {
    /**
     * Server UUID (automatically added by middleware)
     */
    server?: string;
    /**
     * Poll question (max 160). null or empty clears it.
     */
    question?: string | null;
    /**
     * Poll options, 2 to 4, each max 60. null clears them.
     */
    options?: Array<string> | null;
    /**
     * When voting closes (ISO date-time). null = no close time.
     */
    closesAt?: string | null;
    /**
     * Whether the poll is open for votes.
     */
    open?: boolean;
    /**
     * Breve title (max 48). null or empty clears it.
     */
    briefTitle?: string | null;
    /**
     * Breve «when» label (max 14). null or empty clears it.
     */
    briefWhen?: string | null;
    /**
     * Central poster. null clears it; omitted keeps it.
     */
    poster?: FurretPosterDto | null;
    /**
     * Quiz: 3 questions x 3 options + 3 results. null clears it; omitted keeps it.
     */
    quiz?: FurretQuizDto | null;
};

