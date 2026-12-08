/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { FurretPoster } from './FurretPoster';
import type { FurretPublicSubmission } from './FurretPublicSubmission';
import type { FurretQuiz } from './FurretQuiz';
export type FurretIssue = {
    /**
     * Issue number
     */
    issue: number;
    /**
     * Whether the issue has a poll (question + 2 options or more)
     */
    hasPoll: boolean;
    /**
     * Poll question
     */
    question: string | null;
    /**
     * Poll options, in vote-index order
     */
    options: Array<string>;
    /**
     * Staff open/closed toggle
     */
    open: boolean;
    /**
     * When voting closes
     */
    closesAt: string | null;
    /**
     * Effective state: poll exists and is toggled off or past its close time
     */
    closed: boolean;
    /**
     * At least one vote exists: question and options cannot change
     */
    locked: boolean;
    /**
     * Votes per option, same order as options (never voter ids)
     */
    counts: Array<number>;
    /**
     * Total votes
     */
    total: number;
    /**
     * The caller's chosen option index, null when none or anonymous
     */
    myVote: number | null;
    /**
     * The issue's breve title (server notice)
     */
    briefTitle: string | null;
    /**
     * The issue's breve «when» label
     */
    briefWhen: string | null;
    /**
     * The issue's central poster, null when staff set none
     */
    poster: FurretPoster | null;
    /**
     * The issue's quiz, null when staff set none
     */
    quiz: FurretQuiz | null;
    /**
     * The issue's winning reader photo, null when staff picked none
     */
    winnerPhoto: FurretPublicSubmission | null;
    /**
     * Finalist reader photos (max 2)
     */
    finalistPhotos: Array<FurretPublicSubmission>;
    /**
     * Published letters with Furret's reply (max 2)
     */
    letters: Array<FurretPublicSubmission>;
};

