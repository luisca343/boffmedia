/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type ChatMember = {
    /**
     * Member UUID
     */
    uuid: string;
    /**
     * Member username
     */
    username?: string;
    /**
     * Role in the chat; only groups (type 3) have admins
     */
    role?: ChatMember.role;
};
export namespace ChatMember {
    /**
     * Role in the chat; only groups (type 3) have admins
     */
    export enum role {
        MEMBER = 'member',
        ADMIN = 'admin',
    }
}

