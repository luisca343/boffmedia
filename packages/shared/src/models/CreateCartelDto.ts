/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { CartelDestinationDto } from './CartelDestinationDto';
export type CreateCartelDto = {
    /**
     * Server UUID (automatically added by middleware)
     */
    server?: string;
    name: string;
    highway: string;
    destinations?: Array<CartelDestinationDto>;
    /**
     * Deprecated and ignored: the author is taken from the session
     * @deprecated
     */
    createdBy?: string;
};

