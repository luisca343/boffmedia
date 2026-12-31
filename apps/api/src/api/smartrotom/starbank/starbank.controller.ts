import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  NotFoundException,
  ParseIntPipe,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  HttpCode,
  HttpStatus,
  UseGuards,
  UseInterceptors,
  ValidationPipe,
  UploadedFile,
} from '@nestjs/common';
import { Request } from 'express';
import { Public } from '@api/_utils/decorators/public.decorator';
import { RequireSession } from '@api/_utils/decorators/require-session.decorator';
import { CurrentMcUuid } from '@api/_utils/decorators/current-user.decorator';
import { GameOrUserAuthGuard } from '@api/_utils/guards/game-or-user-auth.guard';
import { GameServerAuthGuard } from '@api/_utils/guards/game-server-auth.guard';
import { isClientIdempotencyKey, requireStarbankActor } from './starbank-actor';
import { ApiErrorCode } from '@/common/errors/error-codes.generated';
import { resolveActor, assertActsAsSelf } from '@api/_utils/auth/actor';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiQuery,
  ApiBody,
  ApiConsumes,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { StarbankFacadeService } from './starbank.facade.service';

// Import DTOs
import { CreateMainAccountDto } from './dto/create-main-account.dto';
import { TrainerDefeatMoneyDto } from './dto/trainer-defeat-money.dto';
import {
  CreateShopTransactionDto,
  SettleShopDto,
} from './dto/create-shop-transaction.dto';
import { CreateTransferDto } from './dto/create-transfer.dto';
import { TransferFromMainDto } from './dto/transfer-from-main.dto';
import { SetBalanceDto } from './dto/set-balance.dto';
import { SettleMovementDto } from './dto/settle-movement.dto';
import { HistoryQueryDto } from './dto/history-query.dto';
import { RecipientSearchQueryDto } from './dto/recipient-search-query.dto';
import { InviteMemberDto, SetMemberLimitDto } from './dto/shared-account.dto';
import { AddFavoriteDto } from './dto/favorite.dto';
import {
  StarBankAccountInvite,
  StarBankAccountSharing,
} from './entities/starbank-shared-account.entity';
import {
  CreatePaymentRequestDto,
  PayPaymentRequestDto,
} from './dto/payment-request.dto';

// Import Entities
import { StarBankAccount } from './entities/starbank-account.entity';
import { StarBankTransaction } from './entities/starbank-transaction.entity';
import { ReportMovementDto } from './dto/report-movement.dto';
import { StarBankMovementReportResult } from './entities/report-movement-result.entity';
import { StarBankRecipient } from './entities/starbank-recipient.entity';
import { StarBankTransferResult } from './entities/starbank-transfer-result.entity';
import {
  StarBankPaymentRequest,
  StarBankPaymentRequestGroup,
} from './entities/payment-request.entity';
import { FileInterceptor } from '@nestjs/platform-express';
import { Logger } from 'nestjs-pino';
import { USER_ROLES } from '@api/_utils/auth/roles.constants';
import { ACCOUNT_IMAGE_UPLOAD, saveAccountImage } from './account-image';
import { Roles } from '@api/_utils/decorators/roles.decorator';

@ApiTags('SmartRotom | Starbank')
@Controller('smartrotom/starbank')
export class StarbankController {
  constructor(
    private readonly logger: Logger,
    private readonly starbankFacadeService: StarbankFacadeService,
  ) {}

  // ==================== ACCOUNT OPERATIONS ====================

  // Session-scoped on purpose: GET accounts below is admin-only and returns every account
  // with its balance, so a player had no way to find who to pay. This answers the same
  // question with a name, a main account id and presence, and nothing else. The caller comes
  // from the session; there is no uuid in the path or the query to trust.
  @RequireSession()
  @Get('recipients')
  @ApiOperation({
    summary: 'Search players to send money to',
    description:
      'Up to 10 players whose name starts with `q` (2 to 32 characters), each with the main ' +
      'account a payment lands on and whether they have SmartRotom open. Never returns ' +
      'balances or uuids, and never the caller, house accounts or secondary accounts.',
  })
  @ApiQuery({
    name: 'q',
    description: 'Start of the player name',
    type: String,
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Matching players.',
    type: [StarBankRecipient],
  })
  async searchRecipients(
    @Query() query: RecipientSearchQueryDto,
    @CurrentMcUuid() callerUuid: string,
  ): Promise<StarBankRecipient[]> {
    return await this.starbankFacadeService.searchRecipients(
      query.q,
      callerUuid,
    );
  }

  // ownership-ok: reads only the caller's session identity to exclude self; no uuid in or out.
  @RequireSession()
  @Get('recipients/online')
  @ApiOperation({
    summary: 'Players online right now («Conectados ahora»)',
    description:
      'Up to 20 other players with SmartRotom or the website open right now, by name, in the ' +
      'same shape as the recipients search. Never balances or uuids, and never the caller, ' +
      'house accounts or secondary accounts.',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Players online.',
    type: [StarBankRecipient],
  })
  async getOnlineRecipients(
    @CurrentMcUuid() callerUuid: string,
  ): Promise<StarBankRecipient[]> {
    return await this.starbankFacadeService.listOnlineRecipients(callerUuid);
  }

  // ==================== FAVORITOS ====================
  // Session-scoped: the caller comes from the session, the favorite is named by the main account
  // id the recipients search gave out, and nothing in a response carries a uuid.

  // ownership-ok: rows are always read and written under the caller's own uuid from the session.
  @RequireSession()
  @Get('favorites')
  @ApiOperation({
    summary: 'My starred players («Favoritos»)',
    description:
      'The players the caller starred, by name, in the same shape as the recipients search ' +
      '(name, main account id, presence). Never balances or uuids.',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Starred players.',
    type: [StarBankRecipient],
  })
  async getFavorites(
    @CurrentMcUuid() callerUuid: string,
  ): Promise<StarBankRecipient[]> {
    return await this.starbankFacadeService.listFavorites(callerUuid);
  }

  // ownership-ok: written under the caller's own uuid; the target is a main account id that is
  // validated server-side (a player other than the caller, MAIN accounts only).
  @RequireSession()
  @Post('favorites')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Star a player',
    description:
      'Idempotent: starring an already starred player succeeds. At most 50 favorites.',
  })
  @ApiBody({ type: AddFavoriteDto })
  @ApiResponse({ status: HttpStatus.NO_CONTENT })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description:
      'BANK_FAVORITE_INVALID: not a main account, or the caller themselves.',
  })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    description: 'BANK_FAVORITE_LIMIT.',
  })
  async addFavorite(
    @Body(ValidationPipe) dto: AddFavoriteDto,
    @CurrentMcUuid() callerUuid: string,
  ): Promise<void> {
    await this.starbankFacadeService.addFavorite(callerUuid, dto.accountId);
  }

  // ownership-ok: deletes only the row keyed by the caller's own uuid AND the account id.
  @RequireSession()
  @Delete('favorites/:accountId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Unstar a player',
    description: 'Removing a player that is not starred is a no-op.',
  })
  @ApiParam({ name: 'accountId', type: Number })
  @ApiResponse({ status: HttpStatus.NO_CONTENT })
  async removeFavorite(
    @Param('accountId', ParseIntPipe) accountId: number,
    @CurrentMcUuid() callerUuid: string,
  ): Promise<void> {
    await this.starbankFacadeService.removeFavorite(callerUuid, accountId);
  }

  // ==================== PAYMENT REQUESTS (Pedir / Dividir) ====================
  // Every route is session-scoped: the caller comes from the session and nothing in the path or
  // body names a player, only account ids the caller already saw in the recipients search.

  @RequireSession()
  @Post('requests')
  @ApiOperation({
    summary: 'Ask players for money (Pedir) or divide a cost (Dividir)',
    description:
      'Creates one pending request per payer; no money moves. With `split` the `amount` is the ' +
      'total, divided equally (floor), and whatever is left over stays with the caller. Each ' +
      'payer gets a notification.',
  })
  @ApiBody({ type: CreatePaymentRequestDto })
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: 'The requests created.',
    type: StarBankPaymentRequestGroup,
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description:
      'BANK_REQUEST_INVALID: bad payers, self-request or a total too small to divide.',
  })
  async createRequest(
    @Body(ValidationPipe) dto: CreatePaymentRequestDto,
    @CurrentMcUuid() callerUuid: string,
  ): Promise<StarBankPaymentRequestGroup> {
    return await this.starbankFacadeService.createPaymentRequest(
      dto,
      callerUuid,
    );
  }

  @RequireSession()
  @Get('requests')
  @ApiOperation({
    summary: 'My payment requests, sent and received',
    description:
      'Every pending request the caller sent or must pay, plus those resolved in the last 30 ' +
      'days, newest first (max 200). `direction` says which side the caller is.',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    type: [StarBankPaymentRequest],
  })
  async getMyRequests(
    @CurrentMcUuid() callerUuid: string,
  ): Promise<StarBankPaymentRequest[]> {
    return await this.starbankFacadeService.getMyPaymentRequests(callerUuid);
  }

  @RequireSession()
  @Post('requests/:id/pay')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Pay a request addressed to me',
    description:
      'Locks the request, moves the money and marks it paid in one database transaction. A ' +
      'second press or a retry pays once and returns the same transaction id.',
  })
  @ApiParam({ name: 'id', type: Number })
  @ApiBody({ type: PayPaymentRequestDto, required: false })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Paid.',
    type: StarBankTransferResult,
  })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    description:
      'BANK_INSUFFICIENT_FUNDS, or BANK_REQUEST_NOT_PENDING if it was declined or cancelled.',
  })
  async payRequest(
    @Param('id', ParseIntPipe) id: number,
    @Body(ValidationPipe) dto: PayPaymentRequestDto,
    @CurrentMcUuid() callerUuid: string,
  ): Promise<StarBankTransferResult> {
    return await this.starbankFacadeService.payPaymentRequest(
      id,
      callerUuid,
      dto?.fromAccountId,
    );
  }

  @RequireSession()
  @Post('requests/:id/decline')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Decline a request addressed to me (no money moves)',
  })
  @ApiParam({ name: 'id', type: Number })
  @ApiResponse({ status: HttpStatus.OK, type: StarBankPaymentRequest })
  async declineRequest(
    @Param('id', ParseIntPipe) id: number,
    @CurrentMcUuid() callerUuid: string,
  ): Promise<StarBankPaymentRequest> {
    return await this.starbankFacadeService.declinePaymentRequest(
      id,
      callerUuid,
    );
  }

  @RequireSession()
  @Post('requests/:id/cancel')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Cancel a request I sent (no money moves)' })
  @ApiParam({ name: 'id', type: Number })
  @ApiResponse({ status: HttpStatus.OK, type: StarBankPaymentRequest })
  async cancelRequest(
    @Param('id', ParseIntPipe) id: number,
    @CurrentMcUuid() callerUuid: string,
  ): Promise<StarBankPaymentRequest> {
    return await this.starbankFacadeService.cancelPaymentRequest(
      id,
      callerUuid,
    );
  }

  @RequireSession()
  @Post('requests/:id/remind')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Remind the payer of a request I sent',
    description:
      'Re-sends the notification. At most once per request per hour: BANK_REQUEST_REMIND_TOO_SOON otherwise.',
  })
  @ApiParam({ name: 'id', type: Number })
  @ApiResponse({ status: HttpStatus.OK, type: StarBankPaymentRequest })
  async remindRequest(
    @Param('id', ParseIntPipe) id: number,
    @CurrentMcUuid() callerUuid: string,
  ): Promise<StarBankPaymentRequest> {
    return await this.starbankFacadeService.remindPaymentRequest(
      id,
      callerUuid,
    );
  }

  @Roles(USER_ROLES.WINGULL2_ADMIN)
  @Get('accounts')
  @ApiOperation({
    summary: 'Get all accounts (admin only)',
    description: 'Retrieve a list of all StarBank accounts in the system',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Accounts retrieved successfully.',
    type: [StarBankAccount],
  })
  @ApiResponse({
    status: HttpStatus.INTERNAL_SERVER_ERROR,
    description: 'Failed to retrieve accounts.',
  })
  async getAllAccounts(): Promise<StarBankAccount[]> {
    return await this.starbankFacadeService.getAllAccounts();
  }

  // @Public() is REQUIRED here and is not a loosening. The class-level
  // @Public() that used to blanket this controller is gone (it made every
  // balance and transaction readable by anyone), but the guard below
  // authenticates the Minecraft mod's OPAQUE server token, which is not a
  // JWT. The global JwtAuthGuard runs before route guards, so without this
  // it rejects the mod with 401 and GameOrUserAuthGuard never runs.
  @Public()
  @Post('accounts')
  @UseGuards(GameOrUserAuthGuard)
  @ApiOperation({
    summary: 'Create a new account',
    description:
      'Create a new StarBank account for a user with optional profile image. ' +
      'A signed-in user may only create an account for their own uuid; the ' +
      "mod's Bearer may create any (e.g. a treasury account).",
  })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        uuid: {
          type: 'string',
          format: 'uuid',
          example: '67d9b543-5ac9-41e1-a8a5-20d7689e24a4',
          description: 'User UUID',
        },
        name: {
          type: 'string',
          example: 'TrainerAsh',
          description: 'Account name',
        },
        server: {
          type: 'string',
          example: 'your-mc-world-id',
          description: 'Minecraft world/server ID',
        },
        image: {
          type: 'string',
          format: 'binary',
          description:
            'Optional profile image file (jpg, jpeg, png, gif, webp)',
        },
      },
      required: ['uuid', 'name', 'server'],
    },
  })
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: 'Account created successfully.',
    type: StarBankAccount,
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Invalid account data or unsupported image format.',
  })
  @ApiResponse({
    status: HttpStatus.INTERNAL_SERVER_ERROR,
    description: 'Failed to create account.',
  })
  @UseInterceptors(FileInterceptor('image', ACCOUNT_IMAGE_UPLOAD))
  async createAccount(
    @Body('uuid') uuid: string,
    @Body('name') name: string,
    @Req() req: Request,
    @UploadedFile() image?: Express.Multer.File,
  ): Promise<StarBankAccount> {
    // Auth is enforced by GameOrUserAuthGuard; a signed-in user may only create
    // their own account, the server Bearer may create any.
    const actor = resolveActor(req);
    requireStarbankActor(actor);
    assertActsAsSelf(uuid, actor);

    const account = await this.starbankFacadeService.createAccount(uuid, name);
    if (!image) return account;

    // Written after the insert, because the file is named after the account id — see
    // account-image.ts for why it must not be named after whatever the user typed.
    const imagePath = await saveAccountImage(account.id, image);
    return await this.starbankFacadeService.updateAccount(
      account.id,
      { image: imagePath },
      null,
    );
  }

  // ==================== SHARED ACCOUNTS (Titular / Miembro) ====================
  // Every route is session-scoped. Players are addressed by their MAIN account id (as in the
  // recipients search), never by uuid. The path account id alone never grants anything: the
  // service reads the caller's role on it first.

  @RequireSession()
  @Get('invites')
  @ApiOperation({
    summary: 'Invitations to share an account that are waiting for me',
    description:
      'Pending invitations addressed to the caller (archived accounts omitted), oldest first.',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    type: [StarBankAccountInvite],
  })
  async getMyInvites(
    @CurrentMcUuid() callerUuid: string,
  ): Promise<StarBankAccountInvite[]> {
    return await this.starbankFacadeService.getMyAccountInvites(callerUuid);
  }

  // ownership-ok: the invitation is looked up by id AND the caller as invitee in one statement;
  // somebody else's invitation is BANK_INVITE_NOT_FOUND.
  @RequireSession()
  @Post('invites/:id/accept')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Accept an invitation: I become a Miembro of the account',
    description:
      'In one transaction the invitation is marked accepted and the Miembro link is created ' +
      'with the invited daily limit.',
  })
  @ApiParam({ name: 'id', type: Number })
  @ApiResponse({
    status: HttpStatus.OK,
    type: StarBankAccountInvite,
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'BANK_INVITE_NOT_FOUND.',
  })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    description: 'BANK_INVITE_NOT_PENDING, or BANK_ACCOUNT_ARCHIVED.',
  })
  async acceptInvite(
    @Param('id', ParseIntPipe) id: number,
    @CurrentMcUuid() callerUuid: string,
  ): Promise<StarBankAccountInvite> {
    return await this.starbankFacadeService.acceptAccountInvite(id, callerUuid);
  }

  // ownership-ok: same as accept, scoped to the invitee in the statement.
  @RequireSession()
  @Post('invites/:id/decline')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Decline an invitation to share an account' })
  @ApiParam({ name: 'id', type: Number })
  @ApiResponse({
    status: HttpStatus.OK,
    type: StarBankAccountInvite,
  })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    description: 'BANK_INVITE_NOT_PENDING.',
  })
  async declineInvite(
    @Param('id', ParseIntPipe) id: number,
    @CurrentMcUuid() callerUuid: string,
  ): Promise<StarBankAccountInvite> {
    return await this.starbankFacadeService.declineAccountInvite(
      id,
      callerUuid,
    );
  }

  // ownership-ok: the service reads the caller's role on the account (Titular or Miembro) and
  // refuses everyone else with BANK_ACCOUNT_NOT_YOURS.
  @RequireSession()
  @Get('accounts/:id/members')
  @ApiOperation({
    summary: 'Who uses a shared account',
    description:
      'Any player linked to the account (Titular or Miembro) may read it; a removed Miembro ' +
      'is refused at once. Each member has role, daily limit and what they moved out today. ' +
      'Open invitations are included for the Titular only.',
  })
  @ApiParam({ name: 'id', type: Number })
  @ApiResponse({ status: HttpStatus.OK, type: StarBankAccountSharing })
  @ApiResponse({
    status: HttpStatus.FORBIDDEN,
    description: 'BANK_ACCOUNT_NOT_YOURS.',
  })
  async getMembers(
    @Param('id', ParseIntPipe) id: number,
    @CurrentMcUuid() callerUuid: string,
  ): Promise<StarBankAccountSharing> {
    return await this.starbankFacadeService.getAccountSharing(id, callerUuid);
  }

  // ownership-ok: Titular only; the service refuses everyone else with BANK_ACCOUNT_NOT_TITULAR.
  @RequireSession()
  @Post('accounts/:id/invites')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Invite a player to share one of my accounts',
    description:
      'Titular only, SECONDARY accounts only. The invitee is a main account id from the ' +
      'recipients search. Sends a notification. Inviting again after a decline or a removal ' +
      'reopens the invitation; the daily limit defaults to 5000.',
  })
  @ApiParam({ name: 'id', type: Number })
  @ApiBody({ type: InviteMemberDto })
  @ApiResponse({ status: HttpStatus.CREATED, type: StarBankAccountInvite })
  @ApiResponse({
    status: HttpStatus.FORBIDDEN,
    description:
      'BANK_ACCOUNT_NOT_TITULAR, or BANK_ACCOUNT_NOT_SHAREABLE for MAIN and house accounts.',
  })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    description: 'BANK_ALREADY_MEMBER, or BANK_ACCOUNT_ARCHIVED.',
  })
  async inviteMember(
    @Param('id', ParseIntPipe) id: number,
    @Body(ValidationPipe) dto: InviteMemberDto,
    @CurrentMcUuid() callerUuid: string,
  ): Promise<StarBankAccountInvite> {
    return await this.starbankFacadeService.inviteMember(
      id,
      callerUuid,
      dto.inviteeAccountId,
      dto.dailyLimit,
    );
  }

  // ownership-ok: Titular only (BANK_ACCOUNT_NOT_TITULAR).
  @RequireSession()
  @Patch('accounts/:id/members/:memberAccountId')
  @ApiOperation({
    summary: "Change a Miembro's daily limit",
    description:
      'Titular only. Applies from the next transfer: the limit is read inside the transfer ' +
      "transaction under the account's row lock.",
  })
  @ApiParam({ name: 'id', type: Number })
  @ApiParam({ name: 'memberAccountId', type: Number })
  @ApiBody({ type: SetMemberLimitDto })
  @ApiResponse({ status: HttpStatus.OK, type: StarBankAccountSharing })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'BANK_MEMBER_NOT_FOUND.',
  })
  async setMemberLimit(
    @Param('id', ParseIntPipe) id: number,
    @Param('memberAccountId', ParseIntPipe) memberAccountId: number,
    @Body(ValidationPipe) dto: SetMemberLimitDto,
    @CurrentMcUuid() callerUuid: string,
  ): Promise<StarBankAccountSharing> {
    return await this.starbankFacadeService.setMemberLimit(
      id,
      callerUuid,
      memberAccountId,
      dto.dailyLimit,
    );
  }

  // ownership-ok: Titular only (BANK_ACCOUNT_NOT_TITULAR).
  @RequireSession()
  @Delete('accounts/:id/members/:memberAccountId')
  @ApiOperation({
    summary: 'Remove a Miembro from a shared account',
    description:
      'Titular only. The Miembro loses read and write on the next request, and a payment in ' +
      'flight either finishes first or is refused.',
  })
  @ApiParam({ name: 'id', type: Number })
  @ApiParam({ name: 'memberAccountId', type: Number })
  @ApiResponse({ status: HttpStatus.OK, type: StarBankAccountSharing })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'BANK_MEMBER_NOT_FOUND.',
  })
  async removeMember(
    @Param('id', ParseIntPipe) id: number,
    @Param('memberAccountId', ParseIntPipe) memberAccountId: number,
    @CurrentMcUuid() callerUuid: string,
  ): Promise<StarBankAccountSharing> {
    return await this.starbankFacadeService.removeMember(
      id,
      callerUuid,
      memberAccountId,
    );
  }

  // ownership-ok: the caller is @CurrentMcUuid() and the service refuses any account it does
  // not own (BANK_ACCOUNT_NOT_YOURS); the path id alone never grants anything.
  @RequireSession()
  @Patch('accounts/:id/archive')
  @ApiOperation({
    summary: 'Archive one of my secondary accounts',
    description:
      'Owner only, SECONDARY accounts only. In one database transaction the whole balance is ' +
      "moved to the caller's main account (movement «Cierre de «<name>»») and the account is " +
      'archived: it disappears from account lists, cannot receive transfers and cannot be ' +
      'renamed; its history and receipts stay. Its name stays reserved.',
  })
  @ApiParam({ name: 'id', type: Number })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'The archived account (balance 0).',
    type: StarBankAccount,
  })
  @ApiResponse({
    status: HttpStatus.FORBIDDEN,
    description:
      'BANK_ACCOUNT_NOT_YOURS, or BANK_ACCOUNT_NOT_ARCHIVABLE for MAIN and house accounts.',
  })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    description: 'BANK_ACCOUNT_ARCHIVED: it was already archived.',
  })
  async archiveAccount(
    @Param('id', ParseIntPipe) id: number,
    @CurrentMcUuid() callerUuid: string,
  ): Promise<StarBankAccount> {
    return await this.starbankFacadeService.archiveAccount(id, callerUuid);
  }

  // ownership-ok: the facade checks the caller is a party to the movement (source or destination
  // account is one of theirs) and refuses otherwise with BANK_TRANSACTION_NOT_YOURS.
  @RequireSession()
  @Post('transactions/:id/report')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Report a problem with one of my movements',
    description:
      'Files a report in the moderation registry (reason other; the Starbank reason and the ' +
      'optional text go in the detail). Only a party to the movement may report it. The reporter ' +
      'is the website account linked to the session player.',
  })
  @ApiParam({ name: 'id', type: Number })
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: 'The stored report.',
    type: StarBankMovementReportResult,
  })
  @ApiResponse({
    status: HttpStatus.FORBIDDEN,
    description:
      'BANK_TRANSACTION_NOT_YOURS, or BANK_REPORT_NO_WEB_ACCOUNT when no website account is linked.',
  })
  async reportMovement(
    @Param('id', ParseIntPipe) id: number,
    @Body(ValidationPipe) dto: ReportMovementDto,
    @CurrentMcUuid() callerUuid: string,
  ): Promise<StarBankMovementReportResult> {
    return await this.starbankFacadeService.reportMovement(id, dto, callerUuid);
  }

  @Patch('accounts/:id')
  @Public()
  @UseGuards(GameOrUserAuthGuard)
  @ApiBearerAuth()
  @ApiConsumes('multipart/form-data')
  @ApiOperation({
    summary: 'Rename a secondary account and/or replace its picture',
    description:
      'Both fields are optional. Only SECONDARY accounts are editable: MAIN represents the ' +
      'player and house accounts belong to nobody. The owner may edit their own; WINGULL2_ADMIN ' +
      'may edit any, so an inappropriate picture can be replaced without them.',
  })
  @ApiParam({ name: 'id', type: Number })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        name: { type: 'string', example: 'Ahorros' },
        image: { type: 'string', format: 'binary' },
      },
    },
  })
  @ApiResponse({ status: HttpStatus.OK, type: StarBankAccount })
  @ApiResponse({
    status: HttpStatus.FORBIDDEN,
    description: 'Not the owner, or not a secondary account.',
  })
  @UseInterceptors(FileInterceptor('image', ACCOUNT_IMAGE_UPLOAD))
  async updateAccount(
    @Param('id', ParseIntPipe) id: number,
    @Body('name') name: string | undefined,
    @Req() req: Request & { user?: { roles?: string[] } },
    @UploadedFile() image?: Express.Multer.File,
  ): Promise<StarBankAccount> {
    const actor = resolveActor(req);
    requireStarbankActor(actor);
    const context = actor.serverAuthed
      ? null
      : {
          uuid: actor.mcUuid,
          isAdmin: Boolean(
            req.user?.roles?.includes(USER_ROLES.WINGULL2_ADMIN),
          ),
        };

    // Ownership is checked before the file is written, so a caller who may not edit this
    // account cannot leave an image on disk by trying.
    const account = await this.starbankFacadeService.updateAccount(
      id,
      { name },
      context,
    );
    if (!image) return account;

    const imagePath = await saveAccountImage(id, image);
    return await this.starbankFacadeService.updateAccount(
      id,
      { image: imagePath },
      context,
    );
  }
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        uuid: {
          type: 'string',
          format: 'uuid',
          example: '67d9b543-5ac9-41e1-a8a5-20d7689e24a4',
        },
        username: { type: 'string', example: 'TrainerAsh' },
      },
      required: ['uuid', 'username'],
    },
  })
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: 'Main account created successfully.',
    type: StarBankAccount,
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Invalid user data or main account already exists.',
  })
  @ApiResponse({
    status: HttpStatus.INTERNAL_SERVER_ERROR,
    description: 'Failed to create main account.',
  })
  async createMainAccount(
    @Body() body: CreateMainAccountDto,
  ): Promise<StarBankAccount> {
    return await this.starbankFacadeService.createMainAccount(
      body.uuid,
      body.username,
    );
  }

  // ownership-ok: the path uuid is discarded; the service is called with @CurrentMcUuid().
  @RequireSession()
  @Get('accounts/:uuid')
  @ApiOperation({
    summary: 'Get accounts for a user',
    description: 'Retrieve all accounts belonging to a specific user',
  })
  @ApiParam({
    name: 'uuid',
    description: 'User UUID',
    type: 'string',
    format: 'uuid',
    example: '67d9b543-5ac9-41e1-a8a5-20d7689e24a4',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Accounts retrieved successfully.',
    type: [StarBankAccount],
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'User not found or no accounts.',
  })
  @ApiResponse({
    status: HttpStatus.INTERNAL_SERVER_ERROR,
    description: 'Failed to retrieve accounts.',
  })
  async getUserAccounts(
    @Param('uuid') _pathUuid: string,
    @CurrentMcUuid() uuid: string,
  ): Promise<StarBankAccount[]> {
    return await this.starbankFacadeService.getAccounts(uuid);
  }

  // ownership-ok: only the game server reaches this. GameServerAuthGuard checks its
  // opaque Bearer, and players keep the session-only route below.
  @Public()
  @UseGuards(GameServerAuthGuard)
  @Get('server/balance/:uuid')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Read the main account balance for the game server',
  })
  async getServerBalance(
    @Param('uuid', ParseUUIDPipe) uuid: string,
  ): Promise<{ balance: number }> {
    const main = await this.starbankFacadeService.getMainAccount(uuid);
    if (!main) throw new NotFoundException('Main account not found');
    return { balance: main.balance };
  }

  // ownership-ok: the path uuid is discarded; the service is called with @CurrentMcUuid().
  @RequireSession()
  @Get('balance/:uuid')
  @ApiOperation({
    summary: 'Get balance for a user',
    description: "Retrieve the current balance from the user's main account",
  })
  @ApiParam({
    name: 'uuid',
    description: 'User UUID',
    type: 'string',
    format: 'uuid',
    example: '67d9b543-5ac9-41e1-a8a5-20d7689e24a4',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Balance retrieved successfully.',
    schema: {
      type: 'object',
      properties: {
        balance: {
          type: 'number',
          example: 1500,
          description: 'Current balance in PokéDollars',
        },
      },
    },
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'User not found.',
  })
  @ApiResponse({
    status: HttpStatus.INTERNAL_SERVER_ERROR,
    description: 'Failed to retrieve balance.',
  })
  async getUserBalance(
    @Param('uuid') _pathUuid: string,
    @CurrentMcUuid() uuid: string,
  ): Promise<{ balance: number }> {
    return await this.starbankFacadeService.getBalance(uuid);
  }

  // ==================== TRANSACTION OPERATIONS ====================

  // @Public() is REQUIRED here and is not a loosening. The class-level
  // @Public() that used to blanket this controller is gone (it made every
  // balance and transaction readable by anyone), but the guard below
  // authenticates the Minecraft mod's OPAQUE server token, which is not a
  // JWT. The global JwtAuthGuard runs before route guards, so without this
  // it rejects the mod with 401 and GameOrUserAuthGuard never runs.
  @Public()
  @Post('transfer')
  @UseGuards(GameOrUserAuthGuard)
  @ApiOperation({
    summary: 'Transfer money between accounts',
    description:
      'Transfer a specified amount of PokéDollars from one account to another',
  })
  @ApiBody({ type: CreateTransferDto })
  @ApiResponse({
    status: HttpStatus.OK,
    description:
      'Transfer completed successfully. A replay of the same Idempotency-Key returns ' +
      'the original transaction id.',
    type: StarBankTransferResult,
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Invalid transfer data or insufficient balance.',
  })
  @ApiResponse({
    status: HttpStatus.INTERNAL_SERVER_ERROR,
    description: 'Failed to process transfer.',
  })
  async transfer(
    @Body(ValidationPipe) transferDto: CreateTransferDto,
    @Req() req: Request,
  ): Promise<StarBankTransferResult> {
    const header = req.headers['idempotency-key'];
    if (Array.isArray(header) || (header && header.length > 255)) {
      throw new BadRequestException('Invalid idempotency key');
    }
    const idempotencyKey = header?.trim() || undefined;
    if (
      idempotencyKey !== undefined &&
      !isClientIdempotencyKey(idempotencyKey)
    ) {
      throw new BadRequestException({
        message: 'Invalid idempotency key',
        code: ApiErrorCode.BANK_IDEMPOTENCY_KEY_INVALID,
      });
    }
    const actor = resolveActor(req);
    requireStarbankActor(actor);

    return await this.starbankFacadeService.transfer(
      transferDto.from,
      transferDto.to,
      transferDto.amount,
      transferDto.concept,
      actor,
      idempotencyKey,
    );
  }

  // @Public() is REQUIRED here and is not a loosening. The class-level
  // @Public() that used to blanket this controller is gone (it made every
  // balance and transaction readable by anyone), but the guard below
  // authenticates the Minecraft mod's OPAQUE server token, which is not a
  // JWT. The global JwtAuthGuard runs before route guards, so without this
  // it rejects the mod with 401 and GameOrUserAuthGuard never runs.
  @Public()
  @Post('transfer/from-main')
  @UseGuards(GameOrUserAuthGuard)
  @ApiOperation({
    summary: 'Transfer money from user main account',
    description:
      "Transfer money from the user's main account to another account",
  })
  @ApiBody({ type: TransferFromMainDto })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Transfer from main completed successfully.',
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Invalid transfer data or insufficient balance.',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Main account not found.',
  })
  @ApiResponse({
    status: HttpStatus.INTERNAL_SERVER_ERROR,
    description: 'Failed to process transfer.',
  })
  async transferFromMain(
    @Body(ValidationPipe) transferDto: TransferFromMainDto,
    @Req() req: Request,
  ): Promise<void> {
    const actor = resolveActor(req);
    requireStarbankActor(actor);
    return await this.starbankFacadeService.transferFromMain(
      transferDto.uuid,
      transferDto.to,
      transferDto.amount,
      transferDto.concept,
      actor,
    );
  }

  // @Public() is REQUIRED here and is not a loosening. The class-level
  // @Public() that used to blanket this controller is gone (it made every
  // balance and transaction readable by anyone), but the guard below
  // authenticates the Minecraft mod's OPAQUE server token, which is not a
  // JWT. The global JwtAuthGuard runs before route guards, so without this
  // it rejects the mod with 401 and GameServerAuthGuard never runs.
  @Public()
  @Post('shop')
  @UseGuards(GameServerAuthGuard)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Process shop transaction (buy/sell)',
    description:
      'Process a purchase or sale transaction with an NPC shop. Mints/moves ' +
      "money on the mod's behalf, so it is server-only: requires the mod's " +
      'Bearer token. Never user-reachable — it carries no ownership check.',
  })
  @ApiBody({ type: CreateShopTransactionDto })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Shop transaction processed successfully.',
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Invalid transaction data or insufficient balance.',
  })
  @ApiResponse({
    status: HttpStatus.INTERNAL_SERVER_ERROR,
    description: 'Failed to process shop transaction.',
  })
  async shopTransaction(
    @Body(ValidationPipe) shopDto: CreateShopTransactionDto,
  ): Promise<void> {
    return await this.starbankFacadeService.shop(shopDto);
  }

  @Public()
  @Post('shop/settle')
  @UseGuards(GameServerAuthGuard)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Settle or recover one game inventory operation' })
  @ApiBearerAuth()
  async settleShop(@Body(ValidationPipe) dto: SettleShopDto) {
    return this.starbankFacadeService.settleShop(dto);
  }

  @Public()
  @Post('movement/settle')
  @UseGuards(GameServerAuthGuard)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Settle or recover one in-game balance change (mod only)',
    description:
      'Adds `delta` to the main account, against the system account, ' +
      'once per `operationId`. A retry moves nothing and returns the first decision ' +
      'with the current balance.',
  })
  @ApiBearerAuth()
  async settleMovement(@Body(ValidationPipe) dto: SettleMovementDto) {
    return this.starbankFacadeService.settleMovement(dto);
  }

  // @Public() is REQUIRED here and is not a loosening. The class-level
  // @Public() that used to blanket this controller is gone (it made every
  // balance and transaction readable by anyone), but the guard below
  // authenticates the Minecraft mod's OPAQUE server token, which is not a
  // JWT. The global JwtAuthGuard runs before route guards, so without this
  // it rejects the mod with 401 and GameServerAuthGuard never runs.
  @Public()
  @Post('trainerdefeat')
  @UseGuards(GameServerAuthGuard)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Process trainer defeat reward',
    description:
      'Mint a money reward for defeating an NPC trainer. Server-only (same ' +
      'policy as `shop`): the reward is unilateral, so no user may call it.',
  })
  @ApiBody({ type: TrainerDefeatMoneyDto })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Trainer defeat reward processed successfully.',
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Invalid reward data.',
  })
  @ApiResponse({
    status: HttpStatus.INTERNAL_SERVER_ERROR,
    description: 'Failed to process trainer defeat reward.',
  })
  async trainerDefeat(
    @Body(ValidationPipe) trainerDto: TrainerDefeatMoneyDto,
  ): Promise<void> {
    return await this.starbankFacadeService.trainerDefeat(
      trainerDto.money,
      trainerDto.uuid,
    );
  }

  // @Public() is REQUIRED here and is not a loosening. The class-level
  // @Public() that used to blanket this controller is gone (it made every
  // balance and transaction readable by anyone), but the guard below
  // authenticates the Minecraft mod's OPAQUE server token, which is not a
  // JWT. The global JwtAuthGuard runs before route guards, so without this
  // it rejects the mod with 401 and GameServerAuthGuard never runs.
  @Public()
  @Post('set-balance')
  @UseGuards(GameServerAuthGuard)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Set a user main-account balance to an absolute target (mod only)',
    description:
      "Sets the player's main-account balance to `balance`, atomically ledgering " +
      'the signed delta as an AJUSTE against the system account. Mod-only: ' +
      'authenticated by the server Bearer, no `server` field, on the middleware ' +
      'exclude list. Mints/burns money, so it is never user-reachable.',
  })
  @ApiBody({ type: SetBalanceDto })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Balance set successfully.',
    schema: {
      type: 'object',
      properties: {
        balance: { type: 'number', example: 5000 },
        delta: { type: 'number', example: -250 },
      },
    },
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Main account not found.',
  })
  async setBalance(
    @Body(ValidationPipe) dto: SetBalanceDto,
  ): Promise<{ balance: number; delta: number }> {
    return await this.starbankFacadeService.setBalance(
      dto.uuid,
      dto.balance,
      dto.concept ?? '[AJUSTE] Ajuste de saldo',
    );
  }

  // ==================== TRANSACTION HISTORY ====================

  // ownership-ok: the account id is checked against the caller's own accounts
  // in StarbankFacadeService.assertOwnsAccount(). A numeric id is trivially
  // enumerable, so this read is owner-scoped even though the path carries no uuid.
  @RequireSession()
  @Get('transactions/:account')
  @ApiOperation({
    summary: 'Get transaction history for an account',
    description: 'Retrieve the transaction history for a specific account',
  })
  @ApiParam({
    name: 'account',
    description: 'Account ID',
    type: 'number',
    example: 123,
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description:
      'Transaction history retrieved successfully, newest first. Page with ' +
      '`before` (an id cursor) and narrow with `from` / `to`.',
    type: [StarBankTransaction],
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Account not found.',
  })
  @ApiResponse({
    status: HttpStatus.INTERNAL_SERVER_ERROR,
    description: 'Failed to retrieve transaction history.',
  })
  async getAccountTransactions(
    @Param('account', ParseIntPipe) account: number,
    @CurrentMcUuid() callerUuid: string,
    @Query() query: HistoryQueryDto,
  ): Promise<StarBankTransaction[]> {
    return await this.starbankFacadeService.getTransactions(
      account,
      query,
      callerUuid,
    );
  }

  // ownership-ok: the path uuid is discarded; the service is called with @CurrentMcUuid().
  @RequireSession()
  @Get('transactions/user/:uuid')
  @ApiOperation({
    summary: 'Get transaction history for a user',
    description:
      'Retrieve the transaction history for all accounts belonging to a user',
  })
  @ApiParam({
    name: 'uuid',
    description: 'User UUID',
    type: 'string',
    format: 'uuid',
    example: '67d9b543-5ac9-41e1-a8a5-20d7689e24a4',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description:
      'User transaction history retrieved successfully, newest first. Page with ' +
      '`before` (an id cursor) and narrow with `from` / `to`.',
    type: [StarBankTransaction],
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'User not found.',
  })
  @ApiResponse({
    status: HttpStatus.INTERNAL_SERVER_ERROR,
    description: 'Failed to retrieve transaction history.',
  })
  async getUserTransactions(
    @Param('uuid') _pathUuid: string,
    @CurrentMcUuid() uuid: string,
    @Query() query: HistoryQueryDto,
  ): Promise<StarBankTransaction[]> {
    return await this.starbankFacadeService.getTransactionsByUUID(uuid, query);
  }

  // ownership-ok: the account id is checked against the caller's own accounts
  // in StarbankFacadeService.assertOwnsAccount(). A numeric id is trivially
  // enumerable, so this read is owner-scoped even though the path carries no uuid.
  @RequireSession()
  @Get('transfers/:account')
  @ApiOperation({
    summary: 'Get transfer history for an account',
    description: 'Retrieve only transfer transactions for a specific account',
  })
  @ApiParam({
    name: 'account',
    description: 'Account ID',
    type: 'number',
    example: 123,
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Transfer history retrieved successfully.',
    type: [StarBankTransaction],
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Account not found.',
  })
  @ApiResponse({
    status: HttpStatus.INTERNAL_SERVER_ERROR,
    description: 'Failed to retrieve transfer history.',
  })
  async getAccountTransfers(
    @Param('account') account: number,
    @CurrentMcUuid() callerUuid: string,
  ): Promise<StarBankTransaction[]> {
    return await this.starbankFacadeService.getTransfers(account, callerUuid);
  }

  // ownership-ok: the path uuid is discarded; the service is called with @CurrentMcUuid().
  @RequireSession()
  @Get('transfers/user/:uuid')
  @ApiOperation({
    summary: 'Get transfer history for a user',
    description:
      'Retrieve only transfer transactions for all accounts belonging to a user',
  })
  @ApiParam({
    name: 'uuid',
    description: 'User UUID',
    type: 'string',
    format: 'uuid',
    example: '67d9b543-5ac9-41e1-a8a5-20d7689e24a4',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'User transfer history retrieved successfully.',
    type: [StarBankTransaction],
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'User not found.',
  })
  @ApiResponse({
    status: HttpStatus.INTERNAL_SERVER_ERROR,
    description: 'Failed to retrieve transfer history.',
  })
  async getUserTransfers(
    @Param('uuid') _pathUuid: string,
    @CurrentMcUuid() uuid: string,
  ): Promise<StarBankTransaction[]> {
    return await this.starbankFacadeService.getTransfersByUUID(uuid);
  }
}
