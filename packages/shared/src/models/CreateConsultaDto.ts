/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type CreateConsultaDto = {
    /**
     * Server UUID (automatically added by middleware)
     */
    server?: string;
    question: string;
    /**
     * Why it is being asked (20-2000 characters)
     */
    context: string;
    /**
     * Exactly three distinct options (case-insensitive), 1-80 each
     */
    options: Array<string>;
    /**
     * Close time; must be in the future
     */
    expiresAt: string;
};

