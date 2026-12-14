/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type CreateArticuloDto = {
    /**
     * Server UUID (automatically added by middleware)
     */
    server?: string;
    /**
     * Title the article belongs to
     */
    titleNumber: number;
    /**
     * Required when the title is new; when it already exists it must match the stored name
     */
    titleName?: string;
    /**
     * Unique article number
     */
    number: string;
    name: string;
    text: string;
    sanction?: string | null;
};

