/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { ServerVideoDto } from './ServerVideoDto';
export type ServerRailsDto = {
    featured?: ServerVideoDto | null;
    replays: Array<ServerVideoDto>;
    guides: Array<ServerVideoDto>;
    creators: Array<ServerVideoDto>;
    fetchedAt: string;
};

