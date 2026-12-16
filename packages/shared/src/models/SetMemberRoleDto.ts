/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type SetMemberRoleDto = {
    /**
     * Server UUID (automatically added by middleware)
     */
    server?: string;
    /**
     * Role to give the member
     */
    role: SetMemberRoleDto.role;
};
export namespace SetMemberRoleDto {
    /**
     * Role to give the member
     */
    export enum role {
        MEMBER = 'member',
        ADMIN = 'admin',
    }
}

