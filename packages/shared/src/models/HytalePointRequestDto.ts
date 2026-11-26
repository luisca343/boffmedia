/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type HytalePointRequestDto = {
    /**
     * Immutable engine ID returned by /engines
     */
    engine: string;
    /**
     * Signed Java long as decimal text. Never send a JavaScript number.
     */
    seed: string;
    'x': number;
    'z': number;
};
