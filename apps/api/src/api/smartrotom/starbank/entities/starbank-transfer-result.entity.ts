import { ApiProperty } from '@nestjs/swagger';

export class StarBankTransferResult {
  @ApiProperty({
    example: 4821,
    description:
      'Ledger id of the transfer (a replay of the same Idempotency-Key returns the original)',
  })
  transactionId: number;
}
