/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { BidkeaPieceSize } from './BidkeaPieceSize';
export type BidkeaPiece = {
    slug: string;
    name: string;
    description: string;
    room: BidkeaPiece.room;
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
    skinType: BidkeaPiece.skinType;
};
export namespace BidkeaPiece {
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

