/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type FurretComment = {
    id: number;
    /**
     * News ID the comment belongs to
     */
    newsId: number;
    uuid: string;
    /**
     * Author username
     */
    username: string;
    body: string;
    createdAt: string;
    /**
     * Hidden from readers
     */
    hidden: boolean;
    /**
     * When staff hid it; null when visible
     */
    hiddenAt: string | null;
};

