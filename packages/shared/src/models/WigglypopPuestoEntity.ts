/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { WigglypopPuestoCountsEntity } from './WigglypopPuestoCountsEntity';
import type { WigglypopPuestoItemEntity } from './WigglypopPuestoItemEntity';
import type { WigglypopPuestoKpisEntity } from './WigglypopPuestoKpisEntity';
export type WigglypopPuestoEntity = {
    items: Array<WigglypopPuestoItemEntity>;
    /**
     * Rows in the requested tab.
     */
    total: number;
    page: number;
    limit: number;
    counts: WigglypopPuestoCountsEntity;
    kpis: WigglypopPuestoKpisEntity;
};

