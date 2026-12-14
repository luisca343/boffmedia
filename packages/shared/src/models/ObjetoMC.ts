/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type ObjetoMC = {
    /**
     * Minecraft item id
     */
    id: string;
    /**
     * How many to grant
     */
    cantidad: number;
    /**
     * Present only for skinned items: `id` is then just the carrier item and the mod stamps this Armourer's Workshop skin on it. Absent for every other source.
     */
    skin?: Record<string, any>;
    /**
     * Display name for the stack. Omitted when not set.
     */
    name?: string;
};

