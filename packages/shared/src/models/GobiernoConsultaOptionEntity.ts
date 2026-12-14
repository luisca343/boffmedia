/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type GobiernoConsultaOptionEntity = {
    index: number;
    label: string;
    /**
     * Votes for this option. Null while results are withheld (caller has not voted, consulta open, caller below rank 1)
     */
    votes?: number | null;
};

