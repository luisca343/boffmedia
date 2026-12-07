/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { PackServerEntity } from './PackServerEntity';
export type AdminPackEntity = {
    id: string;
    slug: string;
    name: string;
    /**
     * Resuelto: NULL en BD → minecraft
     */
    gameType: AdminPackEntity.gameType;
    summary?: string | null;
    iconUrl?: string | null;
    description?: string | null;
    gallery?: Array<Record<string, any>> | null;
    accessKind: string;
    server?: PackServerEntity | null;
    archived: boolean;
    hasPassword: boolean;
    aclCount: number;
    versionCount: number;
    latestVersionId?: string | null;
    createdAt: string;
    updatedAt: string;
};
export namespace AdminPackEntity {
    /**
     * Resuelto: NULL en BD → minecraft
     */
    export enum gameType {
        MINECRAFT = 'minecraft',
        EMULATOR = 'emulator',
        ZOMBOID = 'zomboid',
        STARDEW = 'stardew',
    }
}

