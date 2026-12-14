/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { PersonRefEntity } from './PersonRefEntity';
export type GobiernoServicioOfficerEntity = {
    officer: PersonRefEntity;
    /**
     * When they entered duty
     */
    since: string;
    /**
     * Seen in game within the last 5 minutes
     */
    online: boolean;
};

