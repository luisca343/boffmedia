/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type FurretQuizQuestionDto = {
    /**
     * Question text (max 120).
     */
    text: string;
    /**
     * Exactly 3 options (a, b, c in order), each max 60.
     */
    options: Array<string>;
};

