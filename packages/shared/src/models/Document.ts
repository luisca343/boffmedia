/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { NoteTurn } from './NoteTurn';
export type Document = {
    /**
     * Document ID
     */
    id: number;
    /**
     * Document title
     */
    title: string;
    /**
     * Document content
     */
    content: string;
    /**
     * Document type
     */
    type: number;
    /**
     * Whether the note is publicly readable
     */
    public: boolean;
    /**
     * Whether the note is pinned
     */
    pinned: boolean;
    /**
     * Folder ID the document belongs to, or null
     */
    folderId: number | null;
    /**
     * Soft-delete timestamp; null means live
     */
    deletedAt: string | null;
    /**
     * Document creation date
     */
    createdAt: string;
    /**
     * Document last update date
     */
    updatedAt: string;
    /**
     * The caller's role on this note
     */
    role: Document.role;
    /**
     * Bumped on every title/content save; send it back as baseRevision
     */
    revision: number;
    /**
     * Public link token; only the owner receives it
     */
    publicToken: string | null;
    /**
     * Who holds the edit turn now; null when nobody does
     */
    turn: NoteTurn | null;
};
export namespace Document {
    /**
     * The caller's role on this note
     */
    export enum role {
        OWNER = 'owner',
        EDITOR = 'editor',
        VIEWER = 'viewer',
    }
}

