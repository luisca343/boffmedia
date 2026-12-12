import {
  Body,
  Controller,
  Delete,
  Get,
  HttpStatus,
  Param,
  ParseIntPipe,
  Post,
  Put,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentMcUuid } from '@api/_utils/decorators/current-user.decorator';
import { SuccessResponse } from '@api/_utils/entities/common-response.entity';
import { DocumentsFacadeService } from './documents.facade.service';
import {
  CreateNoteTemplateDto,
  NoteTemplate,
  RenameNoteTemplateDto,
} from './dto/note-template.dto';

/**
 * The caller's own note templates. The owner is the authenticated principal,
 * never a URL or body field; every query is owner-scoped in SQL.
 */
@ApiTags('SmartRotom | Documents')
@ApiBearerAuth()
@Controller('smartrotom/documents/templates')
export class TemplatesController {
  constructor(
    private readonly documentsFacadeService: DocumentsFacadeService,
  ) {}

  @Get()
  @ApiOperation({ summary: "List the caller's own note templates" })
  @ApiResponse({ status: HttpStatus.OK, type: [NoteTemplate] })
  async list(@CurrentMcUuid() uuid: string): Promise<NoteTemplate[]> {
    return await this.documentsFacadeService.getTemplates(uuid);
  }

  @Post()
  @ApiOperation({ summary: 'Save a note the caller holds as a template' })
  @ApiResponse({ status: HttpStatus.CREATED, type: NoteTemplate })
  @ApiBody({ type: CreateNoteTemplateDto })
  async create(
    @Body() dto: CreateNoteTemplateDto,
    @CurrentMcUuid() uuid: string,
  ): Promise<NoteTemplate> {
    return await this.documentsFacadeService.createTemplateFromNote(
      uuid,
      dto.noteId,
      dto.name,
    );
  }

  @Put(':id')
  @ApiOperation({ summary: 'Rename a template the caller owns' })
  @ApiResponse({ status: HttpStatus.OK, type: NoteTemplate })
  @ApiParam({ name: 'id', description: 'Template ID' })
  @ApiBody({ type: RenameNoteTemplateDto })
  async rename(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: RenameNoteTemplateDto,
    @CurrentMcUuid() uuid: string,
  ): Promise<NoteTemplate> {
    return await this.documentsFacadeService.renameTemplate(id, uuid, dto.name);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a template the caller owns' })
  @ApiResponse({ status: HttpStatus.OK, type: SuccessResponse })
  @ApiParam({ name: 'id', description: 'Template ID' })
  async remove(
    @Param('id', ParseIntPipe) id: number,
    @CurrentMcUuid() uuid: string,
  ): Promise<SuccessResponse> {
    return await this.documentsFacadeService.deleteTemplate(id, uuid);
  }
}
