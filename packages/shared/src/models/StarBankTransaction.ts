/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type StarBankTransaction = {
    /**
     * Stable ledger id (newest rows have the highest id)
     */
    id: number;
    /**
     * Source account ID (0 for system account)
     */
    from: number;
    /**
     * Destination account ID (0 for system account)
     */
    to: number;
    /**
     * Indicates if the user is the payer
     */
    isPayer: boolean;
    /**
     * The source account is one of the caller's own, archived ones included (history reads only)
     */
    fromOwned?: boolean;
    /**
     * The destination account is one of the caller's own, archived ones included (history reads only)
     */
    toOwned?: boolean;
    /**
     * Transaction amount in PokéDollars
     */
    amount: number;
    /**
     * Reason or description for the transaction
     */
    reason: string;
    /**
     * Source account balance after transaction
     */
    fromBalance: number;
    /**
     * Destination account balance after transaction
     */
    toBalance: number;
    /**
     * Type of transaction
     */
    type: StarBankTransaction.type;
    /**
     * Transaction timestamp
     */
    date: string;
    /**
     * Source account name
     */
    fromName?: string;
    /**
     * Destination account name
     */
    toName?: string;
    /**
     * Source account type
     */
    fromType?: string;
    /**
     * Destination account type
     */
    toType?: string;
    /**
     * Name of the player who made this transfer, shown as «por <jugador>» on shared accounts. Null for movements the server made (rewards, shop, fines, adjustments) and for rows that predate shared accounts.
     */
    actorName?: string | null;
    /**
     * True when the caller made this movement themself («por ti»). Only set on rows whose source account the caller is linked to.
     */
    actorIsYou?: boolean;
    /**
     * Display name for the transaction
     */
    displayName?: string;
    /**
     * Display type for the transaction
     */
    displayAccountType?: string;
};
export namespace StarBankTransaction {
    /**
     * Type of transaction
     */
    export enum type {
        TRANSFERENCIA = 'TRANSFERENCIA',
        COMPRA = 'COMPRA',
        VENTA = 'VENTA',
        PREMIO = 'PREMIO',
        DERROTA_ENTRENADOR = 'DERROTA_ENTRENADOR',
        DEPOSITO = 'DEPOSITO',
        RETIRO = 'RETIRO',
        MULTA = 'MULTA',
        TASA = 'TASA',
        AJUSTE = 'AJUSTE',
        SUBASTA = 'SUBASTA',
        RECOMPENSA = 'RECOMPENSA',
        MERCADO = 'MERCADO',
        VENTA_P2P = 'VENTA_P2P',
    }
}

