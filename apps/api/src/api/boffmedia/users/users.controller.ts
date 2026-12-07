import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Query,
  UseGuards,
  ParseIntPipe,
  HttpStatus,
  HttpException,
} from '@nestjs/common';
import { Public } from '@api/_utils/decorators/public.decorator';
import { PaginationQueryDto } from '@api/_utils/dto/pagination.dto';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiQuery,
  ApiBody,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { AuthThrottlerGuard } from '@api/_utils/guards/auth-throttler.guard';
import { JwtAuthGuard } from '@api/auth/jwt-auth.guard';
import { RolesGuard } from '@api/_utils/guards/roles.guard';
import { OwnerOrAdminGuard } from '@api/_utils/guards/owner-or-admin.guard';
import { FullSessionGuard } from '@api/_utils/guards/full-session.guard';
import { GameServerAuthGuard } from '@api/_utils/guards/game-server-auth.guard';
import { Roles } from '@api/_utils/decorators/roles.decorator';
import { USER_ROLES } from '@api/_utils/auth/roles.constants';
import { PasswordService } from '@api/auth/password.service';
import { BoffMediaUsersFacadeService } from './users.facade.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { ChangePasswordDto } from './dto/change-password.dto';
import {
  MinecraftRegistrationDto,
  MinecraftLinkDto,
} from './dto/minecraft-registration.dto';
import { GoogleAuthDto } from './dto/google-auth.dto';
import { LinkSteamDto } from './dto/link-steam.dto';
import { LinkDiscordDto } from './dto/link-discord.dto';
import { LinkGoogleDto } from './dto/link-google.dto';
import { LinkTwitchDto } from './dto/link-twitch.dto';
import { LinkTwitchCodeDto } from './dto/link-twitch-code.dto';
import { UserLoginDto } from './dto/user-login.dto';
import { SuccessResponse } from '@api/_utils/entities/common-response.entity';

// Import entities
import { BoffMediaUserEntity } from './entities/user.entity';
import { FullUserEntity } from './entities/full-user.entity';
import { UserWithIntegrationsEntity } from './entities/user-with-integrations.entity';
import { SessionUserEntity } from './entities/session-user.entity';
import { UserStatisticsEntity } from './entities/user-statistics.entity';
import { IntegratedUserCreationResultEntity } from './entities/user-creation-result';
import { AuthenticationResultEntity } from './entities/integrations.entity';
import { UsersPaginatedResponseEntity } from './entities/users-paginated-response.entity';
import { UserRolesResponseEntity } from './entities/user-roles-response.entity';
import { UserValidationResponseEntity } from './entities/user-validation-response.entity';
import { BatchUsersDto } from './dto/batch-users.dto';
import { Logger } from 'nestjs-pino';

/**
 * User account and role administration — requires BOFF_ADMIN only (superuser access).
 *
 * Rationale: This controller manages user accounts and role assignments.
 * Granting content or release sub-roles access to this endpoint would allow
 * privilege escalation (e.g., granting themselves higher roles). Only the
 * superuser role (BOFF_ADMIN) should ever control account creation, deletion,
 * and role management.
 *
 * The audit log requires BOFF_ADMIN_CONTENT, but users/admin operations are
 * too sensitive for delegation to sub-roles.
 */
@ApiTags('BoffMedia | Users')
@Controller('users')
export class BoffMediaUsersController {
  constructor(
    private readonly logger: Logger,

    private readonly usersFacadeService: BoffMediaUsersFacadeService,
    private readonly passwordService: PasswordService,
  ) {}

  // ==================== USER CREATION ====================

  @Public()
  @Post()
  @ApiOperation({ summary: 'Create a new BoffMedia user' })
  @ApiResponse({
    status: 201,
    description: 'User created successfully',
    type: BoffMediaUserEntity,
  })
  @ApiResponse({ status: 400, description: 'Invalid input data' })
  @ApiResponse({ status: 409, description: 'User already exists' })
  @ApiBody({ type: CreateUserDto })
  async create(@Body() createUserDto: CreateUserDto) {
    this.logger.log(`Creating user: ${createUserDto.username}`);
    // Strong-password policy on credential sign-up only. Kept here (not on
    // CreateUserDto) because that DTO is reused by /auth/login, and not in the
    // shared createUser() because OAuth/Minecraft accounts get an auto-generated
    // password with no symbol.
    const validation = this.passwordService.validatePassword(
      createUserDto.password,
    );
    if (!validation.isValid) {
      throw new HttpException(
        validation.errors.join('; '),
        HttpStatus.BAD_REQUEST,
      );
    }
    try {
      const user = await this.usersFacadeService.createUser({
        email: createUserDto.email,
        username: createUserDto.username,
        password: createUserDto.password,
        uuid: createUserDto.uuid,
      });

      return user;
    } catch (error: any) {
      // Typed errors (409 already-exists, 400 validation) are meant for the
      // client. Anything else is an infra failure whose message carries the
      // failed SQL and its bound params - log it, return nothing about it.
      if (error instanceof HttpException) throw error;
      this.logger.error('Failed to create BoffMedia user:', error);
      throw new HttpException(
        'User creation failed',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  // Machine-authed, not world-string-authed. These two are the last routes that
  // create or move a Minecraft link, and `MC_WORLD` — their old credential —
  // ships inside the browser bundle, so anyone who knew a player's UUID could
  // attach it to their own account. The mod already sends TERAS_API_TOKEN.
  // Human linking goes through Microsoft now (/auth/minecraft/link/*).
  @Public()
  @UseGuards(GameServerAuthGuard)
  @Post('minecraft/register')
  @ApiOperation({ summary: 'Register a new user with Minecraft integration' })
  @ApiResponse({
    status: 201,
    description: 'User registered with full integration',
    type: IntegratedUserCreationResultEntity,
  })
  @ApiResponse({ status: 400, description: 'Invalid registration data' })
  @ApiBody({ type: MinecraftRegistrationDto })
  async registerMinecraftUser(@Body() registerData: MinecraftRegistrationDto) {
    try {
      const result =
        await this.usersFacadeService.createMinecraftUser(registerData);

      return {
        user: result.boffMediaUser,
        smartRotomUser: result.smartRotomUser,
        starbankAccounts: result.starbankAccounts,
        isNewBoffMediaUser: result.isNewBoffMediaUser,
        isNewSmartRotomUser: result.isNewSmartRotomUser,
      };
    } catch (error: any) {
      throw new HttpException(error.message, HttpStatus.BAD_REQUEST);
    }
  }

  @Public()
  @UseGuards(GameServerAuthGuard, AuthThrottlerGuard)
  @Throttle({ default: { ttl: 60_000, limit: 5 } })
  @Post('minecraft/link')
  @ApiOperation({ summary: 'Link existing user to Minecraft account' })
  @ApiResponse({
    status: 200,
    description: 'Minecraft account linked successfully',
    type: UserWithIntegrationsEntity,
  })
  @ApiResponse({ status: 400, description: 'Invalid linking data' })
  @ApiResponse({ status: 401, description: 'Invalid credentials' })
  @ApiBody({ type: MinecraftLinkDto })
  async linkMinecraftAccount(@Body() linkData: MinecraftLinkDto) {
    try {
      const result =
        await this.usersFacadeService.linkMinecraftAccount(linkData);

      return {
        boffMediaUser: result.boffMediaUser,
        smartRotomUser: result.smartRotomUser,
        starbankAccounts: result.starbankAccounts,
      };
    } catch (error: any) {
      throw new HttpException(error.message, HttpStatus.BAD_REQUEST);
    }
  }

  @Public()
  @Post('google/auth')
  @ApiOperation({ summary: 'Authenticate or create user via Google OAuth' })
  @ApiResponse({
    status: 200,
    description: 'Google authentication successful',
    type: SessionUserEntity,
  })
  @ApiResponse({ status: 400, description: 'Invalid Google data' })
  @ApiBody({ type: GoogleAuthDto })
  async googleAuth(@Body() googleData: GoogleAuthDto) {
    try {
      const sessionUser =
        await this.usersFacadeService.createFromGoogle(googleData);
      return sessionUser;
    } catch (error: any) {
      throw new HttpException(error.message, HttpStatus.BAD_REQUEST);
    }
  }

  // ==================== USER RETRIEVAL ====================

  @Get()
  @UseGuards(JwtAuthGuard, RolesGuard)
  // SUPERUSER_ONLY_REASON: account and role administration. A content or release
  // sub-role must never be able to edit accounts or grant roles - that is the whole
  // point of the W8 split (least privilege), not an oversight.
  @Roles(USER_ROLES.BOFF_ADMIN)
  @ApiBearerAuth('JWT')
  @ApiOperation({ summary: 'Get all BoffMedia users' })
  @ApiResponse({
    status: 200,
    description: 'Users retrieved successfully',
    type: UsersPaginatedResponseEntity,
  })
  @ApiQuery({
    name: 'limit',
    required: false,
    type: Number,
    description: 'Limit number of results',
  })
  @ApiQuery({
    name: 'offset',
    required: false,
    type: Number,
    description: 'Offset for pagination',
  })
  async findAll(@Query() q: PaginationQueryDto) {
    const { limit, offset } = q;
    try {
      const users = await this.usersFacadeService.getAllUsers();

      // Apply pagination if provided
      let paginatedUsers = users;
      if (limit && offset !== undefined) {
        paginatedUsers = users.slice(offset, offset + limit);
      } else if (limit) {
        paginatedUsers = users.slice(0, limit);
      }

      return {
        users: paginatedUsers,
        total: users.length,
        limit,
        offset,
      };
    } catch (error: any) {
      throw new HttpException(error.message, HttpStatus.INTERNAL_SERVER_ERROR);
    }
  }

  @Get('statistics')
  @UseGuards(JwtAuthGuard, RolesGuard)
  // SUPERUSER_ONLY_REASON: account and role administration. A content or release
  // sub-role must never be able to edit accounts or grant roles - that is the whole
  // point of the W8 split (least privilege), not an oversight.
  @Roles(USER_ROLES.BOFF_ADMIN)
  @ApiBearerAuth('JWT')
  @ApiOperation({ summary: 'Get user statistics with integrations' })
  @ApiResponse({
    status: 200,
    description: 'Statistics retrieved successfully',
    type: UserStatisticsEntity,
  })
  async getStatistics() {
    try {
      const stats = await this.usersFacadeService.getUserStatistics();
      return stats;
    } catch (error: any) {
      throw new HttpException(error.message, HttpStatus.INTERNAL_SERVER_ERROR);
    }
  }

  @Get(':id')
  @UseGuards(JwtAuthGuard, OwnerOrAdminGuard)
  @ApiBearerAuth('JWT')
  @ApiOperation({ summary: 'Get user by ID' })
  @ApiParam({ name: 'id', type: 'number', description: 'User ID' })
  @ApiResponse({
    status: 200,
    description: 'User found',
    type: BoffMediaUserEntity,
  })
  @ApiResponse({ status: 404, description: 'User not found' })
  async findOne(@Param('id', ParseIntPipe) id: number) {
    try {
      const user = await this.usersFacadeService.getUserById(id);

      if (!user) {
        throw new HttpException('User not found', HttpStatus.NOT_FOUND);
      }

      return user;
    } catch (error: any) {
      if (error instanceof HttpException) throw error;
      throw new HttpException(error.message, HttpStatus.INTERNAL_SERVER_ERROR);
    }
  }

  @Get(':id/integrations')
  @UseGuards(JwtAuthGuard, OwnerOrAdminGuard)
  @ApiBearerAuth('JWT')
  @ApiOperation({
    summary: 'Get user with all integrations (SmartRotom, Starbank, Roles)',
  })
  @ApiParam({ name: 'id', type: 'number', description: 'User ID' })
  @ApiResponse({
    status: 200,
    description: 'User with integrations found',
    type: UserWithIntegrationsEntity,
  })
  @ApiResponse({ status: 404, description: 'User not found' })
  async findUserWithIntegrations(@Param('id', ParseIntPipe) id: number) {
    try {
      const userWithIntegrations =
        await this.usersFacadeService.getUserWithIntegrations(
          id.toString(),
          'id',
        );

      if (!userWithIntegrations) {
        throw new HttpException('User not found', HttpStatus.NOT_FOUND);
      }

      return userWithIntegrations;
    } catch (error: any) {
      if (error instanceof HttpException) throw error;
      throw new HttpException(error.message, HttpStatus.INTERNAL_SERVER_ERROR);
    }
  }

  @Get('username/:username')
  @UseGuards(JwtAuthGuard, RolesGuard)
  // SUPERUSER_ONLY_REASON: account and role administration. A content or release
  // sub-role must never be able to edit accounts or grant roles - that is the whole
  // point of the W8 split (least privilege), not an oversight.
  @Roles(USER_ROLES.BOFF_ADMIN)
  @ApiBearerAuth('JWT')
  @ApiOperation({ summary: 'Get user by username' })
  @ApiParam({ name: 'username', type: 'string', description: 'Username' })
  @ApiResponse({
    status: 200,
    description: 'User found',
    type: BoffMediaUserEntity,
  })
  @ApiResponse({ status: 404, description: 'User not found' })
  async findByUsername(@Param('username') username: string) {
    try {
      const user = await this.usersFacadeService.getUserByUsername(username);

      if (!user) {
        throw new HttpException('User not found', HttpStatus.NOT_FOUND);
      }

      return user;
    } catch (error: any) {
      if (error instanceof HttpException) throw error;
      throw new HttpException(error.message, HttpStatus.INTERNAL_SERVER_ERROR);
    }
  }

  @Get('username/:username/full')
  @UseGuards(JwtAuthGuard, RolesGuard)
  // SUPERUSER_ONLY_REASON: account and role administration. A content or release
  // sub-role must never be able to edit accounts or grant roles - that is the whole
  // point of the W8 split (least privilege), not an oversight.
  @Roles(USER_ROLES.BOFF_ADMIN)
  @ApiBearerAuth('JWT')
  @ApiOperation({
    summary: 'Get full user data by username (with SmartRotom data)',
  })
  @ApiParam({ name: 'username', type: 'string', description: 'Username' })
  @ApiResponse({
    status: 200,
    description: 'Full user data found',
    type: FullUserEntity,
  })
  @ApiResponse({ status: 404, description: 'User not found' })
  async findFullUserByUsername(@Param('username') username: string) {
    try {
      const fullUser =
        await this.usersFacadeService.getFullUserByUsername(username);

      if (!fullUser) {
        throw new HttpException('User not found', HttpStatus.NOT_FOUND);
      }

      return fullUser;
    } catch (error: any) {
      if (error instanceof HttpException) throw error;
      throw new HttpException(error.message, HttpStatus.INTERNAL_SERVER_ERROR);
    }
  }

  @Get('email/:email')
  @UseGuards(JwtAuthGuard, RolesGuard)
  // SUPERUSER_ONLY_REASON: account and role administration. A content or release
  // sub-role must never be able to edit accounts or grant roles - that is the whole
  // point of the W8 split (least privilege), not an oversight.
  @Roles(USER_ROLES.BOFF_ADMIN)
  @ApiBearerAuth('JWT')
  @ApiOperation({ summary: 'Get user by email' })
  @ApiParam({ name: 'email', type: 'string', description: 'Email address' })
  @ApiResponse({
    status: 200,
    description: 'User found',
    type: SessionUserEntity,
  })
  @ApiResponse({ status: 404, description: 'User not found' })
  async findByEmail(@Param('email') email: string) {
    try {
      const sessionUser = await this.usersFacadeService.findByEmail(email);

      if (!sessionUser) {
        throw new HttpException('User not found', HttpStatus.NOT_FOUND);
      }

      return sessionUser;
    } catch (error: any) {
      if (error instanceof HttpException) throw error;
      throw new HttpException(error.message, HttpStatus.INTERNAL_SERVER_ERROR);
    }
  }

  @Get(':id/roles')
  @UseGuards(JwtAuthGuard, OwnerOrAdminGuard)
  @ApiBearerAuth('JWT')
  @ApiOperation({ summary: 'Get user roles' })
  @ApiParam({ name: 'id', type: 'number', description: 'User ID' })
  @ApiResponse({
    status: 200,
    description: 'User roles retrieved',
    type: UserRolesResponseEntity,
  })
  @ApiResponse({ status: 404, description: 'User not found' })
  async getUserRoles(@Param('id', ParseIntPipe) id: number) {
    try {
      const roles = await this.usersFacadeService.getUserRoles(id);
      return { roles };
    } catch (error: any) {
      throw new HttpException(error.message, HttpStatus.INTERNAL_SERVER_ERROR);
    }
  }

  // ==================== USER UPDATE ====================

  @Patch(':id')
  @UseGuards(JwtAuthGuard, OwnerOrAdminGuard, FullSessionGuard)
  @ApiBearerAuth('JWT')
  @ApiOperation({ summary: 'Update user by ID' })
  @ApiParam({ name: 'id', type: 'number', description: 'User ID' })
  @ApiResponse({
    status: 200,
    description: 'User updated successfully',
    type: BoffMediaUserEntity,
  })
  @ApiResponse({ status: 404, description: 'User not found' })
  @ApiResponse({ status: 400, description: 'Invalid update data' })
  @ApiBody({ type: UpdateUserDto })
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateUserDto: UpdateUserDto,
  ) {
    try {
      const updatedUser = await this.usersFacadeService.updateUser(
        id,
        updateUserDto,
      );
      return updatedUser;
    } catch (error: any) {
      throw new HttpException(error.message, HttpStatus.BAD_REQUEST);
    }
  }

  @Post(':id/password')
  @UseGuards(JwtAuthGuard, OwnerOrAdminGuard, FullSessionGuard)
  @ApiBearerAuth('JWT')
  @ApiOperation({
    summary: 'Change a user password (verifies current password)',
  })
  @ApiResponse({ status: 200, description: 'Password changed successfully' })
  @ApiResponse({ status: 401, description: 'Current password is incorrect' })
  @ApiBody({ type: ChangePasswordDto })
  async changePassword(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ChangePasswordDto,
  ) {
    return await this.usersFacadeService.changePassword(
      id,
      dto.currentPassword,
      dto.newPassword,
    );
  }

  @Post(':id/link/steam')
  @UseGuards(JwtAuthGuard, OwnerOrAdminGuard, FullSessionGuard)
  @ApiBearerAuth('JWT')
  @ApiOperation({
    summary: 'Link a verified SteamID64 to a user (Steam is link-only)',
  })
  @ApiParam({ name: 'id', type: 'number', description: 'User ID' })
  @ApiResponse({
    status: 200,
    description: 'Steam account linked successfully',
    type: BoffMediaUserEntity,
  })
  @ApiResponse({
    status: 409,
    description: 'Steam account already linked to another user',
  })
  async linkSteam(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: LinkSteamDto,
  ) {
    return this.usersFacadeService.linkSteam(id, dto.steamId);
  }

  @Post(':id/link/discord')
  @UseGuards(JwtAuthGuard, OwnerOrAdminGuard, FullSessionGuard)
  @ApiBearerAuth('JWT')
  @ApiOperation({
    summary:
      'Link a verified Discord id to a user (session-preserving linking)',
  })
  @ApiParam({ name: 'id', type: 'number', description: 'User ID' })
  @ApiResponse({
    status: 200,
    description: 'Discord account linked successfully',
    type: BoffMediaUserEntity,
  })
  @ApiResponse({
    status: 409,
    description: 'Discord account already linked to another user',
  })
  async linkDiscord(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: LinkDiscordDto,
  ) {
    return this.usersFacadeService.linkDiscord(id, dto.discordId);
  }

  @Post(':id/link/google')
  @UseGuards(JwtAuthGuard, OwnerOrAdminGuard, FullSessionGuard)
  @ApiBearerAuth('JWT')
  @ApiOperation({
    summary: 'Link a verified Google id to a user (session-preserving linking)',
  })
  @ApiParam({ name: 'id', type: 'number', description: 'User ID' })
  @ApiResponse({
    status: 200,
    description: 'Google account linked successfully',
    type: BoffMediaUserEntity,
  })
  @ApiResponse({
    status: 409,
    description: 'Google account already linked to another user',
  })
  async linkGoogle(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: LinkGoogleDto,
  ) {
    return this.usersFacadeService.linkGoogle(id, dto.googleId);
  }

  @Post(':id/link/twitch')
  @UseGuards(JwtAuthGuard, OwnerOrAdminGuard, FullSessionGuard)
  @ApiBearerAuth('JWT')
  @ApiOperation({
    summary: 'Link a verified Twitch id to a user (session-preserving linking)',
  })
  @ApiParam({ name: 'id', type: 'number', description: 'User ID' })
  @ApiResponse({
    status: 200,
    description: 'Twitch account linked successfully',
    type: BoffMediaUserEntity,
  })
  @ApiResponse({
    status: 409,
    description: 'Twitch account already linked to another user',
  })
  async linkTwitch(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: LinkTwitchDto,
  ) {
    return this.usersFacadeService.linkTwitch(id, dto.twitchId);
  }

  @Post(':id/link/twitch/code')
  @UseGuards(JwtAuthGuard, OwnerOrAdminGuard, FullSessionGuard)
  @ApiBearerAuth('JWT')
  @ApiOperation({
    summary:
      'Link Twitch from an OAuth code: the API exchanges the code, so no token reaches the browser',
  })
  @ApiParam({ name: 'id', type: 'number', description: 'User ID' })
  @ApiResponse({
    status: 200,
    description: 'Twitch account linked successfully',
    type: BoffMediaUserEntity,
  })
  @ApiResponse({
    status: 400,
    description: 'Twitch rejected the code or the redirect is not allowed',
  })
  @ApiResponse({
    status: 409,
    description: 'Twitch account already linked to another user',
  })
  async linkTwitchWithCode(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: LinkTwitchCodeDto,
  ) {
    return this.usersFacadeService.linkTwitchWithCode(id, dto);
  }

  @Delete(':id/link/:provider')
  @UseGuards(JwtAuthGuard, OwnerOrAdminGuard, FullSessionGuard)
  @ApiBearerAuth('JWT')
  @ApiOperation({ summary: 'Unlink an OAuth provider from a user' })
  @ApiParam({ name: 'id', type: 'number', description: 'User ID' })
  @ApiParam({
    name: 'provider',
    enum: ['google', 'discord', 'twitch', 'steam'],
    description: 'Provider to unlink',
  })
  @ApiResponse({
    status: 200,
    description: 'Provider unlinked successfully',
    type: BoffMediaUserEntity,
  })
  @ApiResponse({ status: 400, description: 'Invalid provider' })
  async unlinkProvider(
    @Param('id', ParseIntPipe) id: number,
    @Param('provider') provider: 'google' | 'discord' | 'twitch' | 'steam',
  ) {
    try {
      return await this.usersFacadeService.unlinkProvider(id, provider);
    } catch (error: any) {
      throw new HttpException(error.message, HttpStatus.BAD_REQUEST);
    }
  }

  // ==================== USER DELETION ====================

  @Delete(':id')
  @UseGuards(JwtAuthGuard, OwnerOrAdminGuard, FullSessionGuard)
  @ApiBearerAuth('JWT')
  @ApiOperation({ summary: 'Delete user by ID' })
  @ApiParam({ name: 'id', type: 'number', description: 'User ID' })
  @ApiResponse({
    status: 200,
    description: 'User deleted successfully',
    type: SuccessResponse,
  })
  @ApiResponse({ status: 404, description: 'User not found' })
  async remove(@Param('id', ParseIntPipe) id: number) {
    try {
      const result = await this.usersFacadeService.deleteUser(id);

      if (!result.success) {
        throw new HttpException(result.message, HttpStatus.BAD_REQUEST);
      }

      return { deleted: true, message: result.message };
    } catch (error: any) {
      if (error instanceof HttpException) throw error;
      throw new HttpException(error.message, HttpStatus.INTERNAL_SERVER_ERROR);
    }
  }

  // ==================== AUTHENTICATION ====================

  @Public()
  @Post('auth/login')
  @UseGuards(AuthThrottlerGuard)
  @Throttle({ default: { ttl: 60_000, limit: 10 } })
  @ApiOperation({ summary: 'Authenticate user with username and password' })
  @ApiResponse({
    status: 200,
    description: 'Authentication successful',
    type: AuthenticationResultEntity,
  })
  @ApiResponse({ status: 401, description: 'Invalid credentials' })
  @ApiBody({ type: UserLoginDto })
  async login(@Body() loginDto: UserLoginDto) {
    try {
      const authResult = await this.usersFacadeService.validateUser(
        loginDto.username,
        loginDto.password,
      );

      if (!authResult) {
        throw new HttpException('Invalid credentials', HttpStatus.UNAUTHORIZED);
      }

      return authResult;
    } catch (error: any) {
      if (error instanceof HttpException) throw error;
      throw new HttpException(error.message, HttpStatus.INTERNAL_SERVER_ERROR);
    }
  }

  // ==================== BATCH OPERATIONS ====================

  @Post('batch')
  @UseGuards(JwtAuthGuard, RolesGuard)
  // SUPERUSER_ONLY_REASON: account and role administration. A content or release
  // sub-role must never be able to edit accounts or grant roles - that is the whole
  // point of the W8 split (least privilege), not an oversight.
  @Roles(USER_ROLES.BOFF_ADMIN)
  @ApiBearerAuth('JWT')
  @ApiOperation({ summary: 'Get multiple users with integrations by IDs' })
  @ApiResponse({
    status: 200,
    description: 'Batch users retrieved successfully',
    type: UserWithIntegrationsEntity,
    isArray: true,
  })
  @ApiBody({ type: BatchUsersDto })
  async getBatchUsersWithIntegrations(@Body() body: BatchUsersDto) {
    try {
      const { userIds } = body;

      if (!Array.isArray(userIds) || userIds.length === 0) {
        throw new HttpException(
          'Valid array of user IDs is required',
          HttpStatus.BAD_REQUEST,
        );
      }

      const users =
        await this.usersFacadeService.getMultipleUsersWithIntegrations(userIds);
      return users;
    } catch (error: any) {
      if (error instanceof HttpException) throw error;
      throw new HttpException(error.message, HttpStatus.INTERNAL_SERVER_ERROR);
    }
  }

  // ==================== VALIDATION ====================

  @Throttle({ default: { ttl: 60_000, limit: 5 } })
  @Public()
  // ownership-ok: public by design - the signup availability check. It returns a
  // bare boolean and no user data. It is an account-existence oracle, which is why
  // it is throttled: unthrottled it confirmed whether any given email has an
  // account, at unlimited rate, to anyone.
  @Get('validate/:type/:identifier')
  @ApiOperation({ summary: 'Validate if user exists by different identifiers' })
  @ApiParam({
    name: 'type',
    enum: ['id', 'username', 'email', 'uuid'],
    description: 'Type of identifier',
  })
  @ApiParam({
    name: 'identifier',
    type: 'string',
    description: 'Identifier value',
  })
  @ApiResponse({
    status: 200,
    description: 'Validation result',
    type: UserValidationResponseEntity,
  })
  async validateUserExists(
    @Param('type') type: 'id' | 'username' | 'email' | 'uuid',
    @Param('identifier') identifier: string,
  ) {
    try {
      const exists = await this.usersFacadeService.validateUserExists(
        identifier,
        type,
      );
      return { exists, type, identifier };
    } catch (error: any) {
      throw new HttpException(error.message, HttpStatus.INTERNAL_SERVER_ERROR);
    }
  }
}
