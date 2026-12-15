/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type CreateReviewDto = {
    /**
     * Server UUID (automatically added by middleware)
     */
    server?: string;
    orderId: number;
    reviewerUuid: string;
    /**
     * Which seller of the order is being reviewed. Defaults to the seller of the first line; a multi-seller order takes one review per seller.
     */
    sellerUuid?: string;
    rating: number;
    body?: string;
};

