/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { PersonRefEntity } from './PersonRefEntity';
export type GobiernoAnuncioEntity = {
    id: number;
    kind: string;
    title: string;
    body: string;
    /**
     * First paragraph of the body, derived (no stored column)
     */
    standfirst: string;
    /**
     * Related screen, derived from the kind and town
     */
    link?: string | null;
    town?: string | null;
    author: PersonRefEntity;
    pinned: boolean;
    audience: string;
    publishedAt: string;
    createdAt: string;
    updatedAt: string;
};

