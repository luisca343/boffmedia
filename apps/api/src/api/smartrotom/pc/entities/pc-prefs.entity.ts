import { ApiProperty } from '@nestjs/swagger';

export class PcBoxMeta {
  @ApiProperty({ example: 3, description: 'Box index, 0-29' })
  box: number;

  @ApiProperty({ required: false, example: 'Competitivo' })
  name?: string;

  @ApiProperty({ required: false, example: 'forest' })
  theme?: string;
}

export class PcSavedView {
  @ApiProperty({ example: 'v-1' })
  id: string;

  @ApiProperty({ example: 'Shinies' })
  name: string;

  @ApiProperty({
    type: 'object',
    additionalProperties: true,
    description: 'Opaque filter state, owned by the client',
  })
  filters: Record<string, unknown>;

  @ApiProperty({ required: false, example: 'pikachu' })
  search?: string;
}

export class PcPrefsSettings {
  @ApiProperty({ required: false, example: true })
  tileMarks?: boolean;

  @ApiProperty({
    required: false,
    example: 1765540000000,
    description: 'Epoch ms of the last PC visit',
  })
  lastVisit?: number;
}

export class PcPrefs {
  @ApiProperty({ type: PcBoxMeta, isArray: true })
  boxMeta: PcBoxMeta[];

  @ApiProperty({ type: PcSavedView, isArray: true })
  savedViews: PcSavedView[];

  @ApiProperty({ type: PcPrefsSettings })
  settings: PcPrefsSettings;

  @ApiProperty({ example: '2026-12-12T10:00:00Z', required: false })
  updatedAt?: Date;
}
