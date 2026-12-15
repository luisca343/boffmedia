/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type DisplayPrefsDto = {
    /**
     * Server UUID (automatically added by middleware)
     */
    server?: string;
    style: DisplayPrefsDto.style;
    ink: DisplayPrefsDto.ink;
    density: DisplayPrefsDto.density;
    reactions: DisplayPrefsDto.reactions;
};
export namespace DisplayPrefsDto {
    export enum style {
        PLUMAJE = 'plumaje',
        CLASICO = 'clasico',
    }
    export enum ink {
        AMARILLO = 'amarillo',
        AZUL = 'azul',
        MENTA = 'menta',
        ROSA = 'rosa',
        NARANJA = 'naranja',
    }
    export enum density {
        COMODO = 'comodo',
        COMPACTO = 'compacto',
    }
    export enum reactions {
        CINCO = 'cinco',
        SOLO = 'solo',
    }
}

