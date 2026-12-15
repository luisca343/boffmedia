/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { BasketLineDto } from './BasketLineDto';
export type QuoteDto = {
    /**
     * Server UUID (automatically added by middleware)
     */
    server?: string;
    /**
     * 1 to 24 distinct garments
     */
    lines: Array<BasketLineDto>;
};

