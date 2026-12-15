/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { WigglypopListingEntity } from './WigglypopListingEntity';
export type WigglypopMyBidEntity = {
    listingId: number;
    /**
     * The player's highest bid on this auction
     */
    myTopBid: number;
    /**
     * The auction current bid (the leader)
     */
    currentBid: number;
    /**
     * Lowest bid accepted right now: current + increment, or the asking price before any bid
     */
    minNextBid: number;
    bids: number;
    /**
     * The player holds the highest bid
     */
    leading: boolean;
    /**
     * Someone bid above the player (not leading)
     */
    outbid: boolean;
    /**
     * Listing status: activo while open
     */
    status: string;
    endsAt?: string | null;
    lastBidAt: string;
    listing?: WigglypopListingEntity;
};

