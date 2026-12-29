import { ALWAYS_THROTTLE } from '@api/_utils/guards/global-throttler.guard';
import { refreshTracker } from './refresh-tracker';
import {
  Controller,
  SetMetadata,
  Post,
  Body,
  HttpStatus,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { Public } from '@api/_utils/decorators/public.decorator';
import { AuditService } from '@api/_repositories/audit.service';
import { AUDIT_SUBJECT } from '@/_db/schema/BoffMediaEvents';
import { ApiErrorCode, userError } from '@/common/errors/user-error';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiExtraModels,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { AuthThrottlerGuard } from '@api/_utils/guards/auth-throttler.guard';
import { JwtAuthGuard } from './jwt-auth.guard';
import {
  CurrentUser,
  AuthPrincipal,
} from '@api/_utils/decorators/current-user.decorator';
import { AuthService } from './auth.service';
import { PasswordResetService } from './password-reset.service';
import { EmailVerificationService } from './email-verification.service';
import { BoffMediaUsersRepository } from '@api/boffmedia/users/repositories/users.repository';
import { CreateUserDto } from '@api/boffmedia/users/dto/create-user.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { GoogleCallbackDto } from './dto/google-callback.dto';
import { DiscordCallbackDto } from './dto/discord-callback.dto';
import { TwitchCallbackDto } from './dto/twitch-callback.dto';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { VerifyEmailDto } from './dto/verify-email.dto';
import { ResendVerificationDto } from './dto/resend-verification.dto';
import {
  AuthLoginResponseEntity,
  AuthRefreshResponseEntity,
  AuthTwoFactorChallengeEntity,
} from './entities/auth-response.entity';

@ApiTags('BoffMedia | Authentication')
// Login and the three OAuth callbacks answer with EITHER a session or a
// two-factor challenge — an admin account never gets the former without the
// latter. Registered here so the challenge shape reaches the generated client.
@ApiExtraModels(AuthTwoFactorChallengeEntity)
@Public()
@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly passwordResetService: PasswordResetService,
    private readonly emailVerificationService: EmailVerificationService,
    private readonly usersRepository: BoffMediaUsersRepository,
    private readonly audit: AuditService,
  ) {}

  @Post('login')
  @UseGuards(AuthThrottlerGuard)
  // Keyed on the submitted username, not the IP (see AuthThrottlerGuard), so
  // this is 5 guesses per minute against one account rather than a shared
  // budget. A person who has genuinely mistyped their password twice is not
  // inconvenienced; 14 400 offline-free guesses a day was more room than a
  // targeted attacker needs.
  @Throttle({ default: { ttl: 60_000, limit: 5 } })
  @ApiOperation({ summary: 'Login user' })
  @ApiResponse({
    status: HttpStatus.OK,
    description:
      'User logged in successfully — OR, for an account holding an admin role, an AuthTwoFactorChallengeEntity carrying no tokens at all. Check for `two_factor` before reading `access_token`.',
    type: AuthLoginResponseEntity,
  })
  @ApiResponse({
    status: HttpStatus.UNAUTHORIZED,
    description: 'Invalid credentials.',
  })
  async login(@Body() loginDto: CreateUserDto) {
    const user = await this.authService.validateUser(
      loginDto.username,
      loginDto.password,
    );
    if (!user) {
      throw new UnauthorizedException(
        userError(ApiErrorCode.AUTH_INVALID_CREDENTIALS, 'Invalid credentials'),
      );
    }

    return this.authService.login(user);
  }

  @Post('refresh')
  @SetMetadata(ALWAYS_THROTTLE, true)
  @Throttle({ default: { ttl: 60_000, limit: 10, getTracker: refreshTracker } })
  @ApiOperation({ summary: 'Refresh JWT token' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Token refreshed successfully.',
    type: AuthRefreshResponseEntity,
  })
  async refreshToken(@Body() body: RefreshTokenDto) {
    return this.authService.refreshToken(body.refresh_token);
  }

  @Post('google/callback')
  @ApiOperation({ summary: 'Handle Google authentication callback' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Google user authenticated successfully.',
    type: AuthLoginResponseEntity,
  })
  async googleAuthRedirect(@Body() body: GoogleCallbackDto) {
    return this.authService.googleLogin(body);
  }

  @Post('discord/callback')
  @ApiOperation({ summary: 'Handle Discord authentication callback' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Discord user authenticated successfully.',
    type: AuthLoginResponseEntity,
  })
  async discordAuthRedirect(@Body() body: DiscordCallbackDto) {
    return this.authService.discordLogin(body);
  }

  @Post('twitch/callback')
  @ApiOperation({ summary: 'Handle Twitch authentication callback' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Twitch user authenticated successfully.',
    type: AuthLoginResponseEntity,
  })
  async twitchAuthRedirect(@Body() body: TwitchCallbackDto) {
    return this.authService.twitchLogin(body);
  }

  // ==================== PASSWORD RESET ====================

  @Post('forgot')
  @UseGuards(AuthThrottlerGuard)
  @Throttle({ default: { ttl: 60_000, limit: 5 } })
  @ApiOperation({ summary: 'Request a password-reset email' })
  @ApiResponse({
    status: HttpStatus.OK,
    description:
      'Always succeeds (does not reveal whether the email is registered).',
  })
  async forgotPassword(@Body() dto: ForgotPasswordDto) {
    await this.passwordResetService.requestReset(dto.email);
    // Generic response — never leak whether the address exists.
    return { success: true };
  }

  @Post('reset')
  @UseGuards(AuthThrottlerGuard)
  @Throttle({ default: { ttl: 60_000, limit: 5 } })
  @ApiOperation({ summary: 'Reset a password using an emailed token' })
  @ApiResponse({ status: HttpStatus.OK, description: 'Password updated.' })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Invalid or expired token, or weak password.',
  })
  async resetPassword(@Body() dto: ResetPasswordDto) {
    return this.passwordResetService.resetPassword(dto.token, dto.newPassword);
  }

  // ==================== EMAIL VERIFICATION ====================

  @Post('verify-email')
  @UseGuards(AuthThrottlerGuard)
  @Throttle({ default: { ttl: 60_000, limit: 5 } })
  @ApiOperation({ summary: 'Verify an email using an emailed token' })
  @ApiResponse({ status: HttpStatus.OK, description: 'Email verified.' })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Invalid or expired token.',
  })
  async verifyEmail(@Body() dto: VerifyEmailDto) {
    return this.emailVerificationService.verify(dto.token);
  }

  @Post('resend-verification')
  @UseGuards(AuthThrottlerGuard)
  @Throttle({ default: { ttl: 60_000, limit: 5 } })
  @ApiOperation({ summary: 'Send (or resend) a verification email' })
  @ApiResponse({
    status: HttpStatus.OK,
    description:
      'Always succeeds (does not reveal whether the email is registered/verified).',
  })
  async resendVerification(@Body() dto: ResendVerificationDto) {
    await this.emailVerificationService.sendVerification(dto.email);
    return { success: true };
  }

  // ==================== SESSION REVOCATION ====================

  @Post('signout-everywhere')
  // JwtAuthGuard explicitly, because the class is @Public(): that skips the
  // global guard, so without this `req.user` is never populated and the route
  // answers 401 to a perfectly valid Bearer token. Every other route on this
  // controller genuinely is anonymous; this one is the exception.
  @UseGuards(JwtAuthGuard, AuthThrottlerGuard)
  @ApiBearerAuth('JWT')
  @Throttle({ default: { ttl: 60_000, limit: 10 } })
  @ApiOperation({
    summary: 'Sign out from all devices (invalidate all sessions)',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Signed out from all devices.',
  })
  @ApiResponse({
    status: HttpStatus.UNAUTHORIZED,
    description: 'Not authenticated.',
  })
  async signoutEverywhere(@CurrentUser() user: AuthPrincipal) {
    await this.usersRepository.bumpSessionVersion(user.userId);
    await this.audit.record({
      domain: 'boffmedia',
      subjectType: AUDIT_SUBJECT.USER,
      subjectId: user.userId,
      action: 'user.sessions_revoked',
      actor: user.userId,
      metadata: { reason: 'signout-everywhere' },
    });
    return { success: true };
  }
}
