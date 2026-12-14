/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type TaxiStatus = {
    /**
     * False when the player is not on the game server
     */
    online: boolean;
    /**
     * X coordinate; null when offline
     */
    'x': number | null;
    /**
     * Z coordinate; null when offline
     */
    'z': number | null;
    /**
     * Dimension id; null when offline
     */
    dimension: string | null;
    /**
     * True while the player is in a dungeon run; null when the game server does not say
     */
    inDungeonRun: boolean | null;
    /**
     * When the server read the position
     */
    readAt: string;
};

