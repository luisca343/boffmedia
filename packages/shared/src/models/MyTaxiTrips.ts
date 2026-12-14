/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { TaxiBono } from './TaxiBono';
import type { TaxiTripView } from './TaxiTripView';
export type MyTaxiTrips = {
    /**
     * Every taxi trip of the caller, newest first, uncapped
     */
    trips: Array<TaxiTripView>;
    /**
     * When the oldest trip was taken; null when there are none
     */
    since: string | null;
    bono: TaxiBono;
};

