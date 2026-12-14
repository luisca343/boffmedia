/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type UpdateArticuloDto = {
    /**
     * Server UUID (automatically added by middleware)
     */
    server?: string;
    name?: string;
    text?: string;
    /**
     * null or empty clears the sanction
     */
    sanction?: string | null;
};

