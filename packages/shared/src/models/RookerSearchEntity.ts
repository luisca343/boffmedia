/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { RookerPostEntity } from './RookerPostEntity';
import type { RookerSearchUserEntity } from './RookerSearchUserEntity';
import type { RookerTrendEntity } from './RookerTrendEntity';
export type RookerSearchEntity = {
    users: Array<RookerSearchUserEntity>;
    posts: Array<RookerPostEntity>;
    tags: Array<RookerTrendEntity>;
};

