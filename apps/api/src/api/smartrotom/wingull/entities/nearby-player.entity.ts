import { ApiProperty } from '@nestjs/swagger';

/** A player standing near another one, as the game server reports it. */
export class NearbyPlayer {
  @ApiProperty({ example: '67d9b543-5ac9-41e1-a8a5-20d7689e24a4' })
  uuid: string;

  @ApiProperty({ example: 'Luisca' })
  name: string;

  @ApiProperty({
    example: 3.4,
    description: 'Horizontal blocks from the driver',
  })
  distance: number;

  @ApiProperty({ example: true })
  online: boolean;
}

/**
 * What `POST /taxi/nearby` answered. A refusal is a value, not an exception: an old jar without
 * the route is `not_available` (Taxi then hides Acompañantes), and an offline driver is `offline`.
 */
export type NearbyOutcome =
  | { ok: true; players: NearbyPlayer[] }
  | { ok: false; reason: 'offline' | 'not_available' | 'unresolved' };
