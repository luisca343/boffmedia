/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type UpdateNpcSkinDto = {
    /**
     * Server UUID (automatically added by middleware)
     */
    server?: string;
    /**
     * NPC identifiers wearing this skin
     */
    npcs?: Array<string>;
    src?: number;
    face?: number;
    head?: number;
    body?: number;
    /**
     * Deprecated and ignored: the actor is taken from the session
     * @deprecated
     */
    actorUuid?: string;
};

