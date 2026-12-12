/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type NoteVersion = {
    /**
     * Version ID
     */
    id: number;
    /**
     * Document ID this version belongs to
     */
    documentId: number;
    /**
     * Name the player gave the version. Null marks an automatic one; ':before-restore' marks the safety copy written before a restore (the client localises it)
     */
    label: string | null;
    /**
     * Full HTML content snapshot
     */
    content: string;
    /**
     * UUID of the author who produced this snapshot
     */
    authorUuid: string | null;
    /**
     * Name of the author, null when unknown
     */
    authorName: string | null;
    /**
     * Word count at snapshot time
     */
    words: number;
    createdAt: string;
};

