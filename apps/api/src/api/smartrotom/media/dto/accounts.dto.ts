import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean } from 'class-validator';
import { BaseDto } from '@api/_utils/dto/base.dto';

export class TwitchAccountDto {
  @ApiProperty()
  linked: boolean;

  @ApiPropertyOptional({ type: String, nullable: true })
  login: string | null;

  @ApiProperty({
    description: 'Whether the account appears on the server wall',
  })
  wallConsent: boolean;
}

export class GoogleAccountDto {
  @ApiProperty()
  linked: boolean;
}

export class AccountsDto {
  @ApiProperty({ type: TwitchAccountDto })
  twitch: TwitchAccountDto;

  @ApiProperty({ type: GoogleAccountDto })
  google: GoogleAccountDto;
}

export class WallConsentDto extends BaseDto {
  @ApiProperty({ description: 'Appear on the MewTwitch server wall' })
  @IsBoolean()
  enabled: boolean;
}
