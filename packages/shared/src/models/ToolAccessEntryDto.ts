/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type ToolAccessEntryDto = {
    toolId: string;
    parentId: string | null;
    /**
     * The tool's own state (override or catalog default).
     */
    state: ToolAccessEntryDto.state;
    defaultState: ToolAccessEntryDto.defaultState;
    /**
     * True while an override row exists.
     */
    overridden: boolean;
    /**
     * Most restrictive state along the parent chain.
     */
    effectiveState: ToolAccessEntryDto.effectiveState;
};
export namespace ToolAccessEntryDto {
    /**
     * The tool's own state (override or catalog default).
     */
    export enum state {
        ENABLED = 'enabled',
        STAFF = 'staff',
        DISABLED = 'disabled',
    }
    export enum defaultState {
        ENABLED = 'enabled',
        STAFF = 'staff',
        DISABLED = 'disabled',
    }
    /**
     * Most restrictive state along the parent chain.
     */
    export enum effectiveState {
        ENABLED = 'enabled',
        STAFF = 'staff',
        DISABLED = 'disabled',
    }
}

