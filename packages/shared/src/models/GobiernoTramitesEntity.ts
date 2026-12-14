/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { GobiernoTramiteApelacionEntity } from './GobiernoTramiteApelacionEntity';
import type { GobiernoTramiteAvisoEntity } from './GobiernoTramiteAvisoEntity';
import type { GobiernoTramiteDenunciaEntity } from './GobiernoTramiteDenunciaEntity';
import type { GobiernoTramiteMultaEntity } from './GobiernoTramiteMultaEntity';
export type GobiernoTramitesEntity = {
    multas: Array<GobiernoTramiteMultaEntity>;
    denuncias: Array<GobiernoTramiteDenunciaEntity>;
    apelaciones: Array<GobiernoTramiteApelacionEntity>;
    avisos: Array<GobiernoTramiteAvisoEntity>;
};

