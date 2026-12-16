/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { MessageReaction } from './MessageReaction';
export type RotomMessage = {
    /**
     * Message ID
     */
    id: number;
    /**
     * Message text content
     */
    text: string;
    /**
     * Message creation date
     */
    date: string;
    /**
     * Sender UUID
     */
    uuid: string;
    /**
     * Message type
     */
    type: string;
    /**
     * Reactions on this message (history pages)
     */
    reactions?: Array<MessageReaction>;
    /**
     * Delivery status of the message (for the sender)
     */
    status?: RotomMessage.status;
    /**
     * UUIDs of the other members who have read this message
     */
    readBy?: Array<string>;
};
export namespace RotomMessage {
    /**
     * Delivery status of the message (for the sender)
     */
    export enum status {
        SENT = 'sent',
        DELIVERED = 'delivered',
        READ = 'read',
    }
}

