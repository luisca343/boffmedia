import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Throttle } from '@nestjs/throttler';
import {
  ApiBody,
  ApiConsumes,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Public } from '@api/_utils/decorators/public.decorator';
import { RookerService } from './rooker.service';
import { RookerTodayService } from './services/rooker-today.service';
import { RookerSafetyService } from './services/rooker-safety.service';
import { RookerPhotoStorageService } from './services/rooker-photo-storage.service';
import {
  FURRET_PHOTO_FIELD,
  FURRET_PHOTO_UPLOAD,
} from '../documents/furret-photo-upload';
import {
  CurrentMcUuid,
  CurrentMcUuidOptional,
  CurrentUser,
} from '@api/_utils/decorators/current-user.decorator';
import type { AuthPrincipal } from '@api/_utils/decorators/current-user.decorator';
import { OptionalAuth } from '@api/_utils/decorators/optional-auth.decorator';
import { ContentBanGuard } from '../../boffmedia/moderation/content-ban.guard';
import { RequireSession } from '@api/_utils/decorators/require-session.decorator';
import {
  ActorDto,
  BookmarksQueryDto,
  CreatePostDto,
  DisplayPrefsDto,
  FeedQueryDto,
  FollowDto,
  FollowListQueryDto,
  InboxQueryDto,
  MarkRookerReadDto,
  MeQueryDto,
  NewSinceQueryDto,
  ProfilePostsQueryDto,
  ProfileQueryDto,
  ReactDto,
  RelationDto,
  SearchQueryDto,
  SuggestionsQueryDto,
  TrendsQueryDto,
  UpdateProfileDto,
  ViewerQueryDto,
  VoteDto,
} from './dto/rooker.dto';
import {
  RookerDeleteResultEntity,
  RookerDisplayPrefsEntity,
  RookerFeedEntity,
  RookerFollowListEntity,
  RookerFollowResultEntity,
  RookerNewPostsEntity,
  RookerNotificationListEntity,
  RookerPostEntity,
  RookerReadResultEntity,
  RookerProfileEntity,
  RookerProfilePinEntity,
  RookerRelationEntity,
  RookerSearchEntity,
  RookerSuggestionListEntity,
  RookerTodayEntity,
  RookerThreadEntity,
  RookerTrendListEntity,
  RookerUploadEntity,
} from './entities/rooker.entity';

@ApiTags('SmartRotom | Rooker')
// The timeline, profiles and search are public reads. Everything that writes
// takes the acting player from the session, never `dto.uuid` — that lets any
// caller post, follow, react or DELETE A TRINO as anybody else, with no account
// at all.
@Public()
@Controller('smartrotom/rooker')
export class RookerController {
  constructor(
    private readonly rookerService: RookerService,
    private readonly todayService: RookerTodayService,
    private readonly safetyService: RookerSafetyService,
    private readonly photoStorage: RookerPhotoStorageService,
  ) {}

  // ==================== FEED ====================

  // D9: the viewer (bookmarked / myReaction / retrinoed flags, who is followed)
  // comes from the session, never from a query uuid. @RequireSession flips the
  // class-level @Public() so passport runs; @OptionalAuth lets an anonymous
  // reader through with no viewer.
  @RequireSession()
  @OptionalAuth()
  @Get('feed')
  @ApiOperation({
    summary:
      'Timeline. parati = every non-reply trino (pinned first, then newest). ' +
      'siguiendo = trinos authored or retrinoed by the uuids the viewer follows.',
  })
  @ApiResponse({ status: HttpStatus.OK, type: RookerFeedEntity })
  async getFeed(
    @Query() query: FeedQueryDto,
    @CurrentMcUuidOptional() viewer?: string,
  ): Promise<RookerFeedEntity> {
    return this.rookerService.getFeed(
      query.tab ?? 'parati',
      viewer,
      query.limit ?? 20,
      query.offset ?? 0,
      query.type,
    ) as unknown as Promise<RookerFeedEntity>;
  }

  // Declared before `posts/:id` (and next to `feed`): literal paths first. Same viewer rule as
  // the feed (D9) — an anonymous reader gets "parati" counts and zero for "siguiendo".
  @RequireSession()
  @OptionalAuth()
  @Get('feed/new')
  @ApiOperation({
    summary:
      '«N trinos nuevos»: count of top-level, non-pinned trinos newer than `since` on the tab, ' +
      'plus up to three authors. Read on window focus and manual refresh, never polled.',
  })
  @ApiResponse({ status: HttpStatus.OK, type: RookerNewPostsEntity })
  async getNewSince(
    @Query() query: NewSinceQueryDto,
    @CurrentMcUuidOptional() viewer?: string,
  ): Promise<RookerNewPostsEntity> {
    return this.rookerService.getNewSince(
      query.since,
      query.tab ?? 'parati',
      viewer,
      query.type,
    ) as unknown as Promise<RookerNewPostsEntity>;
  }

  // ==================== DISCOVERY (before /posts/:id — literal paths first) ====

  @Get('trends')
  @ApiOperation({
    summary:
      'Derived trends: #tags on trinos from the last 7 days, by post count.',
  })
  @ApiResponse({ status: HttpStatus.OK, type: RookerTrendListEntity })
  async getTrends(
    @Query() query: TrendsQueryDto,
  ): Promise<RookerTrendListEntity> {
    return this.rookerService.getTrends(query.limit ?? 10);
  }

  // D9: the viewer (follow flags, reaction flags) comes from the session; a guest reads it too.
  @RequireSession()
  @OptionalAuth()
  @Get('today')
  @ApiOperation({
    summary:
      '«Hoy en el nido»: the trino with the most reactions in the last 24 h and the players ' +
      'connected now (followed first). Read when the idle pane opens, never polled.',
  })
  @ApiResponse({ status: HttpStatus.OK, type: RookerTodayEntity })
  async getToday(
    @CurrentMcUuidOptional() viewer?: string,
  ): Promise<RookerTodayEntity> {
    return this.todayService.getToday(
      viewer,
    ) as unknown as Promise<RookerTodayEntity>;
  }

  @RequireSession()
  @OptionalAuth()
  @Get('suggestions')
  @ApiOperation({
    summary: 'Who to follow — profiles the viewer does not follow yet.',
  })
  @ApiResponse({ status: HttpStatus.OK, type: RookerSuggestionListEntity })
  async getSuggestions(
    @Query() query: SuggestionsQueryDto,
    @CurrentMcUuidOptional() viewer?: string,
  ): Promise<RookerSuggestionListEntity> {
    return this.rookerService.getSuggestions(viewer, query.limit ?? 5);
  }

  @RequireSession()
  @OptionalAuth()
  @Get('search')
  @ApiOperation({
    summary: 'LIKE search over handles/display names, trino text and tags.',
  })
  @ApiResponse({ status: HttpStatus.OK, type: RookerSearchEntity })
  async search(
    @Query() query: SearchQueryDto,
    @CurrentMcUuidOptional() viewer?: string,
  ): Promise<RookerSearchEntity> {
    return this.rookerService.search(
      query.q,
      viewer,
    ) as unknown as Promise<RookerSearchEntity>;
  }

  // The inbox belongs to the session: a query uuid is ignored, so nobody can read
  // another player's notifications by naming them.
  @RequireSession()
  @Get('notifications')
  @ApiOperation({
    summary:
      'Rooker inbox: type "rooker" rows grouped per trino, filterable by kind, with the unread count.',
  })
  @ApiResponse({ status: HttpStatus.OK, type: RookerNotificationListEntity })
  @ApiResponse({ status: HttpStatus.UNAUTHORIZED, description: 'No session' })
  async getNotifications(
    @Query() query: InboxQueryDto,
    @CurrentMcUuid() ownerUuid: string,
  ): Promise<RookerNotificationListEntity> {
    return this.rookerService.getNotifications(
      ownerUuid,
      query.kind ?? 'todas',
      query.limit ?? 20,
      query.offset ?? 0,
    ) as unknown as Promise<RookerNotificationListEntity>;
  }

  // Marks only the caller's type "rooker" rows: the generic read-all on the platform
  // notifications route would also clear every other app's bell rows.
  @RequireSession()
  @Post('notifications/read')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      "Mark the caller's Rooker notifications read (the given ids, or all of them).",
  })
  @ApiBody({ type: MarkRookerReadDto })
  @ApiResponse({ status: HttpStatus.OK, type: RookerReadResultEntity })
  @ApiResponse({ status: HttpStatus.UNAUTHORIZED, description: 'No session' })
  async markNotificationsRead(
    @Body() dto: MarkRookerReadDto,
    @CurrentMcUuid() ownerUuid: string,
  ): Promise<RookerReadResultEntity> {
    await this.rookerService.markNotificationsRead(ownerUuid, dto.ids);
    return { ok: true };
  }

  // Private to the session, like the inbox: a query uuid is ignored.
  @RequireSession()
  @Get('bookmarks')
  @ApiOperation({ summary: 'Trinos the user bookmarked, newest first.' })
  @ApiResponse({ status: HttpStatus.OK, type: RookerFeedEntity })
  @ApiResponse({ status: HttpStatus.UNAUTHORIZED, description: 'No session' })
  async getBookmarks(
    @Query() query: BookmarksQueryDto,
    @CurrentMcUuid() ownerUuid: string,
  ): Promise<RookerFeedEntity> {
    return this.rookerService.getBookmarks(
      ownerUuid,
      query.limit ?? 20,
      query.offset ?? 0,
    ) as unknown as Promise<RookerFeedEntity>;
  }

  // ==================== PROFILES ====================

  // ContentBanGuard: a banned account cannot rewrite its handle, bio or link either (W1).
  @RequireSession()
  @UseGuards(ContentBanGuard)
  @Patch('profile')
  @ApiOperation({
    summary: 'Upsert your own profile. 409 if the handle is taken.',
  })
  @ApiBody({ type: UpdateProfileDto })
  @ApiResponse({ status: HttpStatus.OK, type: RookerProfileEntity })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    description: 'Handle already taken',
  })
  @ApiResponse({
    status: HttpStatus.FORBIDDEN,
    description:
      'MODERATION_CONTENT_BANNED — the account is under a content ban',
  })
  async updateProfile(
    @Body() dto: UpdateProfileDto,
    @CurrentMcUuid() actorUuid: string,
  ): Promise<RookerProfileEntity> {
    return this.rookerService.updateProfile({
      ...dto,
      uuid: actorUuid,
    }) as unknown as Promise<RookerProfileEntity>;
  }

  // Pantalla follows the player across devices. Own preferences only (the actor is the
  // session), so no ContentBanGuard: a sanctioned player can still set how Rooker looks.
  // Its own literal path, so it never reads as a `profile/:handle` GET.
  @RequireSession()
  @Patch('profile/display')
  @ApiOperation({
    summary:
      'Save your Pantalla preferences (style, ink, density, reactions) on the account. ' +
      'The four values are replaced together; 400 for any value outside its set.',
  })
  @ApiBody({ type: DisplayPrefsDto })
  @ApiResponse({ status: HttpStatus.OK, type: RookerDisplayPrefsEntity })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'The player has no Rooker profile yet',
  })
  async setDisplayPrefs(
    @Body() dto: DisplayPrefsDto,
    @CurrentMcUuid() actorUuid: string,
  ): Promise<RookerDisplayPrefsEntity> {
    return this.rookerService.setDisplayPrefs(actorUuid, dto);
  }

  // Declared BEFORE `profile/:handle` would be reachable as `me`, but it lives on its
  // own path so ordering is not load-bearing. The client knows its uuid, never its
  // handle — the seeder may have suffixed it to dodge a collision — so it cannot
  // address its own profile through the handle route without asking first.
  // S1: the trainer comes from the session (D9), never from a query uuid; a guest gets null.
  @RequireSession()
  @OptionalAuth()
  @Get('me')
  @ApiOperation({
    summary:
      "The signed-in trainer's own profile, resolved from the session (null for a guest).",
  })
  @ApiResponse({
    status: HttpStatus.OK,
    type: RookerProfileEntity,
    description: 'Null when the trainer has no Rooker profile yet.',
  })
  async getMe(
    @Query() _query: MeQueryDto,
    @CurrentMcUuidOptional() viewer?: string,
  ): Promise<RookerProfileEntity | null> {
    if (!viewer) return null;
    return this.rookerService.getMe(
      viewer,
    ) as unknown as Promise<RookerProfileEntity | null>;
  }

  // ownership-ok: public by design - require-session.decorator.ts states the model:
  // Rooker's timeline is readable by anyone, while posting, following and deleting
  // are not.
  @RequireSession()
  @OptionalAuth()
  @Get('profile/:handle')
  @ApiOperation({
    summary:
      'Profile + counts + real derived trainer stats (pokédex & battle log).',
  })
  @ApiParam({ name: 'handle', example: 'luisca' })
  @ApiResponse({ status: HttpStatus.OK, type: RookerProfileEntity })
  async getProfile(
    @Param('handle') handle: string,
    @Query() _query: ProfileQueryDto,
    @CurrentMcUuidOptional() viewer?: string,
  ): Promise<RookerProfileEntity> {
    return this.rookerService.getProfile(
      handle,
      viewer,
    ) as unknown as Promise<RookerProfileEntity>;
  }

  // ownership-ok: public by design - same social-timeline model. The viewer/uuid
  // query param is a like-state hint, not an authorization input.
  @RequireSession()
  @OptionalAuth()
  @Get('profile/:handle/posts')
  @ApiOperation({ summary: "A user's trinos, filtered by tab." })
  @ApiParam({ name: 'handle', example: 'luisca' })
  @ApiResponse({ status: HttpStatus.OK, type: RookerFeedEntity })
  async getProfilePosts(
    @Param('handle') handle: string,
    @Query() query: ProfilePostsQueryDto,
    @CurrentMcUuidOptional() viewer?: string,
  ): Promise<RookerFeedEntity> {
    return this.rookerService.getProfilePosts(
      handle,
      query.tab ?? 'trinos',
      viewer,
      query.limit ?? 20,
      query.offset ?? 0,
    ) as unknown as Promise<RookerFeedEntity>;
  }

  // ownership-ok: public by design - the social graph is as public as the profile
  // (`profile/:handle`) and the counts it shows. The viewer only colours the Seguir state.
  @RequireSession()
  @OptionalAuth()
  @Get('profile/:handle/followers')
  @ApiOperation({
    summary:
      'Who follows a player, newest first, with the reader’s own follow state on every row.',
  })
  @ApiParam({ name: 'handle', example: 'luisca' })
  @ApiResponse({ status: HttpStatus.OK, type: RookerFollowListEntity })
  async getFollowers(
    @Param('handle') handle: string,
    @Query() query: FollowListQueryDto,
    @CurrentMcUuidOptional() viewer?: string,
  ): Promise<RookerFollowListEntity> {
    return this.rookerService.getFollowList(
      'followers',
      handle,
      viewer,
      query.limit ?? 20,
      query.offset ?? 0,
    ) as unknown as Promise<RookerFollowListEntity>;
  }

  // ownership-ok: public by design - same social-graph model as `followers`.
  @RequireSession()
  @OptionalAuth()
  @Get('profile/:handle/following')
  @ApiOperation({
    summary:
      'Whom a player follows, newest first, with the reader’s own follow state on every row.',
  })
  @ApiParam({ name: 'handle', example: 'luisca' })
  @ApiResponse({ status: HttpStatus.OK, type: RookerFollowListEntity })
  async getFollowing(
    @Param('handle') handle: string,
    @Query() query: FollowListQueryDto,
    @CurrentMcUuidOptional() viewer?: string,
  ): Promise<RookerFollowListEntity> {
    return this.rookerService.getFollowList(
      'following',
      handle,
      viewer,
      query.limit ?? 20,
      query.offset ?? 0,
    ) as unknown as Promise<RookerFollowListEntity>;
  }

  @RequireSession()
  @Post('follow')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Toggle follow. Notifies the target on follow.' })
  @ApiBody({ type: FollowDto })
  @ApiResponse({ status: HttpStatus.OK, type: RookerFollowResultEntity })
  async follow(
    @Body() dto: FollowDto,
    @CurrentMcUuid() actorUuid: string,
  ): Promise<RookerFollowResultEntity> {
    return this.rookerService.follow(actorUuid, dto.targetUuid);
  }

  // ==================== SAFETY (mute / block) ====================
  // No ContentBanGuard on purpose: a sanctioned player can still protect themselves (RF-63).
  // The actor is the session; only the target comes from the body. Institution accounts
  // answer 400. A guest gets 401.

  @RequireSession()
  @Post('block')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Block a player: hides both ways, removes follows both ways, and the blocked player gets 403 on follow, react and reply.',
  })
  @ApiBody({ type: RelationDto })
  @ApiResponse({ status: HttpStatus.OK, type: RookerRelationEntity })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Yourself or an official account',
  })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Unknown player' })
  async block(
    @Body() dto: RelationDto,
    @CurrentMcUuid() actorUuid: string,
  ): Promise<RookerRelationEntity> {
    return this.safetyService.block(actorUuid, dto.targetUuid);
  }

  @RequireSession()
  @Delete('block')
  @ApiOperation({ summary: 'Unblock a player (follows are not restored).' })
  @ApiBody({ type: RelationDto })
  @ApiResponse({ status: HttpStatus.OK, type: RookerRelationEntity })
  async unblock(
    @Body() dto: RelationDto,
    @CurrentMcUuid() actorUuid: string,
  ): Promise<RookerRelationEntity> {
    return this.safetyService.unblock(actorUuid, dto.targetUuid);
  }

  @RequireSession()
  @Post('mute')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Mute a player: their trinos and retrinos vanish for you only. They are not told. A mute never downgrades a block.',
  })
  @ApiBody({ type: RelationDto })
  @ApiResponse({ status: HttpStatus.OK, type: RookerRelationEntity })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Yourself or an official account',
  })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Unknown player' })
  async mute(
    @Body() dto: RelationDto,
    @CurrentMcUuid() actorUuid: string,
  ): Promise<RookerRelationEntity> {
    return this.safetyService.mute(actorUuid, dto.targetUuid);
  }

  @RequireSession()
  @Delete('mute')
  @ApiOperation({ summary: 'Stop muting a player (a block stays).' })
  @ApiBody({ type: RelationDto })
  @ApiResponse({ status: HttpStatus.OK, type: RookerRelationEntity })
  async unmute(
    @Body() dto: RelationDto,
    @CurrentMcUuid() actorUuid: string,
  ): Promise<RookerRelationEntity> {
    return this.safetyService.unmute(actorUuid, dto.targetUuid);
  }

  // ==================== POSTS ====================

  // Foto (SL10): the image is stored first and the trino then names it as mediaUrl. The file is
  // checked by content (size, declared type, magic bytes) before anything is written; multer
  // parses the body after MinecraftMiddleware, which is why this route is excluded there.
  @RequireSession()
  @UseGuards(ContentBanGuard)
  @Post('uploads')
  @HttpCode(HttpStatus.CREATED)
  @Throttle({ default: { ttl: 60_000, limit: 20 } })
  @ApiConsumes('multipart/form-data')
  @ApiOperation({
    summary:
      'Upload a photo for a trino (Foto). Returns the path to send as mediaUrl.',
    description: 'jpg, png or webp, max 8 MB, checked by content.',
  })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['image'],
      properties: { image: { type: 'string', format: 'binary' } },
    },
  })
  @ApiResponse({ status: HttpStatus.CREATED, type: RookerUploadEntity })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Missing image, unsupported or fake image.',
  })
  @ApiResponse({ status: HttpStatus.UNAUTHORIZED, description: 'No session' })
  @ApiResponse({
    status: HttpStatus.FORBIDDEN,
    description: 'MODERATION_CONTENT_BANNED',
  })
  @ApiResponse({
    status: HttpStatus.PAYLOAD_TOO_LARGE,
    description: 'Image over 8 MB.',
  })
  @UseInterceptors(FileInterceptor(FURRET_PHOTO_FIELD, FURRET_PHOTO_UPLOAD))
  async uploadPhoto(
    @UploadedFile() image?: Express.Multer.File,
  ): Promise<RookerUploadEntity> {
    if (!image) throw new BadRequestException('An image is required');
    const check = this.photoStorage.inspect({
      buffer: image.buffer,
      mimetype: image.mimetype,
    });
    if (!check.ok) throw new BadRequestException(check.reason);
    return { url: await this.photoStorage.save(check.extension, image.buffer) };
  }

  // ContentBanGuard runs after the global JwtAuthGuard has filled req.user (the
  // guard reads it); it also covers replies, which are createPost with parentId.
  @RequireSession()
  @UseGuards(ContentBanGuard)
  @Post('posts')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary:
      'Create a trino. Parses #tags; notifies the parent author on a reply.',
  })
  @ApiBody({ type: CreatePostDto })
  @ApiResponse({ status: HttpStatus.CREATED, type: RookerPostEntity })
  @ApiResponse({ status: HttpStatus.UNAUTHORIZED, description: 'No session' })
  @ApiResponse({
    status: HttpStatus.FORBIDDEN,
    description:
      'MODERATION_CONTENT_BANNED — the account is under a content ban; ' +
      'or asInstitution without the institution role',
  })
  async createPost(
    @Body() dto: CreatePostDto,
    @CurrentMcUuid() actorUuid: string,
    @CurrentUser() principal: AuthPrincipal,
  ): Promise<RookerPostEntity> {
    // The roles come off the token, never the body. An in-game principal has roles [].
    return this.rookerService.createPost(
      { ...dto, uuid: actorUuid },
      principal.roles ?? [],
    ) as unknown as Promise<RookerPostEntity>;
  }

  @RequireSession()
  @OptionalAuth()
  @Get('posts/:id')
  @ApiOperation({ summary: 'A trino and its replies.' })
  @ApiParam({ name: 'id', type: Number })
  @ApiResponse({ status: HttpStatus.OK, type: RookerThreadEntity })
  async getThread(
    @Param('id', ParseIntPipe) id: number,
    @Query() _query: ViewerQueryDto,
    @CurrentMcUuidOptional() viewer?: string,
  ): Promise<RookerThreadEntity> {
    return this.rookerService.getThread(
      id,
      viewer,
    ) as unknown as Promise<RookerThreadEntity>;
  }

  @RequireSession()
  @Delete('posts/:id')
  @ApiOperation({
    summary:
      'Delete a trino (soft: replies stay attached, the author can restore it). Author, or staff of the institution that authored it — 403 otherwise.',
  })
  @ApiParam({ name: 'id', type: Number })
  @ApiBody({ type: ActorDto })
  @ApiResponse({ status: HttpStatus.OK, type: RookerDeleteResultEntity })
  @ApiResponse({ status: HttpStatus.FORBIDDEN, description: 'Not the author' })
  async deletePost(
    @Param('id', ParseIntPipe) id: number,
    @Body() _dto: ActorDto,
    @CurrentMcUuid() actorUuid: string,
    @CurrentUser() principal: AuthPrincipal,
  ): Promise<RookerDeleteResultEntity> {
    return this.rookerService.deletePost(id, actorUuid, principal.roles ?? []);
  }

  @RequireSession()
  @Post('posts/:id/restore')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Undo a delete. Author, or staff of the institution that authored it — 403 otherwise; no time limit. Answers with the trino.',
  })
  @ApiParam({ name: 'id', type: Number })
  @ApiBody({ type: ActorDto })
  @ApiResponse({ status: HttpStatus.OK, type: RookerPostEntity })
  @ApiResponse({ status: HttpStatus.FORBIDDEN, description: 'Not the author' })
  async restorePost(
    @Param('id', ParseIntPipe) id: number,
    @Body() _dto: ActorDto,
    @CurrentMcUuid() actorUuid: string,
    @CurrentUser() principal: AuthPrincipal,
  ): Promise<RookerPostEntity> {
    return this.rookerService.restorePost(
      id,
      actorUuid,
      principal.roles ?? [],
    ) as unknown as Promise<RookerPostEntity>;
  }

  @RequireSession()
  @Post('posts/:id/pin')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Fijar en el nido / Quitar de lo alto: toggles the pin on an institution trino. ' +
      'Staff of that institution only — 403 otherwise (including the in-game session).',
  })
  @ApiParam({ name: 'id', type: Number })
  @ApiBody({ type: ActorDto })
  @ApiResponse({ status: HttpStatus.OK, type: RookerPostEntity })
  @ApiResponse({
    status: HttpStatus.FORBIDDEN,
    description: 'Not an institution trino, or not its staff',
  })
  async togglePin(
    @Param('id', ParseIntPipe) id: number,
    @Body() _dto: ActorDto,
    @CurrentMcUuid() actorUuid: string,
    @CurrentUser() principal: AuthPrincipal,
  ): Promise<RookerPostEntity> {
    return this.rookerService.togglePin(
      id,
      actorUuid,
      principal.roles ?? [],
    ) as unknown as Promise<RookerPostEntity>;
  }

  @RequireSession()
  @Post('posts/:id/profile-pin')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Fijar en tu perfil / Quitar: pins your own top-level trino to the top of your profile, or ' +
      'unpins it when it already is. One at a time: pinning another replaces it. ' +
      'Not the same as `posts/:id/pin` (the nido pin of an institution).',
  })
  @ApiParam({ name: 'id', type: Number })
  @ApiBody({ type: ActorDto })
  @ApiResponse({ status: HttpStatus.OK, type: RookerProfilePinEntity })
  @ApiResponse({ status: HttpStatus.FORBIDDEN, description: 'Not your trino' })
  async toggleProfilePin(
    @Param('id', ParseIntPipe) id: number,
    @Body() _dto: ActorDto,
    @CurrentMcUuid() actorUuid: string,
  ): Promise<RookerProfilePinEntity> {
    return this.rookerService.toggleProfilePin(id, actorUuid);
  }

  @RequireSession()
  @Post('posts/:id/react')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Set a reaction. A different type replaces the previous one; the same type toggles it off.',
  })
  @ApiParam({ name: 'id', type: Number })
  @ApiBody({ type: ReactDto })
  @ApiResponse({
    status: HttpStatus.OK,
    type: RookerPostEntity,
    description: 'The post, re-hydrated for the actor.',
  })
  async react(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ReactDto,
    @CurrentMcUuid() actorUuid: string,
  ): Promise<RookerPostEntity> {
    return this.rookerService.react(
      id,
      actorUuid,
      dto.type,
    ) as unknown as Promise<RookerPostEntity>;
  }

  @RequireSession()
  @Post('posts/:id/retrino')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Toggle a retrino. Notifies the author when added.',
  })
  @ApiParam({ name: 'id', type: Number })
  @ApiBody({ type: ActorDto })
  @ApiResponse({ status: HttpStatus.OK, type: RookerPostEntity })
  async retrino(
    @Param('id', ParseIntPipe) id: number,
    @Body() _dto: ActorDto,
    @CurrentMcUuid() actorUuid: string,
  ): Promise<RookerPostEntity> {
    return this.rookerService.retrino(
      id,
      actorUuid,
    ) as unknown as Promise<RookerPostEntity>;
  }

  @RequireSession()
  @Post('posts/:id/vote')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Vote in the poll of a trino. A vote is final: a second one is refused.',
  })
  @ApiParam({ name: 'id', type: Number })
  @ApiBody({ type: VoteDto })
  @ApiResponse({
    status: HttpStatus.OK,
    type: RookerPostEntity,
    description: 'The trino, re-hydrated for the voter (results now visible).',
  })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    description: 'The poll is closed, or the player already voted.',
  })
  async vote(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: VoteDto,
    @CurrentMcUuid() actorUuid: string,
  ): Promise<RookerPostEntity> {
    return this.rookerService.vote(
      id,
      actorUuid,
      dto.option,
    ) as unknown as Promise<RookerPostEntity>;
  }

  @RequireSession()
  @Post('posts/:id/bookmark')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Toggle a bookmark. Private — never notifies.' })
  @ApiParam({ name: 'id', type: Number })
  @ApiBody({ type: ActorDto })
  @ApiResponse({ status: HttpStatus.OK, type: RookerPostEntity })
  async bookmark(
    @Param('id', ParseIntPipe) id: number,
    @Body() _dto: ActorDto,
    @CurrentMcUuid() actorUuid: string,
  ): Promise<RookerPostEntity> {
    return this.rookerService.bookmark(
      id,
      actorUuid,
    ) as unknown as Promise<RookerPostEntity>;
  }
}
