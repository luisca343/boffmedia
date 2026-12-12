/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type AppendNoteCaptureDto = {
    /**
     * Server UUID (automatically added by middleware)
     */
    server?: string;
    /**
     * Note (the caller must be able to edit it) to append to
     */
    documentId: number;
};

