/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { BidkeaEditionMine } from './BidkeaEditionMine';
export type BidkeaEdition = {
    slug: string;
    serie: string;
    /**
     * How many numbered units exist
     */
    tirada: number;
    /**
     * Units already issued
     */
    taken: number;
    /**
     * ISO instant the run opens
     */
    startsAt: string;
    /**
     * ISO instant the run closes
     */
    endsAt: string;
    /**
     * ISO instant the last unit went; null while any is left
     */
    soldOutAt: string | null;
    /**
     * The caller's unit; null when signed out or not bought
     */
    mine: BidkeaEditionMine | null;
};

