/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type PackVersionEntity = {
    id: string;
    packId: string;
    name: string;
    minecraft?: string | null;
    loader?: string | null;
    loaderVersion?: string | null;
    fileCount: number;
    worldCount: number;
    emulatorKind?: PackVersionEntity.emulatorKind | null;
    published: boolean;
    notes?: string | null;
    /**
     * What changed in this version, for players.
     */
    changelog?: string | null;
    createdAt: string;
};
export namespace PackVersionEntity {
    export enum emulatorKind {
        MGBA = 'mgba',
        MELONDS = 'melonds',
    }
}

