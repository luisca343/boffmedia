/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type NoteCapture = {
    /**
     * Capture ID
     */
    id: number;
    text: string;
    source: NoteCapture.source;
    'x': number | null;
    'y': number | null;
    'z': number | null;
    dimension: string | null;
    createdAt: string;
};
export namespace NoteCapture {
    export enum source {
        WEB = 'web',
        JUEGO = 'juego',
    }
}

