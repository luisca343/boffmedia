import {
  Body,
  Controller,
  Delete,
  Get,
  HttpStatus,
  Param,
  ParseIntPipe,
  Post,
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
  AppendNoteCaptureDto,
  AppendNoteCaptureResponse,
  ConvertNoteCaptureResponse,
  CreateNoteCaptureDto,
  NoteCapture,
} from './dto/note-capture.dto';

/**
 * The caller's own quick captures (Bandeja). The owner is the authenticated
 * principal, never a URL or body field; every query is owner-scoped in SQL and
 * someone else's capture id answers the same 404 as a missing one.
 */
@ApiTags('SmartRotom | Documents')
@ApiBearerAuth()
@Controller('smartrotom/documents/captures')
export class CapturesController {
  constructor(
    private readonly documentsFacadeService: DocumentsFacadeService,
  ) {}

  @Get()
  @ApiOperation({ summary: "List the caller's own captures, newest first" })
  @ApiResponse({ status: HttpStatus.OK, type: [NoteCapture] })
  async list(@CurrentMcUuid() uuid: string): Promise<NoteCapture[]> {
    return await this.documentsFacadeService.getCaptures(uuid);
  }

  @Post()
  @ApiOperation({ summary: 'Save a quick capture to the Bandeja' })
  @ApiResponse({ status: HttpStatus.CREATED, type: NoteCapture })
  @ApiBody({ type: CreateNoteCaptureDto })
  async create(
    @Body() dto: CreateNoteCaptureDto,
    @CurrentMcUuid() uuid: string,
  ): Promise<NoteCapture> {
    return await this.documentsFacadeService.createCapture(uuid, {
      text: dto.text,
      source: dto.source,
      x: dto.x,
      y: dto.y,
      z: dto.z,
      dimension: dto.dimension,
    });
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Discard a capture the caller owns' })
  @ApiResponse({ status: HttpStatus.OK, type: SuccessResponse })
  @ApiParam({ name: 'id', description: 'Capture ID' })
  async remove(
    @Param('id', ParseIntPipe) id: number,
    @CurrentMcUuid() uuid: string,
  ): Promise<SuccessResponse> {
    return await this.documentsFacadeService.deleteCapture(id, uuid);
  }

  @Post(':id/convert')
  @ApiOperation({
    summary: 'Turn a capture into a new note and remove the capture',
  })
  @ApiResponse({ status: HttpStatus.CREATED, type: ConvertNoteCaptureResponse })
  @ApiParam({ name: 'id', description: 'Capture ID' })
  async convert(
    @Param('id', ParseIntPipe) id: number,
    @CurrentMcUuid() uuid: string,
  ): Promise<ConvertNoteCaptureResponse> {
    return await this.documentsFacadeService.convertCapture(id, uuid);
  }

  @Post(':id/append')
  @ApiOperation({
    summary: 'Append a capture to a note the caller can edit and remove it',
  })
  @ApiResponse({ status: HttpStatus.CREATED, type: AppendNoteCaptureResponse })
  @ApiResponse({
    status: HttpStatus.FORBIDDEN,
    description: 'Not a holder of the note, or only a viewer.',
  })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    description: 'The note changed meanwhile; the capture stays.',
  })
  @ApiParam({ name: 'id', description: 'Capture ID' })
  @ApiBody({ type: AppendNoteCaptureDto })
  async append(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: AppendNoteCaptureDto,
    @CurrentMcUuid() uuid: string,
  ): Promise<AppendNoteCaptureResponse> {
    return await this.documentsFacadeService.appendCapture(
      id,
      uuid,
      dto.documentId,
    );
  }
}
