import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
} from 'class-validator';
import { currentRole, USER_ROLES } from '@api/_utils/auth/roles.constants';
import { BaseDto } from '@api/_utils/dto/base.dto';
import { PagedQueryDto } from '../../_shared/dto/paged-query.dto';

const GOBIERNO_ROLE_NAMES = [
  USER_ROLES.WINGULL2_GOBIERNO,
  USER_ROLES.WINGULL2_AGENTE,
  USER_ROLES.WINGULL2_INSPECTOR,
  USER_ROLES.WINGULL2_ALCALDE,
] as const;

export class ListCensoQueryDto extends PagedQueryDto {
  @ApiPropertyOptional({
    example: 'trainer',
    description: 'Search by username',
  })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({
    enum: ['bueno', 'observado', 'sancionado'],
    description:
      'Filter by civic standing. Standing is DERIVED from the real multas/buscados registers, not a column, so this filter is applied after derivation rather than in SQL.',
  })
  @IsOptional()
  @IsEnum(['bueno', 'observado', 'sancionado'])
  standing?: 'bueno' | 'observado' | 'sancionado';

  @ApiPropertyOptional({
    description: 'Only players the game saw within the last 5 minutes',
  })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    value === 'true' ? true : value === 'false' ? false : value,
  )
  @IsBoolean()
  online?: boolean;

  @ApiPropertyOptional({
    enum: ['cargo', 'sanciones'],
    description:
      'cargo = holds a gobierno post; sanciones = wanted or with pending fines (staff only, ignored below rank 1 so it cannot give the standing away)',
  })
  @IsOptional()
  @IsEnum(['cargo', 'sanciones'])
  filter?: 'cargo' | 'sanciones';
}

export class GrantRoleDto extends BaseDto {
  @ApiProperty({ enum: GOBIERNO_ROLE_NAMES })
  // A page opened before the roles were renamed still sends the old name.
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? currentRole(value) : value,
  )
  @IsEnum(GOBIERNO_ROLE_NAMES)
  role: (typeof GOBIERNO_ROLE_NAMES)[number];

  @ApiPropertyOptional({ example: '67d9b543-5ac9-41e1-a8a5-20d7689e24a4' })
  @IsOptional()
  @IsUUID()
  actorUuid?: string;
}

export class RevokeRoleDto extends BaseDto {
  @ApiPropertyOptional({ example: '67d9b543-5ac9-41e1-a8a5-20d7689e24a4' })
  @IsOptional()
  @IsUUID()
  actorUuid?: string;
}

export { GOBIERNO_ROLE_NAMES };
