/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type GrantRoleDto = {
    /**
     * Server UUID (automatically added by middleware)
     */
    server?: string;
    role: GrantRoleDto.role;
    actorUuid?: string;
};
export namespace GrantRoleDto {
    export enum role {
        WINGULL2_GOBIERNO = 'WINGULL2_GOBIERNO',
        WINGULL2_AGENTE = 'WINGULL2_AGENTE',
        WINGULL2_INSPECTOR = 'WINGULL2_INSPECTOR',
        WINGULL2_ALCALDE = 'WINGULL2_ALCALDE',
    }
}

