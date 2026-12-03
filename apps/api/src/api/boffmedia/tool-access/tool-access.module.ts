import { Module } from '@nestjs/common';
import { DrizzleModule } from '@api/_utils/drizzle/drizzle.module';
import { ToolAccessController } from './tool-access.controller';
import { ToolAccessService } from './tool-access.service';
import { ToolAccessRepository } from './repositories/tool-access.repository';

// AuditService comes from the @Global AuditModule.
@Module({
  imports: [DrizzleModule],
  controllers: [ToolAccessController],
  providers: [ToolAccessService, ToolAccessRepository],
})
export class ToolAccessModule {}
