/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { EventoWeightsDto } from './EventoWeightsDto';
import type { PersonRefEntity } from './PersonRefEntity';
export type GobiernoEventoEntity = {
    id: number;
    code: string;
    type: GobiernoEventoEntity.type;
    status: string;
    title: string;
    brief?: string | null;
    prize?: string | null;
    crew?: string | null;
    buildClosedAt?: string | null;
    ratingOpensAt?: string | null;
    ratingClosesAt?: string | null;
    winnerTown?: string | null;
    zone?: string | null;
    coordsX?: number | null;
    coordsZ?: number | null;
    radius?: number | null;
    opensAt?: string | null;
    closesAt?: string | null;
    rules?: string | null;
    weights?: EventoWeightsDto | null;
    createdBy: PersonRefEntity;
    createdAt: string;
    updatedAt: string;
};
export namespace GobiernoEventoEntity {
    export enum type {
        CONSTRUCCION = 'construccion',
        CAZA = 'caza',
    }
}

