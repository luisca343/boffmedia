import { ApiProperty } from '@nestjs/swagger';
import { TAXI_TRIP_KINDS } from '@/_db/schema/SmartRotomTaxi';

export class TripResult {
  @ApiProperty({
    example: 'carretera',
    description: 'Where the player was taken',
  })
  stopId: string;

  @ApiProperty({
    example: 254,
    description: 'What was charged, decided by the server',
  })
  price: number;

  @ApiProperty({ example: 308.4, description: 'Blocks travelled, as priced' })
  distance: number;

  @ApiProperty({
    type: Number,
    nullable: true,
    example: 4021,
    description:
      'The trip row id (rotom_taxi_trips); null only when the row could not be written after an ' +
      'arrival (logged as an unrecorded trip)',
  })
  tripId: number | null;

  @ApiProperty({
    example: 254,
    description: 'What was charged. Same as price; 0 on a free Bonotaxi trip',
  })
  charged: number;

  @ApiProperty({
    example: 254,
    description: 'The full fare before the Bonotaxi discount',
  })
  fullFare: number;

  @ApiProperty({
    example: 0,
    description: 'What the Bonotaxi took off the full fare',
  })
  discount: number;

  @ApiProperty({
    enum: TAXI_TRIP_KINDS,
    example: 'paid',
    description: 'paid, or free when the Bonotaxi covered the whole trip',
  })
  kind: (typeof TAXI_TRIP_KINDS)[number];

  @ApiProperty({
    type: Number,
    nullable: true,
    example: 1842,
    description:
      'Ledger transaction id of the fare; null when nothing was charged (a free trip)',
  })
  transactionId: number | null;

  @ApiProperty({
    example: false,
    description:
      'True when the mod never confirmed the teleport and the trip was settled by reading the ' +
      "player's position back. Included so support can tell those apart in a report.",
  })
  confirmedByPosition: boolean;
}

export class TaxiConfig {
  @ApiProperty({ example: 100 })
  minimumFare: number;

  @ApiProperty({ example: 0.5 })
  pricePerBlock: number;

  @ApiProperty({
    example: 7,
    description:
      'The StarBank account fares are paid into. The travel history is reconstructed from ' +
      'transfers into it, so the web must read this rather than hardcode an id.',
  })
  serviceAccountId: number;

  @ApiProperty({ example: 'Taxi a ' })
  tripConceptPrefix: string;

  @ApiProperty({
    example: 10,
    description:
      'Bonotaxi: every Nth trip is free (nine boxes, then the free one). 0 disables it.',
  })
  bonotaxiEvery: number;

  @ApiProperty({
    example: 1500,
    description: 'The most the Bonotaxi takes off one free trip',
  })
  bonotaxiCap: number;
}

export class TaxiQuote {
  @ApiProperty({
    example: 308.4,
    description: 'Blocks from the player to the stop',
  })
  distance: number;

  @ApiProperty({ example: 254, description: 'Full fare before the Bonotaxi' })
  base: number;

  @ApiProperty({ example: 154, description: 'The distance part of the fare' })
  distanceFare: number;

  @ApiProperty({ example: 0, description: 'What the Bonotaxi takes off' })
  discount: number;

  @ApiProperty({ example: 254, description: 'What would be charged right now' })
  total: number;

  @ApiProperty({
    example: false,
    description: 'True when the Bonotaxi covers this trip',
  })
  free: boolean;

  @ApiProperty({
    example: 4,
    description: 'Boxes sealed on the Bonotaxi before this trip, 0 to 9',
  })
  sealed: number;
}

export class TaxiStatus {
  @ApiProperty({
    example: true,
    description: 'False when the player is not on the game server',
  })
  online: boolean;

  @ApiProperty({
    type: Number,
    nullable: true,
    example: 49.5,
    description: 'X coordinate; null when offline',
  })
  x: number | null;

  @ApiProperty({
    type: Number,
    nullable: true,
    example: 13.2,
    description: 'Z coordinate; null when offline',
  })
  z: number | null;

  @ApiProperty({
    type: String,
    nullable: true,
    example: 'minecraft:overworld',
    description: 'Dimension id; null when offline',
  })
  dimension: string | null;

  @ApiProperty({
    type: Boolean,
    nullable: true,
    example: false,
    description:
      'True while the player is in a dungeon run; null when the game server does not say',
  })
  inDungeonRun: boolean | null;

  @ApiProperty({
    example: '2026-12-14T10:15:00.000Z',
    description: 'When the server read the position',
  })
  readAt: string;
}

export class TaxiTripView {
  @ApiProperty({
    example: 4021,
    description: 'The trip id (rotom_taxi_trips)',
  })
  id: number;

  @ApiProperty({ example: 'carretera', description: 'Where the player went' })
  stopId: string;

  @ApiProperty({ example: 254, description: 'What was charged' })
  charged: number;

  @ApiProperty({
    example: 254,
    description: 'The full fare before the Bonotaxi discount',
  })
  fullFare: number;

  @ApiProperty({
    enum: TAXI_TRIP_KINDS,
    example: 'paid',
    description:
      'paid, free (covered by the Bonotaxi) or legacy (history from before the Bonotaxi)',
  })
  kind: (typeof TAXI_TRIP_KINDS)[number];

  @ApiProperty({
    example: 308,
    description:
      'Blocks travelled, rounded to a whole block (legacy rows recover it from the fare)',
  })
  distance: number;

  @ApiProperty({
    type: Number,
    nullable: true,
    example: 1842,
    description: 'Ledger transaction id; null when nothing was charged',
  })
  transactionId: number | null;

  @ApiProperty({
    example: '2026-12-08T20:15:00.000Z',
    description: 'When the fare was charged',
  })
  createdAt: string;
}

export class TaxiBono {
  @ApiProperty({
    example: 4,
    description: 'Boxes sealed on the Bonotaxi, 0 to 9',
  })
  sealed: number;

  @ApiProperty({
    example: false,
    description: 'True when the next trip is the free one',
  })
  freeNext: boolean;
}

export class MyTaxiTrips {
  @ApiProperty({
    type: [TaxiTripView],
    description: 'Every taxi trip of the caller, newest first, uncapped',
  })
  trips: TaxiTripView[];

  @ApiProperty({
    type: String,
    nullable: true,
    example: '2026-09-01T10:00:00.000Z',
    description: 'When the oldest trip was taken; null when there are none',
  })
  since: string | null;

  @ApiProperty({ type: TaxiBono })
  bono: TaxiBono;
}
