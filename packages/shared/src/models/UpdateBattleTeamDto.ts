/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type UpdateBattleTeamDto = {
    /**
     * Server UUID (automatically added by middleware)
     */
    server?: string;
    /**
     * Battle team UUID
     */
    uuid: string;
    /**
     * Battle team ID
     */
    id: number;
    /**
     * Updated name of the battle team
     */
    name?: string;
    /**
     * Updated description of the team
     */
    description?: string;
    /**
     * Team slot to update (0-5)
     */
    teamSlot: number;
    /**
     * Source Pokemon as {box, slot}; null clears the slot
     */
    pokemon?: Record<string, any>;
};

