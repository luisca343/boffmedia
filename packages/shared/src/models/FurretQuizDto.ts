/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { FurretQuizQuestionDto } from './FurretQuizQuestionDto';
import type { FurretQuizResultDto } from './FurretQuizResultDto';
export type FurretQuizDto = {
    /**
     * Quiz title (max 80).
     */
    title: string;
    /**
     * Exactly 3.
     */
    questions: Array<FurretQuizQuestionDto>;
    /**
     * Exactly 3, letters a, b and c once each.
     */
    results: Array<FurretQuizResultDto>;
};

