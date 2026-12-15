/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { WigglypopListingItemEntity } from './WigglypopListingItemEntity';
import type { WigglypopListingMonEntity } from './WigglypopListingMonEntity';
import type { WigglypopPersonRef } from './WigglypopPersonRef';
export type WigglypopPuestoItemEntity = {
    id: number;
    code: string;
    seller: WigglypopPersonRef;
    kind: string;
    format: string;
    title: string;
    note?: string | null;
    status: string;
    price: number;
    /**
     * The tasación. Never used to charge anybody.
     */
    value: number;
    escrow: boolean;
    views: number;
    /**
     * How many players have this listing on their watchlist
     */
    watchers: number;
    /**
     * Pending offers on this listing (status = pendiente)
     */
    offers: number;
    mons: Array<WigglypopListingMonEntity>;
    items: Array<WigglypopListingItemEntity>;
    startsAt?: string | null;
    endsAt?: string | null;
    currentBid: number;
    bids: number;
    minIncrement: number;
    buyNow?: number | null;
    wants?: Array<string> | null;
    tradePlus: boolean;
    soldAt?: string | null;
    soldFor?: number | null;
    soldOrderId?: number | null;
    createdAt: string;
    updatedAt: string;
    /**
     * Players with this listing saved.
     */
    saves: number;
    /**
     * What it sold for (vendido only).
     */
    soldPrice?: number | null;
};

