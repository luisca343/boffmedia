/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { WigglypopListingEntity } from './WigglypopListingEntity';
import type { WigglypopPersonRef } from './WigglypopPersonRef';
export type WigglypopOfferEntity = {
    id: number;
    listingId: number;
    buyer: WigglypopPersonRef;
    amount: number;
    qty: number;
    /**
     * pendiente | contraoferta | aceptada | rechazada | retirada | caducada (effective: an offer past expiresAt reads caducada)
     */
    status: string;
    createdAt: string;
    respondedAt?: string | null;
    /**
     * When the offer (or the seller counter) stops being answerable. Legacy rows: created + OFFER_TTL_HOURS.
     */
    expiresAt: string;
    /**
     * The seller's counter price
     */
    counterAmount?: number | null;
    counteredAt?: string | null;
    listing?: WigglypopListingEntity;
    /**
     * Set when accepting an offer created the order
     */
    orderId?: number | null;
};

