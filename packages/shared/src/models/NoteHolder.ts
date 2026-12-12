/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type NoteHolder = {
    /**
     * Player uuid (used to share, never shown)
     */
    uuid: string;
    /**
     * Player name
     */
    name: string;
    /**
     * What this person may do with the note
     */
    role: NoteHolder.role;
};
export namespace NoteHolder {
    /**
     * What this person may do with the note
     */
    export enum role {
        OWNER = 'owner',
        EDITOR = 'editor',
        VIEWER = 'viewer',
    }
}

