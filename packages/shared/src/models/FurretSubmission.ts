/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type FurretSubmission = {
    id: number;
    /**
     * Issue number
     */
    issue: number;
    kind: FurretSubmission.kind;
    /**
     * Minecraft username of the sender
     */
    username: string | null;
    imageUrl: string | null;
    text: string | null;
    reply: string | null;
    status: FurretSubmission.status;
    createdAt: string;
};
export namespace FurretSubmission {
    export enum kind {
        FOTO = 'foto',
        CARTA = 'carta',
    }
    export enum status {
        PENDING = 'pending',
        FINALIST = 'finalist',
        WINNER = 'winner',
        PUBLISHED = 'published',
        DROPPED = 'dropped',
    }
}

