/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type NoteTurn = {
    /**
     * Who is editing right now
     */
    name: string;
    /**
     * When the turn lapses unless a heartbeat renews it
     */
    expiresAt: string;
    /**
     * True when the caller holds the turn
     */
    mine: boolean;
};

