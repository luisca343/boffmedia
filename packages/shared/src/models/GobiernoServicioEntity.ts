/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { GobiernoServicioOfficerEntity } from './GobiernoServicioOfficerEntity';
export type GobiernoServicioEntity = {
    /**
     * Officers on duty now (public: the sidebar foot)
     */
    count: number;
    /**
     * The roster with online dots; omitted below rank 1
     */
    officers?: Array<GobiernoServicioOfficerEntity>;
};

