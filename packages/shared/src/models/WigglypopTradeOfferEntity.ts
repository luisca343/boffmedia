/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { WigglypopListingEntity } from './WigglypopListingEntity';
import type { WigglypopListingMonEntity } from './WigglypopListingMonEntity';
import type { WigglypopOrderIncidentEntity } from './WigglypopOrderIncidentEntity';
import type { WigglypopPersonRef } from './WigglypopPersonRef';
export type WigglypopTradeOfferEntity = {
    id: number;
    listingId: number;
    proposer: WigglypopPersonRef;
    offeredPokemonKey: string;
    /**
     * Snapshot of the offered mon, taken from the proposer's live PC
     */
    offeredSnapshot?: WigglypopListingMonEntity | null;
    /**
     * pendiente | aceptada | completada | rechazada | cancelada | revision (incident open).
     */
    status: string;
    createdAt: string;
    respondedAt?: string | null;
    /**
     * The listing owner (the other side of the swap)
     */
    owner?: WigglypopPersonRef;
    proposerDeliveredAt?: string | null;
    ownerDeliveredAt?: string | null;
    proposerConfirmedAt?: string | null;
    ownerConfirmedAt?: string | null;
    completedAt?: string | null;
    /**
     * The incident opened on this trade, or null. Resolving it only sets the trade status: no money or Pokémon moves (hand delivery, the server holds nothing).
     */
    incident?: WigglypopOrderIncidentEntity | null;
    listing?: WigglypopListingEntity;
};

