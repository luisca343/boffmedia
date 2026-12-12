import { ApiProperty } from '@nestjs/swagger';
import { IsInt, IsNotEmpty, IsString, MaxLength, Min } from 'class-validator';
import { BaseDto } from '@api/_utils/dto/base.dto';

export class CreateNoteTemplateDto extends BaseDto {
  @ApiProperty({ description: 'Template name', example: 'Acta de reunion' })
  @IsNotEmpty()
  @IsString()
  @MaxLength(255)
  name: string;

  @ApiProperty({
    description:
      'Note (held by the caller, any role) the template is copied from',
    example: 12,
  })
  @IsInt()
  @Min(1)
  noteId: number;
}

export class RenameNoteTemplateDto extends BaseDto {
  @ApiProperty({ description: 'New template name', example: 'Acta semanal' })
  @IsNotEmpty()
  @IsString()
  @MaxLength(255)
  name: string;
}

export class NoteTemplate {
  @ApiProperty({ example: 3, description: 'Template ID' })
  id: number;

  @ApiProperty({ example: 'Acta de reunion', description: 'Template name' })
  name: string;

  @ApiProperty({
    example: '<h2>Asistentes</h2><p></p>',
    description: 'Sanitised HTML copied from the note',
  })
  content: string;

  @ApiProperty({ type: Date })
  createdAt: Date;

  @ApiProperty({ type: Date })
  updatedAt: Date;
}
