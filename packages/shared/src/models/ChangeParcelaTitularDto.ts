/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type ChangeParcelaTitularDto = {
    /**
     * Server UUID (automatically added by middleware)
     */
    server?: string;
    action: ChangeParcelaTitularDto.action;
    /**
     * The new owner; required for reassign, ignored otherwise
     */
    ownerUuid?: string;
    /**
     * Written reason, kept as the history reason; at least 10 characters to seize
     */
    reason?: string;
    /**
     * Deprecated: the officer is taken from the session; a value here must match it
     * @deprecated
     */
    actorUuid?: string;
};
export namespace ChangeParcelaTitularDto {
    export enum action {
        REASSIGN = 'reassign',
        FREE = 'free',
        SEIZE = 'seize',
    }
}

