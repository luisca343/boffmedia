/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { PersonRefEntity } from './PersonRefEntity';
export type GobiernoAvisoEntity = {
    id: number;
    code: string;
    buscadoId: number;
    buscadoCode: string;
    /**
     * Reserved when the viewer is the wanted person
     */
    reporter: PersonRefEntity;
    place: string;
    text: string;
    status: GobiernoAvisoEntity.status;
    resolvedBy?: PersonRefEntity | null;
    resolution?: string | null;
    createdAt: string;
    updatedAt: string;
};
export namespace GobiernoAvisoEntity {
    export enum status {
        PENDING = 'pending',
        CONFIRMED = 'confirmed',
        DISCARDED = 'discarded',
    }
}

