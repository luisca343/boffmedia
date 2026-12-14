/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { PersonRefEntity } from './PersonRefEntity';
export type GobiernoParcelaEntity = {
    /**
     * Null when this plot has no gobierno metadata row yet
     */
    id?: number | null;
    regionId: string;
    town: string;
    number: number;
    zonaId?: number | null;
    status: string;
    taxAmount?: number | null;
    taxDueAt?: string | null;
    notes?: string | null;
    owner?: PersonRefEntity | null;
    /**
     * How the current owner got it: the newest history reason. Only on the single-plot read, and only while the plot has an owner
     */
    acquisition?: string | null;
    /**
     * When that history row was written (same conditions)
     */
    acquiredAt?: string | null;
    /**
     * The written reason of the seizure: the newest history reason while the plot is embargada. Only on the single-plot read
     */
    embargoReason?: string | null;
    /**
     * Public code of the live auction on this plot, if any. Only on the single-plot read
     */
    liveAuctionCode?: string | null;
    /**
     * Id of that live auction, for the link. Single-plot read only
     */
    liveAuctionId?: number | null;
    createdAt?: string | null;
    updatedAt?: string | null;
};

