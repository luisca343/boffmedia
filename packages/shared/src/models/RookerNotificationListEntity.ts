/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { RookerNotificationEntity } from './RookerNotificationEntity';
export type RookerNotificationListEntity = {
    items: Array<RookerNotificationEntity>;
    /**
     * Rows (groups) on the chosen tab.
     */
    total: number;
    /**
     * Unread Rooker rows (groups) of the caller, whatever the tab: the badge.
     */
    unread: number;
};

