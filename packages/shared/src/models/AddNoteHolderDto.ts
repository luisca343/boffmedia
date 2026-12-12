/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type AddNoteHolderDto = {
    /**
     * Server UUID (automatically added by middleware)
     */
    server?: string;
    /**
     * Document ID
     */
    documentId: number;
    /**
     * UUID of the player the note is shared with (NOT the caller)
     */
    uuid: string;
    /**
     * What the player may do: editor edits, viewer only reads
     */
    role: AddNoteHolderDto.role;
};
export namespace AddNoteHolderDto {
    /**
     * What the player may do: editor edits, viewer only reads
     */
    export enum role {
        EDITOR = 'editor',
        VIEWER = 'viewer',
    }
}

