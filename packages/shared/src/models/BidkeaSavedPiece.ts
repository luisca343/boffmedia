/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { BidkeaPieceSize } from './BidkeaPieceSize';
export type BidkeaSavedPiece = {
    slug: string;
    name: string;
    description: string;
    room: BidkeaSavedPiece.room;
    /**
     * Price in StarBank coins
     */
    price: number;
    size: BidkeaPieceSize;
    /**
     * Article code
     */
    code: string;
    /**
     * Catalogue order, ascending
     */
    order: number;
    /**
     * Single block or multi-block skin
     */
    skinType: BidkeaSavedPiece.skinType;
    /**
     * False when the piece was taken off sale after it was saved: shown dimmed, cannot be bought
     */
    active: boolean;
    /**
     * ISO instant the player saved it
     */
    savedAt: string;
};
export namespace BidkeaSavedPiece {
    export enum room {
        SALON = 'salon',
        DORMITORIO = 'dormitorio',
        COMEDOR = 'comedor',
        LUZ = 'luz',
        DECO = 'deco',
        MUSICA = 'musica',
        TALLER = 'taller',
        ENTRADA = 'entrada',
    }
    /**
     * Single block or multi-block skin
     */
    export enum skinType {
        BLOCK = 'block',
        BLOCK_MULTI = 'block_multi',
    }
}

