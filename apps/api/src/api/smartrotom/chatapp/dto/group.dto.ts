import { BaseDto } from '@api/_utils/dto/base.dto';
import { ApiProperty } from '@nestjs/swagger';
import {
  IsIn,
  IsInt,
  IsNotEmpty,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import { CHAT_MEMBER_ROLES } from '@/_db/schema/SmartRotomChat';

export class AddMemberDto extends BaseDto {
  @ApiProperty({
    description: 'Group ID',
    example: 1,
  })
  @IsNotEmpty()
  @IsInt()
  groupId: number;

  @ApiProperty({
    description: 'UUID of user to add',
    example: '67d9b543-5ac9-41e1-a8a5-20d7689e24a4',
  })
  @IsNotEmpty()
  @IsString()
  uuid: string;

  @ApiProperty({
    description: 'UUID of user making the request',
    example: '67d9b543-5ac9-41e1-a8a5-20d7689e24a4',
  })
  @IsNotEmpty()
  @IsString()
  requestingUserUuid: string;
}

export class RemoveMemberDto extends BaseDto {
  @ApiProperty({
    description: 'Group ID',
    example: 1,
  })
  @IsNotEmpty()
  @IsInt()
  groupId: number;

  @ApiProperty({
    description: 'UUID of user to remove',
    example: '67d9b543-5ac9-41e1-a8a5-20d7689e24a4',
  })
  @IsNotEmpty()
  @IsString()
  uuid: string;

  @ApiProperty({
    description: 'UUID of user making the request',
    example: '67d9b543-5ac9-41e1-a8a5-20d7689e24a4',
  })
  @IsNotEmpty()
  @IsString()
  requestingUserUuid: string;
}

export class RenameGroupDto extends BaseDto {
  @ApiProperty({
    description: 'New group name (1 to 60 characters, trimmed)',
    example: 'Equipo VGC',
    minLength: 1,
    maxLength: 60,
  })
  @IsString()
  @MinLength(1)
  @MaxLength(60)
  name: string;
}

export class SetMemberRoleDto extends BaseDto {
  @ApiProperty({
    description: 'Role to give the member',
    enum: CHAT_MEMBER_ROLES,
    example: 'admin',
  })
  @IsIn(CHAT_MEMBER_ROLES)
  role: 'member' | 'admin';
}
