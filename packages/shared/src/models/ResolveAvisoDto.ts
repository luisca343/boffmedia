/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type ResolveAvisoDto = {
    /**
     * Server UUID (automatically added by middleware)
     */
    server?: string;
    action: ResolveAvisoDto.action;
    note?: string;
};
export namespace ResolveAvisoDto {
    export enum action {
        CONFIRM = 'confirm',
        DISCARD = 'discard',
    }
}

