import { BaseDto } from '@api/_utils/dto/base.dto';
import { ApiProperty } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsString,
  IsInt,
  IsOptional,
  Min,
  IsBoolean,
  IsIn,
  MaxLength,
} from 'class-validator';

export class CreateDocumentDto extends BaseDto {
  @ApiProperty({
    description: 'Document title',
    example: 'My Important Notes',
  })
  @IsNotEmpty()
  @IsString()
  title: string;

  @ApiProperty({
    description: 'Document content',
    example: 'This is the content of my document...',
  })
  @IsNotEmpty()
  @IsString()
  content: string;

  @ApiProperty({
    description: 'Document type',
    example: 1,
  })
  @IsNotEmpty()
  @IsInt()
  @Min(0)
  type: number;
}

export class UpdateDocumentDto extends BaseDto {
  @ApiProperty({
    description: 'Document title',
    example: 'Updated Document Title',
    required: false,
  })
  @IsOptional()
  @IsString()
  title?: string;

  @ApiProperty({
    description: 'Document content',
    example: 'Updated content...',
    required: false,
  })
  @IsOptional()
  @IsString()
  content?: string;

  @ApiProperty({
    description: 'Document type',
    example: 2,
    required: false,
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  type?: number;

  @ApiProperty({
    description: 'Whether the document is public',
    example: true,
    required: false,
  })
  @IsOptional()
  @IsBoolean()
  public?: boolean;

  @ApiProperty({
    description: 'Whether the document is pinned',
    example: true,
    required: false,
  })
  @IsOptional()
  @IsBoolean()
  pinned?: boolean;

  @ApiProperty({
    type: Number,
    description: 'Folder the document belongs to; null moves it to the root',
    example: 12,
    required: false,
    nullable: true,
  })
  @IsOptional()
  @IsInt()
  folderId?: number | null;

  @ApiProperty({
    description:
      'Revision of the note the editor loaded; a save from an older one answers 409',
    example: 4,
    required: false,
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  baseRevision?: number;
}

export class CreateFolderDto extends BaseDto {
  @ApiProperty({ description: 'Folder name', example: 'VGC 2026' })
  @IsNotEmpty()
  @IsString()
  @MaxLength(255)
  name: string;

  @ApiProperty({
    description: 'Semantic palette key',
    example: 'primary',
    required: false,
  })
  @IsOptional()
  @IsString()
  color?: string;

  @ApiProperty({
    type: Number,
    description: 'Parent folder ID for nesting',
    example: 5,
    required: false,
    nullable: true,
  })
  @IsOptional()
  @IsInt()
  parentId?: number | null;
}

export class UpdateFolderDto extends BaseDto {
  @ApiProperty({ description: 'Folder name', required: false })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  name?: string;

  @ApiProperty({ description: 'Semantic palette key', required: false })
  @IsOptional()
  @IsString()
  color?: string;

  @ApiProperty({
    type: Number,
    description: 'Parent folder ID for nesting',
    required: false,
    nullable: true,
  })
  @IsOptional()
  @IsInt()
  parentId?: number | null;
}

export class CreateTagDto extends BaseDto {
  @ApiProperty({ description: 'Tag label', example: 'meta' })
  @IsNotEmpty()
  @IsString()
  @MaxLength(64)
  label: string;

  @ApiProperty({
    description: 'Semantic palette key',
    example: 'primary',
    required: false,
  })
  @IsOptional()
  @IsString()
  color?: string;
}

export class UpdateTagDto extends BaseDto {
  @ApiProperty({ description: 'Tag label', required: false })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  label?: string;

  @ApiProperty({ description: 'Semantic palette key', required: false })
  @IsOptional()
  @IsString()
  color?: string;
}

export class CreateVersionDto extends BaseDto {
  @ApiProperty({
    description: 'Optional label for the snapshot',
    required: false,
    example: 'Ajuste de velocidad',
  })
  @IsOptional()
  @IsString()
  label?: string;
}

export class AddNoteToUserDto extends BaseDto {
  @ApiProperty({
    description: 'Document ID',
    example: 123,
  })
  @IsNotEmpty()
  @IsInt()
  @Min(1)
  documentId: number;

  @ApiProperty({
    description: 'UUID of the player the note is shared with (NOT the caller)',
    example: '67d9b543-5ac9-41e1-a8a5-20d7689e24a4',
  })
  @IsNotEmpty()
  @IsString()
  uuid: string;
}

export const NOTE_SHARE_ROLES = ['editor', 'viewer'] as const;

export class AddNoteHolderDto extends BaseDto {
  @ApiProperty({ description: 'Document ID', example: 123 })
  @IsNotEmpty()
  @IsInt()
  @Min(1)
  documentId: number;

  @ApiProperty({
    description: 'UUID of the player the note is shared with (NOT the caller)',
    example: '67d9b543-5ac9-41e1-a8a5-20d7689e24a4',
  })
  @IsNotEmpty()
  @IsString()
  uuid: string;

  @ApiProperty({
    description: 'What the player may do: editor edits, viewer only reads',
    enum: NOTE_SHARE_ROLES,
    example: 'viewer',
  })
  @IsIn(NOTE_SHARE_ROLES)
  role: 'editor' | 'viewer';
}

export class SetNoteRoleDto extends AddNoteHolderDto {}
