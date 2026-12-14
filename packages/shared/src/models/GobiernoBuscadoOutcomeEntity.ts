/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { PersonRefEntity } from './PersonRefEntity';
export type GobiernoBuscadoOutcomeEntity = {
    captor?: PersonRefEntity | null;
    /**
     * Who was paid the bounty. Reserved for the wanted person when the payee is not the captor
     */
    payee?: PersonRefEntity | null;
    /**
     * aviso: paid to the citizen who sent a sighting; oficial: to the captor; nadie: not paid
     */
    paidFor: GobiernoBuscadoOutcomeEntity.paidFor;
};
export namespace GobiernoBuscadoOutcomeEntity {
    /**
     * aviso: paid to the citizen who sent a sighting; oficial: to the captor; nadie: not paid
     */
    export enum paidFor {
        AVISO = 'aviso',
        OFICIAL = 'oficial',
        NADIE = 'nadie',
    }
}

