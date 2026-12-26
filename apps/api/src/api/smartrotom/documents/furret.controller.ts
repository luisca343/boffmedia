import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  NotFoundException,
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
import {
  ApiBody,
  ApiConsumes,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { JwtAuthGuard } from '@api/auth/jwt-auth.guard';
import { Roles } from '@api/_utils/decorators/roles.decorator';
import { RolesGuard } from '@api/_utils/guards/roles.guard';
import { USER_ROLES } from '@api/_utils/auth/roles.constants';
import { Public } from '@api/_utils/decorators/public.decorator';
import { OptionalAuth } from '@api/_utils/decorators/optional-auth.decorator';
import { RequireSession } from '@api/_utils/decorators/require-session.decorator';
import {
  CurrentMcUuid,
  CurrentMcUuidOptional,
} from '@api/_utils/decorators/current-user.decorator';
import {
  AuthPrincipal,
  CurrentUser,
} from '@api/_utils/decorators/current-user.decorator';
import { FurretFacadeService } from './furret.facade.service';
import {
  CreateFurretSubmissionDto,
  UpdateFurretCommentDto,
  FurretSubmissionsQueryDto,
  FurretVoteDto,
  UpdateFurretIssueDto,
  UpdateFurretSubmissionDto,
} from './dto/furret.dto';
import {
  FurretComment,
  FurretIssue,
  FurretServerFeedItem,
  FurretSubmission,
} from './entities/furret.entity';
import { FURRET_PHOTO_FIELD, FURRET_PHOTO_UPLOAD } from './furret-photo-upload';

// Furret Today issue-level features. Kept apart from NewsController, whose
// `news/:newsId` param route would shadow new literals. No class-level
// @Public: each route declares its own access.
@ApiTags('SmartRotom | Furret Today')
@Controller('smartrotom/documents/furret')
export class FurretController {
  constructor(private readonly furretFacadeService: FurretFacadeService) {}

  // Public: Portada is readable signed out. The service caches for 60 s.
  @Public()
  @Get('server-feed')
  @ApiOperation({
    summary:
      'What is happening on the server: Redacción breve, Torneos and Gobierno events (max 6)',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description:
      'Merged items; a source that fails or is slow is left out, never an error.',
    type: [FurretServerFeedItem],
  })
  getServerFeed(): Promise<FurretServerFeedItem[]> {
    return this.furretFacadeService.getServerFeed();
  }

  // Readable by anyone; a valid token only adds the caller's own vote.
  @OptionalAuth()
  @Get('issues/:issue')
  @ApiOperation({
    summary: 'Get one issue (or `latest`) with its poll, counts and my vote',
  })
  @ApiParam({ name: 'issue', description: 'Issue number or `latest`' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Issue state; defaults (no poll) when no row exists yet.',
    type: FurretIssue,
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'The issue has neither a row nor published articles.',
  })
  async getIssue(
    @Param('issue') issue: string,
    @CurrentMcUuidOptional() uuid: string | undefined,
  ): Promise<FurretIssue> {
    const n = issue === 'latest' ? 'latest' : this.parseIssue(issue);
    const state = await this.furretFacadeService.getIssue(n, uuid);
    if (!state) throw new NotFoundException('Issue not found');
    return state;
  }

  @Patch('issues/:issue')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(USER_ROLES.WINGULL2_ADMIN, USER_ROLES.WINGULL2_FURRET)
  @ApiOperation({ summary: "Save an issue's poll (editorial)" })
  @ApiParam({ name: 'issue', description: 'Issue number' })
  @ApiBody({ type: UpdateFurretIssueDto })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Poll saved.',
    type: FurretIssue,
  })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    description: 'FURRET_POLL_LOCKED: votes exist, text cannot change.',
  })
  async updateIssue(
    @Param('issue', ParseIntPipe) issue: number,
    @Body() dto: UpdateFurretIssueDto,
  ): Promise<FurretIssue> {
    const outcome = await this.furretFacadeService.updateIssue(issue, {
      question: dto.question,
      options: dto.options,
      closesAt: dto.closesAt,
      open: dto.open,
      briefTitle: dto.briefTitle,
      briefWhen: dto.briefWhen,
      poster: dto.poster,
      quiz: dto.quiz,
    });
    if (outcome.kind === 'no_issue') {
      throw new NotFoundException('Issue not found');
    }
    if (outcome.kind === 'invalid') {
      throw new BadRequestException(outcome.reason);
    }
    return outcome.state;
  }

  @RequireSession()
  @Post('issues/:issue/vote')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { ttl: 60_000, limit: 20 } })
  @ApiOperation({ summary: 'Vote (or change the vote) in an issue poll' })
  @ApiParam({ name: 'issue', description: 'Issue number' })
  @ApiBody({ type: FurretVoteDto })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Vote recorded; returns the new state.',
    type: FurretIssue,
  })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    description: 'FURRET_POLL_CLOSED: the poll is closed.',
  })
  async vote(
    @Param('issue', ParseIntPipe) issue: number,
    @Body() dto: FurretVoteDto,
    // The voter is the session, never a body field.
    @CurrentMcUuid() uuid: string,
  ): Promise<FurretIssue> {
    const outcome = await this.furretFacadeService.vote(
      issue,
      uuid,
      dto.option,
    );
    if (outcome.kind === 'no_poll') {
      throw new NotFoundException('This issue has no poll');
    }
    if (outcome.kind === 'bad_option') {
      throw new BadRequestException('Option out of range');
    }
    return outcome.state;
  }

  @RequireSession()
  @Post('submissions')
  @Throttle({ default: { ttl: 60_000, limit: 6 } })
  @ApiConsumes('multipart/form-data')
  @ApiOperation({
    summary: 'Send a reader photo or letter to Furret Today (latest issue)',
    description:
      'One photo and one letter per player per issue while they are pending, finalist, winner or published. ' +
      'Photos: jpg, png or webp, max 8 MB, checked by content.',
  })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['kind'],
      properties: {
        kind: { type: 'string', enum: ['foto', 'carta'] },
        text: { type: 'string', example: 'El faro al amanecer' },
        image: { type: 'string', format: 'binary' },
      },
    },
  })
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: 'Received; returns the stored submission.',
    type: FurretSubmission,
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Missing image or text, unsupported or fake image.',
  })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    description: 'FURRET_SUBMISSION_QUOTA: this player already sent one.',
  })
  @ApiResponse({
    status: HttpStatus.PAYLOAD_TOO_LARGE,
    description: 'Image over 8 MB.',
  })
  @UseInterceptors(FileInterceptor(FURRET_PHOTO_FIELD, FURRET_PHOTO_UPLOAD))
  async submit(
    @Body() dto: CreateFurretSubmissionDto,
    // The sender is the session, never a body field.
    @CurrentMcUuid() uuid: string,
    @UploadedFile() image?: Express.Multer.File,
  ): Promise<FurretSubmission> {
    const outcome = await this.furretFacadeService.submit(uuid, {
      kind: dto.kind,
      text: dto.text,
      file: image && { buffer: image.buffer, mimetype: image.mimetype },
    });
    if (outcome.kind === 'no_issue') {
      throw new NotFoundException('There is no published issue yet');
    }
    if (outcome.kind === 'invalid') {
      throw new BadRequestException(outcome.reason);
    }
    return outcome.submission;
  }

  @Get('submissions')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(USER_ROLES.WINGULL2_ADMIN, USER_ROLES.WINGULL2_FURRET)
  @ApiOperation({ summary: 'List reader submissions of one kind (Buzón)' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Every status, newest first.',
    type: [FurretSubmission],
  })
  listSubmissions(
    @Query() query: FurretSubmissionsQueryDto,
  ): Promise<FurretSubmission[]> {
    const issue =
      query.issue === undefined || query.issue === 'latest'
        ? 'latest'
        : parseInt(query.issue, 10);
    return this.furretFacadeService.listSubmissions(issue, query.kind);
  }

  @Patch('submissions/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(USER_ROLES.WINGULL2_ADMIN, USER_ROLES.WINGULL2_FURRET)
  @ApiOperation({
    summary: 'Decide a submission: winner, finalist, published, dropped, reply',
  })
  @ApiParam({ name: 'id', description: 'Submission id' })
  @ApiBody({ type: UpdateFurretSubmissionDto })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Updated submission.',
    type: FurretSubmission,
  })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    description:
      'FURRET_LIMIT_REACHED (2 finalists / 2 published letters) or FURRET_SUBMISSION_QUOTA (recovering a dropped one the player replaced).',
  })
  async updateSubmission(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateFurretSubmissionDto,
  ): Promise<FurretSubmission> {
    const outcome = await this.furretFacadeService.updateSubmission(id, {
      status: dto.status,
      reply: dto.reply,
    });
    if (outcome.kind === 'not_found') {
      throw new NotFoundException('Submission not found');
    }
    if (outcome.kind === 'invalid') {
      throw new BadRequestException(outcome.reason);
    }
    return outcome.submission;
  }

  @Get('news/:newsId/comments')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(USER_ROLES.WINGULL2_ADMIN, USER_ROLES.WINGULL2_FURRET)
  @ApiOperation({
    summary:
      'List every comment of an article, hidden ones flagged (editorial)',
  })
  @ApiParam({ name: 'newsId', description: 'Article id' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Newest first; `hidden` and `hiddenAt` tell which are hidden.',
    type: [FurretComment],
  })
  listComments(
    @Param('newsId', ParseIntPipe) newsId: number,
  ): Promise<FurretComment[]> {
    return this.furretFacadeService.listComments(newsId);
  }

  @Patch('comments/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(USER_ROLES.WINGULL2_ADMIN, USER_ROLES.WINGULL2_FURRET)
  @ApiOperation({
    summary: 'Hide or show a reader comment (Ocultar / Mostrar)',
  })
  @ApiParam({ name: 'id', description: 'Comment id' })
  @ApiBody({ type: UpdateFurretCommentDto })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'The comment with its new hidden state.',
    type: FurretComment,
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'No such comment.',
  })
  async updateComment(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateFurretCommentDto,
    // The staff account is the session, never a body field.
    @CurrentUser() user: AuthPrincipal,
  ): Promise<FurretComment> {
    const outcome = await this.furretFacadeService.setCommentHidden(
      id,
      dto.hidden,
      user.userId,
    );
    if (outcome.kind === 'not_found') {
      throw new NotFoundException('Comment not found');
    }
    return outcome.comment;
  }

  private parseIssue(raw: string): number {
    if (!/^\d+$/.test(raw)) throw new BadRequestException('Invalid issue');
    return parseInt(raw, 10);
  }
}
