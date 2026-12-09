/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type UpdateMisionesEventDto = {
    /**
     * Server UUID (automatically added by middleware)
     */
    server?: string;
    /**
     * Event name, trimmed, 1-80 characters
     */
    title: string;
    /**
     * What the event is about, 0-500 characters
     */
    description?: string;
    /**
     * When the event opens (ISO 8601)
     */
    opensAt: string;
    /**
     * When the event closes (ISO 8601), after opensAt
     */
    closesAt: string;
    /**
     * Quest ids marked while the event is open; known to the quest server, none in another live event with overlapping dates
     */
    questIds: Array<number>;
};

