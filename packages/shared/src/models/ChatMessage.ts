/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { MeetAnswers } from './MeetAnswers';
import type { MessageReaction } from './MessageReaction';
import type { ReplyQuote } from './ReplyQuote';
export type ChatMessage = {
    /**
     * Message ID
     */
    id: number;
    /**
     * Message content
     */
    content: string;
    /**
     * Message creation date
     */
    createdAt: string;
    /**
     * Sender UUID
     */
    uuid?: string;
    /**
     * Message type
     */
    type?: string;
    /**
     * When the author last edited the message; null if never
     */
    editedAt?: string | null;
    /**
     * Quoted original when this message is a reply; null otherwise
     */
    replyTo?: ReplyQuote | null;
    /**
     * Reactions on this message
     */
    reactions?: Array<MessageReaction>;
    /**
     * Delivery status of the message (for the sender)
     */
    status?: ChatMessage.status;
    /**
     * UUIDs of the other members who have read this message
     */
    readBy?: Array<string>;
    /**
     * Answers of a Quedada (type meet) message; absent otherwise
     */
    answers?: MeetAnswers;
};
export namespace ChatMessage {
    /**
     * Delivery status of the message (for the sender)
     */
    export enum status {
        SENT = 'sent',
        DELIVERED = 'delivered',
        READ = 'read',
    }
}

