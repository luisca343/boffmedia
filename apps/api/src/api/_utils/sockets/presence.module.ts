import { Module } from '@nestjs/common';
import { DrizzleModule } from '@api/_utils/drizzle/drizzle.module';
import { PresenceService } from './presence.service';
import { PresenceRepository } from './repositories/presence.repository';

@Module({
  imports: [DrizzleModule],
  providers: [PresenceService, PresenceRepository],
  exports: [PresenceService],
})
export class PresenceModule {}
