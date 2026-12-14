/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type SendMegafoniaDto = {
    /**
     * Server UUID (automatically added by middleware)
     */
    server?: string;
    speaker: string;
    text: string;
    /**
     * Deprecated and ignored: the sender is taken from the session
     * @deprecated
     */
    byUuid?: string;
};

