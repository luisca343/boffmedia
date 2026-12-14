/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { RookerPostAuthorEntity } from './RookerPostAuthorEntity';
export type RookerNewPostsEntity = {
    count: number;
    /**
     * The newest up to three distinct authors, for the bar heads.
     */
    authors: Array<RookerPostAuthorEntity>;
};

