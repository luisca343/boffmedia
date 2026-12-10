/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type QuestActionResult = {
    /**
     * Quest id the action ran on
     */
    questId: number;
    /**
     * The quest's status for this player after the action
     */
    status: QuestActionResult.status;
};
export namespace QuestActionResult {
    /**
     * The quest's status for this player after the action
     */
    export enum status {
        ACTIVE = 'ACTIVE',
        COMPLETED = 'COMPLETED',
        AVAILABLE = 'AVAILABLE',
        NOT_STARTED = 'NOT_STARTED',
    }
}

