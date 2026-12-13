/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { PasaporteClassRungEntity } from './PasaporteClassRungEntity';
export type PasaporteProfileEntity = {
    uuid: string;
    username: string;
    /**
     * Deterministic in the uuid — printed on the carné and encoded in its QR. Never regenerated.
     */
    trainerId: string;
    /**
     * The trainer's world, or Fukitsu when they have none.
     */
    region: string;
    memberSince?: string | null;
    createdAt?: string | null;
    /**
     * Derived, never stored: completed achievements in the "Gimnasios" category — the badges earned.
     */
    rank: number;
    /**
     * Kept for compatibility (Spanish display string). Derived from completionPct via the class ladder; clients should render from titleKey.
     */
    title: string;
    /**
     * Class key matching title; the highest rung with min <= completionPct.
     */
    titleKey: PasaporteProfileEntity.titleKey;
    /**
     * Class thresholds, ascending by min. Single source for clients; never duplicate it.
     */
    classLadder: Array<PasaporteClassRungEntity>;
    /**
     * Derived: completed / total achievements * 100, rounded.
     */
    completionPct: number;
};
export namespace PasaporteProfileEntity {
    /**
     * Class key matching title; the highest rung with min <= completionPct.
     */
    export enum titleKey {
        NOVATO = 'novato',
        ENTRENADOR = 'entrenador',
        VETERANO = 'veterano',
        ELITE = 'elite',
        MAESTRO = 'maestro',
    }
}

