/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { FurretQuizQuestion } from './FurretQuizQuestion';
import type { FurretQuizResult } from './FurretQuizResult';
export type FurretQuiz = {
    title: string;
    /**
     * Exactly 3
     */
    questions: Array<FurretQuizQuestion>;
    /**
     * Exactly 3, letters a, b and c once each
     */
    results: Array<FurretQuizResult>;
};

