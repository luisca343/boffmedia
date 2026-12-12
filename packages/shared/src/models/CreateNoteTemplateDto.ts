/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type CreateNoteTemplateDto = {
    /**
     * Server UUID (automatically added by middleware)
     */
    server?: string;
    /**
     * Template name
     */
    name: string;
    /**
     * Note (held by the caller, any role) the template is copied from
     */
    noteId: number;
};

