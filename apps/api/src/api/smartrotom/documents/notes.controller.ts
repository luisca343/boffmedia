import {
  Body,
  Controller,
  Get,
  Param,
  Query,
  ParseIntPipe,
  Post,
  Put,
  Patch,
  Delete,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBody,
  ApiQuery,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { CurrentMcUuid } from '@api/_utils/decorators/current-user.decorator';
import { Public } from '@api/_utils/decorators/public.decorator';
import {
  DocumentsFacadeService,
  CreateNoteWithUserRequest,
} from './documents.facade.service';
import { UpdateDocumentRequest } from './services/document.service';

import {
  CreateDocumentDto,
  UpdateDocumentDto,
  AddNoteToUserDto,
  AddNoteHolderDto,
  SetNoteRoleDto,
} from './dto/document.dto';
import { NoteSearchQueryDto } from './dto/note-search-query.dto';
import { PlayerSearchQueryDto } from './dto/player-search-query.dto';

import {
  Document,
  NotePreview,
  NoteLinkIndexEntry,
  NoteSearchHit,
  NoteHolder,
  NotePlayer,
  NotePublicLink,
  NoteTurnState,
  NoteTurnReleased,
  NoteTurnRequested,
  PublicNote,
  CreateNoteResponse,
  SaveDocumentResponse,
} from './entities/document.entity';
import { SuccessResponse } from '@api/_utils/entities/common-response.entity';

/**
 * Notes.
 *
 * The owner is the authenticated principal's Minecraft uuid and nothing else.
 * Taking it from the URL or the body (`GET all/:uuid`, `POST create { uuid }`)
 * lets an unauthenticated caller read, edit and permanently purge anybody's
 * notes by guessing an integer, so no route does. The only one reachable
 * without a session reads a note by its unguessable public-link token
 * (`public/:token`), never by integer id.
 *
 * Roles (rotom_user_documents.role): viewer reads, editor changes title and
 * content, owner does everything else (delete, purge, share, public link,
 * folder, pin, type). The service enforces them; the routes only pass the
 * caller's uuid.
 *
 * Do not reintroduce `:uuid` variants of these routes as a compatibility shim:
 * they are a second, unguarded way into the same data.
 */
@ApiTags('SmartRotom | Documents')
@ApiBearerAuth()
@Controller('smartrotom/documents')
export class NotesController {
  constructor(
    private readonly documentsFacadeService: DocumentsFacadeService,
  ) {}

  @Get('document/:id')
  @ApiOperation({
    summary:
      'Get a note the caller holds (any role), with role, revision and edit turn',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Document retrieved successfully.',
    type: Document,
  })
  @ApiResponse({
    status: HttpStatus.FORBIDDEN,
    description: 'The caller does not hold this note.',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Document not found.',
  })
  @ApiParam({ name: 'id', description: 'Document ID' })
  async getDocument(
    @Param('id', ParseIntPipe) id: number,
    @CurrentMcUuid() uuid: string,
  ): Promise<Document> {
    return await this.documentsFacadeService.getDocumentById(id, uuid);
  }

  @Public()
  @Get('public/:token')
  @ApiOperation({
    summary: 'Read a note through its public link (no session needed)',
  })
  @ApiResponse({ status: HttpStatus.OK, type: PublicNote })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'The link does not exist or was turned off.',
  })
  @ApiParam({ name: 'token', description: 'Public link token' })
  async getPublicNote(@Param('token') token: string): Promise<PublicNote> {
    return await this.documentsFacadeService.getPublicByToken(token);
  }

  @Get('players')
  @ApiOperation({
    summary: 'Find players by name prefix to share a note with (max 10)',
  })
  @ApiResponse({ status: HttpStatus.OK, type: [NotePlayer] })
  async searchPlayers(
    @Query() query: PlayerSearchQueryDto,
    @CurrentMcUuid() uuid: string,
  ): Promise<NotePlayer[]> {
    return await this.documentsFacadeService.searchPlayers(query.q, uuid);
  }

  @Post('document')
  @ApiOperation({ summary: 'Create a new document owned by the caller' })
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: 'Document created successfully.',
    type: Document,
  })
  @ApiBody({ type: CreateDocumentDto })
  async createDocument(
    @Body() createDocumentDto: CreateDocumentDto,
    @CurrentMcUuid() uuid: string,
  ): Promise<Document> {
    const createDocumentRequest: CreateNoteWithUserRequest = {
      title: createDocumentDto.title,
      content: createDocumentDto.content,
      type: createDocumentDto.type,
      uuid,
    };
    const created = await this.documentsFacadeService.createNoteWithUser(
      createDocumentRequest,
    );
    return await this.documentsFacadeService.getDocumentById(created.id, uuid);
  }

  @Put('document/:id')
  @ApiOperation({ summary: 'Update a document the caller owns' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Document updated successfully.',
    type: Document,
  })
  @ApiResponse({
    status: HttpStatus.FORBIDDEN,
    description:
      'Not a holder, a viewer, or an editor touching an owner-only field.',
  })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    description:
      'baseRevision is stale (another save landed first): plain 409, reload the note.',
  })
  @ApiParam({ name: 'id', description: 'Document ID' })
  @ApiBody({ type: UpdateDocumentDto })
  async updateDocument(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateDocumentDto: UpdateDocumentDto,
    @CurrentMcUuid() uuid: string,
  ): Promise<Document> {
    const updateDocumentRequest: UpdateDocumentRequest = {
      title: updateDocumentDto.title,
      content: updateDocumentDto.content,
      type: updateDocumentDto.type,
      public: updateDocumentDto.public,
      pinned: updateDocumentDto.pinned,
      folderId: updateDocumentDto.folderId,
      baseRevision: updateDocumentDto.baseRevision,
    };
    return await this.documentsFacadeService.updateDocument(
      id,
      uuid,
      updateDocumentRequest,
    );
  }

  @Post('document/:id/restore')
  @ApiOperation({ summary: 'Restore a soft-deleted document from the trash' })
  @ApiResponse({ status: HttpStatus.OK, type: Document })
  @ApiParam({ name: 'id', description: 'Document ID' })
  async restoreDocument(
    @Param('id', ParseIntPipe) id: number,
    @CurrentMcUuid() uuid: string,
  ): Promise<Document> {
    return await this.documentsFacadeService.restoreDocument(id, uuid);
  }

  @Delete('document/:id/purge')
  @ApiOperation({ summary: 'Permanently delete a document the caller owns' })
  @ApiResponse({ status: HttpStatus.OK, type: SuccessResponse })
  @ApiParam({ name: 'id', description: 'Document ID' })
  async purgeDocument(
    @Param('id', ParseIntPipe) id: number,
    @CurrentMcUuid() uuid: string,
  ): Promise<SuccessResponse> {
    return await this.documentsFacadeService.purgeDocument(id, uuid);
  }

  @Get('document/:id/holders')
  @ApiOperation({
    summary: 'List everyone with access to a note, owner first, with roles',
  })
  @ApiResponse({ status: HttpStatus.OK, type: [NoteHolder] })
  @ApiParam({ name: 'id', description: 'Document ID' })
  async getHolders(
    @Param('id', ParseIntPipe) id: number,
    @CurrentMcUuid() uuid: string,
  ): Promise<NoteHolder[]> {
    return await this.documentsFacadeService.getHolders(id, uuid);
  }

  @Post('document/:id/public-link')
  @ApiOperation({
    summary: 'Owner turns the public link on (idempotent) and gets its token',
  })
  @ApiResponse({ status: HttpStatus.CREATED, type: NotePublicLink })
  @ApiParam({ name: 'id', description: 'Document ID' })
  async enablePublicLink(
    @Param('id', ParseIntPipe) id: number,
    @CurrentMcUuid() uuid: string,
  ): Promise<NotePublicLink> {
    return await this.documentsFacadeService.enablePublicLink(id, uuid);
  }

  @Delete('document/:id/public-link')
  @ApiOperation({ summary: 'Owner turns the public link off at once' })
  @ApiResponse({ status: HttpStatus.OK, type: SuccessResponse })
  @ApiParam({ name: 'id', description: 'Document ID' })
  async disablePublicLink(
    @Param('id', ParseIntPipe) id: number,
    @CurrentMcUuid() uuid: string,
  ): Promise<SuccessResponse> {
    return await this.documentsFacadeService.disablePublicLink(id, uuid);
  }

  @Post('document/:id/turn')
  @ApiOperation({
    summary: 'Take the edit turn (free, lapsed or already yours)',
  })
  @ApiResponse({ status: HttpStatus.CREATED, type: NoteTurnState })
  @ApiParam({ name: 'id', description: 'Document ID' })
  async takeTurn(
    @Param('id', ParseIntPipe) id: number,
    @CurrentMcUuid() uuid: string,
  ): Promise<NoteTurnState> {
    return await this.documentsFacadeService.takeTurn(id, uuid);
  }

  @Post('document/:id/turn/heartbeat')
  @ApiOperation({ summary: 'Keep the edit turn alive (90 s from now)' })
  @ApiResponse({ status: HttpStatus.CREATED, type: NoteTurnState })
  @ApiParam({ name: 'id', description: 'Document ID' })
  async heartbeatTurn(
    @Param('id', ParseIntPipe) id: number,
    @CurrentMcUuid() uuid: string,
  ): Promise<NoteTurnState> {
    return await this.documentsFacadeService.heartbeatTurn(id, uuid);
  }

  @Post('document/:id/turn/request')
  @ApiOperation({
    summary: 'Ask the current editor to pass the turn (notification bell)',
  })
  @ApiResponse({ status: HttpStatus.CREATED, type: NoteTurnRequested })
  @ApiParam({ name: 'id', description: 'Document ID' })
  async requestTurn(
    @Param('id', ParseIntPipe) id: number,
    @CurrentMcUuid() uuid: string,
  ): Promise<NoteTurnRequested> {
    return await this.documentsFacadeService.requestTurn(id, uuid);
  }

  @Delete('document/:id/turn')
  @ApiOperation({ summary: 'Give the edit turn up' })
  @ApiResponse({ status: HttpStatus.OK, type: NoteTurnReleased })
  @ApiParam({ name: 'id', description: 'Document ID' })
  async releaseTurn(
    @Param('id', ParseIntPipe) id: number,
    @CurrentMcUuid() uuid: string,
  ): Promise<NoteTurnReleased> {
    return await this.documentsFacadeService.releaseTurn(id, uuid);
  }

  @Get('document/:id/shares')
  @ApiOperation({ summary: 'List UUIDs a document is shared with' })
  @ApiResponse({ status: HttpStatus.OK, type: [String] })
  @ApiParam({ name: 'id', description: 'Document ID' })
  async getDocumentShares(
    @Param('id', ParseIntPipe) id: number,
    @CurrentMcUuid() uuid: string,
  ): Promise<string[]> {
    // Reading the share list is itself an ownership-gated read.
    await this.documentsFacadeService.getHeldDocument(id, uuid);
    return await this.documentsFacadeService.getDocumentShares(id);
  }

  @Delete('document/:id')
  @ApiOperation({ summary: 'Move a document the caller owns to the trash' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Document deleted successfully.',
    type: SuccessResponse,
  })
  @ApiParam({ name: 'id', description: 'Document ID' })
  async deleteDocument(
    @Param('id', ParseIntPipe) id: number,
    @CurrentMcUuid() uuid: string,
  ): Promise<SuccessResponse> {
    return await this.documentsFacadeService.deleteDocument(id, uuid);
  }

  @Get('trash')
  @ApiOperation({ summary: "Get the caller's soft-deleted notes" })
  @ApiResponse({ status: HttpStatus.OK, type: [NotePreview] })
  async getTrash(@CurrentMcUuid() uuid: string): Promise<NotePreview[]> {
    return await this.documentsFacadeService.getTrashedNotes(uuid);
  }

  @Get('trash/retention')
  @ApiOperation({
    summary: 'Days a trashed note is kept before it is deleted (0 = never)',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    schema: {
      type: 'object',
      properties: { days: { type: 'number', example: 30 } },
      required: ['days'],
    },
  })
  getTrashRetention(): { days: number } {
    return { days: this.documentsFacadeService.getTrashRetentionDays() };
  }

  @Get('notes')
  @ApiOperation({ summary: "Get the caller's notes" })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Notes retrieved successfully.',
    type: [NotePreview],
  })
  async getNotes(@CurrentMcUuid() uuid: string): Promise<NotePreview[]> {
    return await this.documentsFacadeService.getUserNotes(uuid);
  }

  @Get('index')
  @ApiOperation({
    summary: "Get the caller's link index (wiki links and snippet per note)",
  })
  @ApiResponse({ status: HttpStatus.OK, type: [NoteLinkIndexEntry] })
  async getLinkIndex(
    @CurrentMcUuid() uuid: string,
  ): Promise<NoteLinkIndexEntry[]> {
    return await this.documentsFacadeService.getLinkIndex(uuid);
  }

  @Get('search')
  @ApiOperation({ summary: "Search titles and bodies of the caller's notes" })
  @ApiResponse({ status: HttpStatus.OK, type: [NoteSearchHit] })
  async searchNotes(
    @Query() query: NoteSearchQueryDto,
    @CurrentMcUuid() uuid: string,
  ): Promise<NoteSearchHit[]> {
    return await this.documentsFacadeService.searchNotes(uuid, query.q);
  }

  @Post('create')
  @ApiOperation({ summary: 'Create a note owned by the caller' })
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: 'Note created successfully.',
    type: CreateNoteResponse,
  })
  @ApiBody({ type: CreateDocumentDto })
  async createNote(
    @Body() body: CreateDocumentDto,
    @CurrentMcUuid() uuid: string,
  ): Promise<CreateNoteResponse> {
    const createNoteRequest: CreateNoteWithUserRequest = {
      title: body.title,
      content: body.content,
      type: body.type,
      uuid,
    };
    return await this.documentsFacadeService.createNoteWithUser(
      createNoteRequest,
    );
  }

  @Post('save/:id')
  @ApiOperation({ summary: 'Save a note (create or update)' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Note saved successfully.',
    type: SaveDocumentResponse,
  })
  @ApiParam({ name: 'id', description: 'Note ID (0 for new note)' })
  @ApiBody({ type: CreateDocumentDto })
  async saveNote(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: CreateDocumentDto,
    @CurrentMcUuid() uuid: string,
  ): Promise<SaveDocumentResponse> {
    return await this.documentsFacadeService.saveDocument(
      id,
      uuid,
      body.title,
      body.content,
      body.type,
    );
  }

  @Post('note/user')
  @ApiOperation({
    summary:
      'Owner shares a note with a player as editor or viewer (or changes their role)',
  })
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: 'Note shared successfully.',
    type: SuccessResponse,
  })
  @ApiBody({ type: AddNoteHolderDto })
  async addNoteToUser(
    @Body() dto: AddNoteHolderDto,
    @CurrentMcUuid() uuid: string,
  ): Promise<SuccessResponse> {
    return await this.documentsFacadeService.shareWith(
      dto.documentId,
      uuid,
      dto.uuid,
      dto.role,
    );
  }

  @Patch('note/user')
  @ApiOperation({ summary: "Owner changes a sharee's role" })
  @ApiResponse({ status: HttpStatus.OK, type: SuccessResponse })
  @ApiBody({ type: SetNoteRoleDto })
  async setNoteRole(
    @Body() dto: SetNoteRoleDto,
    @CurrentMcUuid() uuid: string,
  ): Promise<SuccessResponse> {
    return await this.documentsFacadeService.setHolderRole(
      dto.documentId,
      uuid,
      dto.uuid,
      dto.role,
    );
  }

  @Delete('note/user/me')
  @ApiOperation({
    summary: "A sharee drops their own access ('Dejar de ver esta nota')",
  })
  @ApiResponse({ status: HttpStatus.OK, type: SuccessResponse })
  @ApiQuery({ name: 'documentId', description: 'Document ID' })
  async leaveNote(
    @Query('documentId', ParseIntPipe) documentId: number,
    @CurrentMcUuid() uuid: string,
  ): Promise<SuccessResponse> {
    return await this.documentsFacadeService.leaveNote(documentId, uuid);
  }

  @Delete('note/user')
  @ApiOperation({ summary: 'Owner removes a sharee from a note' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Note removed from user successfully.',
    type: SuccessResponse,
  })
  @ApiBody({ type: AddNoteToUserDto })
  async removeNoteFromUser(
    @Body() removeNoteDto: AddNoteToUserDto,
    @CurrentMcUuid() uuid: string,
  ): Promise<SuccessResponse> {
    return await this.documentsFacadeService.unshare(
      removeNoteDto.documentId,
      uuid,
      removeNoteDto.uuid,
    );
  }
}
