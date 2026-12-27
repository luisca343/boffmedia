import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConsumes,
  ApiHeader,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { Request } from 'express';
import { JwtAuthGuard } from '@api/auth/jwt-auth.guard';
import { RolesGuard } from '@api/_utils/guards/roles.guard';
import { FullSessionGuard } from '@api/_utils/guards/full-session.guard';
import { STEP_UP_HEADER, StepUpGuard } from '@api/_utils/guards/step-up.guard';
import { Roles } from '@api/_utils/decorators/roles.decorator';
import {
  CurrentUser,
  type AuthPrincipal,
} from '@api/_utils/decorators/current-user.decorator';
import { USER_ROLES } from '@api/_utils/auth/roles.constants';
import { PacksDownloadsService } from './packs-downloads.service';
import { PacksService } from './packs.service';
import { PacksCatalogService } from './packs-catalog.service';
import { PacksMetaService } from './packs-meta.service';
import {
  CatalogCategoriesQueryDto,
  CatalogFilesQueryDto,
  CatalogProjectsQueryDto,
  CatalogSearchQueryDto,
  BlobPartQueryDto,
  CompleteBlobUploadDto,
  StartBlobUploadDto,
  LoaderVersionsQueryDto,
  CreatePackInviteDto,
  CreatePackDto,
  CreatePackVersionDto,
  GrantAccessDto,
  GrantUserAccessDto,
  ResolveFileDto,
  UpdatePackDto,
} from './dto/packs.dto';
import {
  PackAccessEntity,
  UserSearchHitEntity,
  AdminPackEntity,
  BlobPartEntity,
  BlobUploadEntity,
  BlobUploadStartEntity,
  CategoryEntity,
  GameVersionEntity,
  InviteCodeEntity,
  LoaderVersionEntity,
  ModFileEntity,
  ModProjectEntity,
  ModSearchHitEntity,
  ModSearchPageEntity,
  PackIdEntity,
  PackVersionEntity,
  ResolvedFileEntity,
} from './entities/packs.entity';
import { CLIENT, Clients } from '@api/_utils/decorators/clients.decorator';

// The dashboard's surface: pack authoring lives in the web app, not the
// launcher. Every route is admin-only and carries its own
// @UseGuards(JwtAuthGuard, RolesGuard); there is no class-level @Public() here,
// which is what keeps the guards effective.
@ApiTags('Packs | Admin')
// Pack authoring lives in the web dashboard (packs/desktop is the app's narrow
// publishing subset).
@Clients(CLIENT.WEB)
@Controller('packs/admin')
@UseGuards(JwtAuthGuard, FullSessionGuard, RolesGuard)
@Roles(USER_ROLES.BOFF_ADMIN, USER_ROLES.BOFF_ADMIN_RELEASE)
@ApiBearerAuth('JWT')
export class PacksController {
  constructor(
    private readonly packs: PacksService,
    private readonly downloads: PacksDownloadsService,
    private readonly catalog: PacksCatalogService,
    private readonly meta: PacksMetaService,
  ) {}

  private actorId(req: { user?: { userId?: number } }): number | null {
    return req.user?.userId ?? null;
  }

  @Get()
  @ApiOperation({ summary: 'Todos los packs' })
  @ApiResponse({ status: HttpStatus.OK, type: [AdminPackEntity] })
  async list(@Query('archived') archived?: string): Promise<AdminPackEntity[]> {
    return this.packs.listForAdmin(archived === 'true') as Promise<
      AdminPackEntity[]
    >;
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Un pack completo',
    description:
      'Incluye descripción y galería, que el listado omite — es lo que precarga el formulario de edición.',
  })
  @ApiResponse({ status: HttpStatus.OK, type: AdminPackEntity })
  async detail(@Param('id') id: string): Promise<AdminPackEntity> {
    return this.packs.adminPack(id) as Promise<AdminPackEntity>;
  }

  @Post()
  @ApiOperation({ summary: 'Crear un pack' })
  @ApiResponse({ status: HttpStatus.CREATED, type: PackIdEntity })
  async create(
    @Body() dto: CreatePackDto,
    @Req() req: { user?: { userId?: number } },
  ): Promise<PackIdEntity> {
    return this.packs.createPack(dto, this.actorId(req));
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Actualizar un pack' })
  async update(
    @Param('id') id: string,
    @Body() dto: UpdatePackDto,
    @Req() req: { user?: { userId?: number } },
  ): Promise<{ success: true }> {
    await this.packs.updatePack(id, dto, this.actorId(req));
    return { success: true };
  }

  // ── Override blobs ───────────────────────────────────────────────────────
  // Content-addressed and deliberately NOT scoped to a pack: two packs shipping
  // the same config file are the same bytes, and the launcher only ever asks
  // for a sha512. A version manifest referencing a blob that was never uploaded
  // is what made `override` files 404 at install time.

  @Get('blobs/:sha512')
  @ApiOperation({
    summary: '¿Está ya este blob en el servidor?',
    description:
      'Permite al dashboard saltarse la subida de un archivo ya presente.',
  })
  async blobStatus(
    @Param('sha512') sha512: string,
  ): Promise<{ present: boolean; sizeBytes: number | null }> {
    const size = await this.downloads.blobSize(sha512.toLowerCase());
    return { present: size !== null, sizeBytes: size };
  }

  @Post('blobs')
  @ApiOperation({
    summary: 'Subir un blob de override',
    description:
      'Cuerpo binario en crudo (application/octet-stream). El sha512 lo calcula el servidor a partir de los bytes recibidos; no se acepta el del cliente.',
  })
  @ApiConsumes('application/octet-stream')
  @ApiResponse({ status: HttpStatus.CREATED, type: BlobUploadEntity })
  async uploadBlob(
    @Req() req: Request,
    @CurrentUser() actor: AuthPrincipal,
  ): Promise<BlobUploadEntity> {
    return this.downloads.storeBlob(req, actor.userId);
  }

  // A file over 100 MB cannot arrive as one request: Cloudflare refuses the
  // body. These four routes take it in parts; see PacksDownloadsService.

  @Post('blobs/uploads')
  @ApiOperation({ summary: 'Empezar una subida por trozos' })
  @ApiResponse({ status: HttpStatus.CREATED, type: BlobUploadStartEntity })
  async startBlobUpload(
    @Body() dto: StartBlobUploadDto,
    @CurrentUser() actor: AuthPrincipal,
  ): Promise<BlobUploadStartEntity> {
    return this.downloads.startUpload(dto.size, actor.userId);
  }

  @Post('blobs/uploads/:uploadId/parts')
  @ApiOperation({
    summary: 'Subir un trozo',
    description:
      'Cuerpo binario en crudo. Repetir un trozo con el mismo `offset` lo sustituye.',
  })
  @ApiConsumes('application/octet-stream')
  @ApiResponse({ status: HttpStatus.CREATED, type: BlobPartEntity })
  async uploadBlobPart(
    @Param('uploadId') uploadId: string,
    @Query() query: BlobPartQueryDto,
    @Req() req: Request,
    @CurrentUser() actor: AuthPrincipal,
  ): Promise<BlobPartEntity> {
    return this.downloads.receivePart(
      uploadId,
      query.offset,
      req,
      actor.userId,
    );
  }

  @Post('blobs/uploads/:uploadId/complete')
  @ApiOperation({
    summary: 'Terminar una subida por trozos',
    description:
      'El servidor calcula el sha512 del archivo montado y solo lo publica si coincide con el anunciado.',
  })
  @ApiResponse({ status: HttpStatus.CREATED, type: BlobUploadEntity })
  async completeBlobUpload(
    @Param('uploadId') uploadId: string,
    @Body() dto: CompleteBlobUploadDto,
    @CurrentUser() actor: AuthPrincipal,
  ): Promise<BlobUploadEntity> {
    return this.downloads.completeUpload(uploadId, dto.sha512, actor.userId);
  }

  @Delete('blobs/uploads/:uploadId')
  @ApiOperation({ summary: 'Descartar una subida por trozos' })
  async abortBlobUpload(
    @Param('uploadId') uploadId: string,
    @CurrentUser() actor: AuthPrincipal,
  ): Promise<{ success: true }> {
    await this.downloads.abortUpload(uploadId, actor.userId);
    return { success: true };
  }

  // ── Mod catalog ──────────────────────────────────────────────────────────

  @Get('catalog/search')
  @ApiOperation({
    summary: 'Buscar proyectos en CurseForge o Modrinth',
    description:
      'Sin `query` devuelve el catálogo ordenado por `sort`, que es lo que permite navegar sin buscar.',
  })
  @ApiResponse({ status: HttpStatus.OK, type: ModSearchPageEntity })
  async catalogSearch(
    @Query() query: CatalogSearchQueryDto,
  ): Promise<ModSearchPageEntity> {
    return this.catalog.search(query);
  }

  @Get('catalog/categories')
  @ApiOperation({ summary: 'Categorías de la plataforma' })
  @ApiResponse({ status: HttpStatus.OK, type: [CategoryEntity] })
  async catalogCategories(
    @Query() query: CatalogCategoriesQueryDto,
  ): Promise<CategoryEntity[]> {
    return this.catalog.categories(query.platform, query.projectType ?? 'mod');
  }

  @Get('catalog/:platform/:projectId')
  @ApiOperation({ summary: 'Ficha completa de un proyecto' })
  @ApiResponse({ status: HttpStatus.OK, type: ModProjectEntity })
  async catalogProject(
    @Param('platform') platform: string,
    @Param('projectId') projectId: string,
  ): Promise<ModProjectEntity> {
    return this.catalog.project(platform, projectId);
  }

  @Get('catalog/projects')
  @ApiOperation({
    summary: 'Resumen de varios proyectos por id',
    description:
      'Una sola llamada por plataforma: es como se nombran las dependencias.',
  })
  @ApiResponse({ status: HttpStatus.OK, type: [ModSearchHitEntity] })
  async catalogProjects(
    @Query() query: CatalogProjectsQueryDto,
  ): Promise<ModSearchHitEntity[]> {
    return this.catalog.projectSummaries(
      query.platform,
      query.ids
        .split(',')
        .map((id) => id.trim())
        .filter(Boolean),
    );
  }

  // ── Version metadata ─────────────────────────────────────────────────────

  @Get('meta/minecraft')
  @ApiOperation({
    summary: 'Versiones de Minecraft',
    description: 'Desde el manifiesto de Mojang, cacheado en el servidor.',
  })
  @ApiResponse({ status: HttpStatus.OK, type: [GameVersionEntity] })
  async minecraftVersions(): Promise<GameVersionEntity[]> {
    return this.meta.gameVersions();
  }

  @Get('meta/loader')
  @ApiOperation({
    summary: 'Versiones de un modloader para una versión de Minecraft',
    description:
      'Forge y NeoForge publican maven XML sin CORS, así que el proxy del servidor es obligatorio.',
  })
  @ApiResponse({ status: HttpStatus.OK, type: [LoaderVersionEntity] })
  async loaderVersions(
    @Query() query: LoaderVersionsQueryDto,
  ): Promise<LoaderVersionEntity[]> {
    return this.meta.loaderVersions(query.loader, query.minecraft);
  }

  @Get('catalog/curseforge/:projectId/files')
  @ApiOperation({
    summary: 'Archivos de un mod de CurseForge',
    description:
      'downloadable=false significa que el autor no permite distribución por terceros: ese archivo no se puede instalar automáticamente.',
  })
  @ApiResponse({ status: HttpStatus.OK, type: [ModFileEntity] })
  async curseforgeFiles(
    @Param('projectId') projectId: string,
    @Query() query: CatalogFilesQueryDto,
  ): Promise<ModFileEntity[]> {
    return this.catalog.curseforgeFiles(
      projectId,
      query.gameVersion,
      query.loader,
      query.pageSize ?? 30,
    );
  }

  @Get('catalog/modrinth/:projectId/versions')
  @ApiOperation({ summary: 'Versiones de un proyecto de Modrinth' })
  @ApiResponse({ status: HttpStatus.OK, type: [ModFileEntity] })
  async modrinthVersions(
    @Param('projectId') projectId: string,
    @Query() query: CatalogFilesQueryDto,
  ): Promise<ModFileEntity[]> {
    return this.catalog.modrinthVersions(
      projectId,
      query.gameVersion,
      query.loader,
    );
  }

  @Post('catalog/resolve')
  @ApiOperation({
    summary: 'Resolver un origen a sha512 + tamaño',
    description:
      'PackFile.sha512 es obligatorio, pero CurseForge solo publica sha1/md5: para esos orígenes (y para url) el servidor descarga los bytes y los hashea. Puede tardar en archivos grandes.',
  })
  @ApiResponse({ status: HttpStatus.CREATED, type: ResolvedFileEntity })
  async resolveFile(@Body() dto: ResolveFileDto): Promise<ResolvedFileEntity> {
    return this.catalog.resolve(dto);
  }

  // ── Versions ─────────────────────────────────────────────────────────────

  @Get(':id/versions')
  @ApiOperation({ summary: 'Versiones de un pack' })
  @ApiResponse({ status: HttpStatus.OK, type: [PackVersionEntity] })
  async versions(@Param('id') id: string): Promise<PackVersionEntity[]> {
    return this.packs.listVersions(id) as Promise<PackVersionEntity[]>;
  }

  @Post(':id/versions')
  @ApiOperation({
    summary: 'Crear una versión (borrador)',
    description:
      'Valida el manifiesto completo con @boffmedia/pack-schema, el mismo esquema del que la app genera sus tipos de Rust.',
  })
  @ApiResponse({ status: HttpStatus.CREATED, type: PackIdEntity })
  async createVersion(
    @Param('id') id: string,
    @Body() dto: CreatePackVersionDto,
    @Req() req: { user?: { userId?: number } },
  ): Promise<PackIdEntity> {
    return this.packs.createVersion(id, dto, this.actorId(req));
  }

  @Get(':id/versions/:versionId')
  @ApiOperation({
    summary: 'Una versión con sus archivos',
    description:
      'Es el punto de partida de "clonar" y de la edición de borradores.',
  })
  async versionDetail(
    @Param('id') id: string,
    @Param('versionId') versionId: string,
  ): Promise<PackVersionEntity & { files: unknown[] }> {
    return this.packs.versionDetail(id, versionId) as Promise<
      PackVersionEntity & { files: unknown[] }
    >;
  }

  @Patch(':id/versions/:versionId')
  @ApiOperation({
    summary: 'Editar una versión en borrador',
    description:
      'Solo borradores: una versión publicada ya está instalada en los launchers y cambiar sus archivos rompería esas instalaciones.',
  })
  async updateVersion(
    @Param('id') id: string,
    @Param('versionId') versionId: string,
    @Body() dto: CreatePackVersionDto,
    @Req() req: { user?: { userId?: number } },
  ): Promise<{ success: true }> {
    await this.packs.updateVersion(id, versionId, dto, this.actorId(req));
    return { success: true };
  }

  @Delete(':id/versions/:versionId')
  @ApiOperation({ summary: 'Borrar una versión en borrador' })
  async deleteVersion(
    @Param('id') id: string,
    @Param('versionId') versionId: string,
    @Req() req: { user?: { userId?: number } },
  ): Promise<{ success: true }> {
    await this.packs.deleteVersion(id, versionId, this.actorId(req));
    return { success: true };
  }

  @Post(':id/versions/:versionId/publish')
  // Publishing is the moment a pack version starts being installed on other
  // people's machines. An admin session alone is a credential that has been
  // sitting in a browser for hours; a step-up says someone is at the keyboard.
  @UseGuards(StepUpGuard)
  @ApiHeader({
    name: STEP_UP_HEADER,
    description:
      'Token de confirmación reciente de doble factor (POST /auth/2fa/step-up).',
    required: true,
  })
  @ApiOperation({
    summary: 'Publicar una versión',
    description:
      'La hace visible a los launchers y la marca como la última del pack.',
  })
  async publish(
    @Param('id') id: string,
    @Param('versionId') versionId: string,
    @Req() req: { user?: { userId?: number } },
    @Query('allowRollback') allowRollback?: string,
  ): Promise<{ success: true }> {
    await this.packs.publishVersion(
      id,
      versionId,
      this.actorId(req),
      allowRollback === 'true',
    );
    return { success: true };
  }

  // ── Access ───────────────────────────────────────────────────────────────

  @Get(':id/access')
  @ApiOperation({
    summary: 'Quién puede instalar este pack',
    description:
      'Concesiones directas por cuenta, pre-concesiones heredadas a UUIDs sin cuenta todavía, y los eventos cuya participación deriva el acceso. Los miembros de un evento no tienen fila propia: el acceso se deriva en cada comprobación.',
  })
  @ApiResponse({ status: HttpStatus.OK, type: PackAccessEntity })
  async access(@Param('id') id: string): Promise<PackAccessEntity> {
    return this.packs.listAccess(id);
  }

  @Get('users/search')
  @ApiOperation({
    summary: 'Buscar cuentas por nombre o correo',
    description: 'Para el selector de concesiones. Máximo 10 resultados.',
  })
  @ApiResponse({ status: HttpStatus.OK, type: [UserSearchHitEntity] })
  async searchUsers(@Query('q') q?: string): Promise<UserSearchHitEntity[]> {
    return this.packs.searchUsers(q ?? '');
  }

  @Post(':id/access')
  @ApiOperation({ summary: 'Conceder acceso a una cuenta' })
  async grantToUser(
    @Param('id') id: string,
    @Body() dto: GrantUserAccessDto,
    @Req() req: { user?: { userId?: number } },
  ): Promise<{ success: true }> {
    await this.packs.grantToUser(id, dto.userId, this.actorId(req));
    return { success: true };
  }

  // ownership-ok: admin-gated, not owner-gated, and deliberately so - any release
  // admin may administer any pack. The class carries @UseGuards(JwtAuthGuard,
  // FullSessionGuard, RolesGuard) + @Roles(BOFF_ADMIN, BOFF_ADMIN_RELEASE); the
  // caller's identity is recorded as the audit actor.
  @Delete(':id/access/user/:userId')
  @ApiOperation({
    summary: 'Revocar el acceso de una cuenta',
    description:
      '`?source=admin|invite` revoca solo esa concesión; sin él, todas.',
  })
  async revokeFromUser(
    @Param('id') id: string,
    @Param('userId', ParseIntPipe) userId: number,
    @Req() req: { user?: { userId?: number } },
    @Query('source') source?: string,
  ): Promise<{ success: true }> {
    if (source !== undefined && source !== 'admin' && source !== 'invite') {
      throw new BadRequestException('source debe ser admin o invite');
    }
    await this.packs.revokeFromUser(id, userId, this.actorId(req), source);
    return { success: true };
  }

  @Post(':id/access/legacy')
  @ApiOperation({
    summary: 'Pre-conceder acceso a un UUID de Minecraft sin cuenta',
    description:
      'Para un jugador que todavía no se ha registrado. Se convierte en concesión real cuando vincule ese UUID.',
  })
  async grant(
    @Param('id') id: string,
    @Body() dto: GrantAccessDto,
    @Req() req: { user?: { userId?: number } },
  ): Promise<{ success: true }> {
    await this.packs.grant(id, dto.uuid, this.actorId(req));
    return { success: true };
  }

  // ownership-ok: same class-level admin gate as the route above.
  @Delete(':id/access/legacy/:uuid')
  @ApiOperation({ summary: 'Revocar una pre-concesión a un UUID' })
  async revoke(
    @Param('id') id: string,
    @Param('uuid') uuid: string,
    @Req() req: { user?: { userId?: number } },
  ): Promise<{ success: true }> {
    await this.packs.revoke(id, uuid, this.actorId(req));
    return { success: true };
  }

  // ── Invites ──────────────────────────────────────────────────────────────

  @Get(':id/invites')
  @ApiOperation({ summary: 'Invitaciones de un pack' })
  async invites(@Param('id') id: string) {
    return this.packs.listInvites(id);
  }

  @Post(':id/invites')
  @ApiOperation({ summary: 'Crear una invitación' })
  @ApiResponse({ status: HttpStatus.CREATED, type: InviteCodeEntity })
  async createInvite(
    @Param('id') id: string,
    @Body() dto: CreatePackInviteDto,
    @Req() req: { user?: { userId?: number } },
  ): Promise<InviteCodeEntity> {
    return this.packs.createInvite(
      id,
      dto.maxUses ?? 1,
      dto.expiresAt ?? null,
      this.actorId(req),
    );
  }

  @Delete('invites/:code')
  @ApiOperation({ summary: 'Revocar una invitación' })
  async revokeInvite(
    @Param('code') code: string,
    @Req() req: { user?: { userId?: number } },
  ): Promise<{ success: true }> {
    await this.packs.revokeInvite(code, this.actorId(req));
    return { success: true };
  }

  // ── Audit ────────────────────────────────────────────────────────────────

  @Get(':id/audit')
  @ApiOperation({ summary: 'Registro de auditoría del pack' })
  async audit(@Param('id') id: string, @Query('limit') limit?: string) {
    return this.packs.listAudit(id, limit ? Number(limit) : 50);
  }
}
