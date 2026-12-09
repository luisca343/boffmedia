import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  ArrayNotEmpty,
  ArrayUnique,
  IsArray,
  IsDateString,
  IsInt,
  IsOptional,
  IsString,
  Length,
  MaxLength,
  Min,
  Validate,
  ValidationArguments,
  ValidatorConstraint,
  ValidatorConstraintInterface,
} from 'class-validator';
import { BaseDto } from '@api/_utils/dto/base.dto';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

@ValidatorConstraint({ name: 'closesAfterOpens', async: false })
export class ClosesAfterOpens implements ValidatorConstraintInterface {
  validate(closesAt: unknown, args: ValidationArguments): boolean {
    const opensAt = (args.object as { opensAt?: unknown }).opensAt;
    if (typeof closesAt !== 'string' || typeof opensAt !== 'string')
      return true; // the field's own IsDateString reports the shape
    const open = Date.parse(opensAt);
    const close = Date.parse(closesAt);
    return Number.isNaN(open) || Number.isNaN(close) || open < close;
  }

  defaultMessage(): string {
    return 'closesAt debe ser posterior a opensAt';
  }
}

export class CreateMisionesEventDto extends BaseDto {
  @ApiProperty({
    description: 'Event name, trimmed, 1-80 characters',
    minLength: 1,
    maxLength: 80,
    example: 'Cosecha de otoño',
  })
  @Transform(trim)
  @IsString()
  @Length(1, 80)
  title: string;

  @ApiProperty({
    description: 'What the event is about, 0-500 characters',
    maxLength: 500,
    required: false,
    default: '',
  })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(500)
  description?: string;

  @ApiProperty({
    description: 'When the event opens (ISO 8601)',
    example: '2026-12-10T10:00:00.000Z',
  })
  @IsDateString()
  opensAt: string;

  @ApiProperty({
    description: 'When the event closes (ISO 8601), after opensAt',
    example: '2026-12-17T10:00:00.000Z',
  })
  @IsDateString()
  @Validate(ClosesAfterOpens)
  closesAt: string;

  @ApiProperty({
    description:
      'Quest ids marked while the event is open; known to the quest server, none in another live event with overlapping dates',
    type: [Number],
    example: [12, 15],
  })
  @IsArray()
  @ArrayNotEmpty()
  @ArrayUnique()
  @IsInt({ each: true })
  @Min(0, { each: true })
  questIds: number[];
}

/** Editing replaces every field and the whole quest set. */
export class UpdateMisionesEventDto extends CreateMisionesEventDto {}
