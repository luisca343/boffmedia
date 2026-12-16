/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type ReplyQuote = {
    /**
     * ID of the quoted message
     */
    id: number;
    /**
     * Sender UUID of the quoted message
     */
    senderUuid?: string;
    /**
     * Type of the quoted message
     */
    type?: string | null;
    /**
     * First 300 characters of the quoted content
     */
    excerpt?: string;
    /**
     * True when the quoted message was deleted
     */
    deleted?: boolean;
};

