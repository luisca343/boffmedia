/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type FurretQuizResultDto = {
    letter: FurretQuizResultDto.letter;
    /**
     * Result title (max 60).
     */
    title: string;
    /**
     * Result text (max 200).
     */
    text: string;
};
export namespace FurretQuizResultDto {
    export enum letter {
        A = 'a',
        B = 'b',
        C = 'c',
    }
}

