import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean, IsString, IsUrl, Length } from 'class-validator';

/**
 * Body of POST users/:id/link/twitch/code. Does not extend BaseDto: that adds
 * the game-server UUID, which this web-only route never carries (same as the
 * other link DTOs).
 */
export class LinkTwitchCodeDto {
  @ApiProperty({
    description:
      'OAuth authorization code Twitch returned to the web callback.',
    example: 'abc123authcode',
  })
  @IsString()
  @Length(1, 255)
  code: string;

  @ApiProperty({
    description:
      'The redirect_uri used in the authorize request. Must be an allowed origin plus /api/twitch/link/callback.',
    example: 'https://boffmedia.es/api/twitch/link/callback',
  })
  @IsUrl({ require_tld: false, require_protocol: true })
  @Length(1, 512)
  redirectUri: string;

  @ApiProperty({
    description:
      'Whether the user agreed, at link time, to appear on the server wall.',
    example: false,
  })
  @IsBoolean()
  wallConsent: boolean;
}
