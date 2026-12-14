/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { PersonRefEntity } from './PersonRefEntity';
export type GobiernoNotaEntity = {
    id: number;
    caseKind: string;
    caseId: number;
    author: PersonRefEntity;
    /**
     * True when the author is the case's citizen (information added), false for an officer's diligencia
     */
    byCitizen: boolean;
    text: string;
    createdAt: string;
};

