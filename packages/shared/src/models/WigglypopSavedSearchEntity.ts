/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { WigglypopSavedSearchCriteriaEntity } from './WigglypopSavedSearchCriteriaEntity';
export type WigglypopSavedSearchEntity = {
    id: number;
    name: string;
    criteria: WigglypopSavedSearchCriteriaEntity;
    alerts: boolean;
    createdAt: string;
    lastNotifiedAt?: string | null;
};

