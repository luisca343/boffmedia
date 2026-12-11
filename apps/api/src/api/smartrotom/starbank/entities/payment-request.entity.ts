import { ApiProperty } from '@nestjs/swagger';

export const PAYMENT_REQUEST_DIRECTIONS = ['incoming', 'outgoing'] as const;
export const PAYMENT_REQUEST_STATUSES = [
  'pending',
  'paid',
  'declined',
  'cancelled',
] as const;

/**
 * One request as the caller sees it. Names only: no uuid of either player and no balance.
 * `incoming` means the caller is asked to pay; `outgoing` means the caller asked.
 */
export class StarBankPaymentRequest {
  @ApiProperty({ example: 41 })
  id: number;

  @ApiProperty({
    description: 'Shared by every request created by one «Dividir»',
    example: '7c6f1d57-2d43-4a5b-8d45-9b5d0a0f7e11',
  })
  groupId: string;

  @ApiProperty({ enum: PAYMENT_REQUEST_DIRECTIONS, example: 'incoming' })
  direction: 'incoming' | 'outgoing';

  @ApiProperty({ enum: PAYMENT_REQUEST_STATUSES, example: 'pending' })
  status: 'pending' | 'paid' | 'declined' | 'cancelled';

  @ApiProperty({
    example: 500,
    description: 'What the payer owes, PokéDollars',
  })
  amount: number;

  @ApiProperty({ example: 'Cena del sábado' })
  concept: string;

  @ApiProperty({ example: 'TrainerAsh', description: 'Who asked' })
  requesterName: string;

  @ApiProperty({ example: 'TrainerMisty', description: 'Who is asked to pay' })
  payerName: string;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt: Date;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  resolvedAt: Date | null;

  @ApiProperty({
    nullable: true,
    type: Number,
    description: 'Ledger id of the payment; set only when `status` is paid',
  })
  paidTransactionId: number | null;

  @ApiProperty({
    description:
      'Outgoing and pending only: a reminder may be sent now (at most one per hour per request)',
  })
  canRemind: boolean;
}

export class StarBankPaymentRequestGroup {
  @ApiProperty({ example: '7c6f1d57-2d43-4a5b-8d45-9b5d0a0f7e11' })
  groupId: string;

  @ApiProperty({
    example: 100,
    description:
      "The caller's own share of a split (equal share plus any remainder); 0 for a plain request",
  })
  requesterShare: number;

  @ApiProperty({ type: [StarBankPaymentRequest] })
  requests: StarBankPaymentRequest[];
}
