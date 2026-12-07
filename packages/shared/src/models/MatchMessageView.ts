/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type MatchMessageView = {
    id: number;
    kind: MatchMessageView.kind;
    authorUserId: number | null;
    authorName: string | null;
    body: string;
    createdAt: string;
};
export namespace MatchMessageView {
    export enum kind {
        SYS = 'sys',
        PLAYER = 'player',
        JUDGE = 'judge',
    }
}

