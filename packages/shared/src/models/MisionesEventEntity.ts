/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type MisionesEventEntity = {
    /**
     * Event id
     */
    id: number;
    /**
     * Event name
     */
    title: string;
    /**
     * What the event is about (may be empty)
     */
    description: string;
    opensAt: string;
    closesAt: string;
    /**
     * Closed early by staff
     */
    closed: boolean;
    /**
     * Quests marked while the event is open
     */
    questIds: Array<number>;
    createdAt: string;
};

