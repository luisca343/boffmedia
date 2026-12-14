/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type CaptureBuscadoDto = {
    /**
     * Server UUID (automatically added by middleware)
     */
    server?: string;
    /**
     * Deprecated: the officer is taken from the session; a value here must match it
     * @deprecated
     */
    capturedBy?: string;
    /**
     * Who gets the bounty: the citizen behind an aviso, the capturing officer, or nobody. Omitted: the earliest confirmed aviso's sender, else the officer
     */
    payee?: CaptureBuscadoDto.payee;
    /**
     * The aviso whose sender is paid; required when payee is 'aviso'
     */
    avisoId?: number;
};
export namespace CaptureBuscadoDto {
    /**
     * Who gets the bounty: the citizen behind an aviso, the capturing officer, or nobody. Omitted: the earliest confirmed aviso's sender, else the officer
     */
    export enum payee {
        AVISO = 'aviso',
        OFICIAL = 'oficial',
        NADIE = 'nadie',
    }
}

