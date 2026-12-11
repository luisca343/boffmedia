/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type GobiernoEconomiaEntity = {
    /**
     * Money held by players: the sum of every MAIN and SECONDARY balance
     */
    circulating: number;
    /**
     * Treasury of Hacienda (the GOVERNMENT account balance)
     */
    treasury: number;
    /**
     * Money held in Wigglypop escrow (the MARKET account balance)
     */
    marketEscrow: number;
    /**
     * Sum of every ledger movement since local midnight of the server
     */
    movedToday: number;
    /**
     * When these figures were computed (they are computed on every read)
     */
    generatedAt: string;
};

