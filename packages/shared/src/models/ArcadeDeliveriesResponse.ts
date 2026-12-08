/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { ArcadeDeliveryItem } from './ArcadeDeliveryItem';
export type ArcadeDeliveriesResponse = {
    /**
     * This page, newest delivery first
     */
    items: Array<ArcadeDeliveryItem>;
    /**
     * Total deliveries across pages
     */
    total: number;
    page: number;
    limit: number;
};

