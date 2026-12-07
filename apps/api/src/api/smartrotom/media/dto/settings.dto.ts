import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsOptional } from 'class-validator';
import { BaseDto } from '@api/_utils/dto/base.dto';

export class MediaSettingsDto {
  @ApiProperty({ description: 'History recording is paused' })
  historyPaused: boolean;
}

export class UpdateMediaSettingsDto extends BaseDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  historyPaused?: boolean;
}
