import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { DrizzleModule } from '@api/_utils/drizzle/drizzle.module';
import { env } from '@/config/env';
import { NotificationsModule } from '../notifications/notifications.module';
import { ModerationController } from './moderation.controller';
import { ModerationAdminController } from './moderation-admin.controller';
import { ModerationService } from './moderation.service';
import { ModerationRepository } from './repositories/moderation.repository';
import { ContentBanGuard } from './content-ban.guard';

/**
 * `NotificationsModule` delivers the resolution to the reporter.
 * `AuditRepository` is provided by the global `AuditModule`.
 *
 * `ModerationService` and `ContentBanGuard` are exported so a UGC surface can
 * adopt the sanction with one decorator, without learning what a sanction is.
 */
@Module({
  imports: [
    DrizzleModule,
    // StepUpGuard verifies tokens with the same secret used to sign them.
    // Importing AuthModule here would close the cycle through StarbankModule.
    JwtModule.register({ secret: env.JWT_SECRET }),
    NotificationsModule,
  ],
  controllers: [ModerationController, ModerationAdminController],
  providers: [ModerationService, ModerationRepository, ContentBanGuard],
  exports: [ModerationService, ContentBanGuard],
})
export class ModerationModule {}
