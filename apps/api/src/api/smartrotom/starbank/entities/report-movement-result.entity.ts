import { ApiProperty } from '@nestjs/swagger';

export class StarBankMovementReportResult {
  @ApiProperty({ example: 31, description: 'The stored report id.' })
  reportId: number;

  @ApiProperty({
    example: false,
    description:
      'True when this replaced the player’s earlier report on the movement.',
  })
  duplicate: boolean;
}
