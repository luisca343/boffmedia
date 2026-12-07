/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type AssignmentAdminDto = {
    id: number;
    configId: number;
    /**
     * BoffMedia User ID if linked
     */
    boffmediaUserId: number | null;
    /**
     * The player's Boffmedia username (from the account the assignment is keyed to). 'Anonymous' if the account was removed.
     */
    displayName: string;
    mcUuid: string | null;
    /**
     * True while the seed is still under seal (config not yet published). The admin table shows a lock; the seed field is withheld until it flips false.
     */
    seedSealed: boolean;
    /**
     * Only present if config.status === published
     */
    seed: number;
    status: Record<string, any>;
    outputSha512: string;
    logBlobSha512: string;
    claimedAt: string;
    patchedAt: string;
    verifiedAt: string;
    createdAt: string;
    updatedAt: string;
};

