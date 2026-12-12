import { Module } from '@nestjs/common';
import { DrizzleModule } from '@api/_utils/drizzle/drizzle.module';
import {
  PC_MARKS_REPOSITORY_TOKEN,
  PC_PREFS_REPOSITORY_TOKEN,
} from '@api/_utils/repositories/interfaces/repository.token';
import { PcMarksController } from './pc-marks.controller';
import { PcPrefsController } from './pc-prefs.controller';
import { PcMarksService } from './services/pc-marks.service';
import { PcPrefsService } from './services/pc-prefs.service';
import { PcMarksRepository } from './repositories/pc-marks.repository';
import { PcPrefsRepository } from './repositories/pc-prefs.repository';

@Module({
  imports: [DrizzleModule],
  controllers: [PcMarksController, PcPrefsController],
  providers: [
    PcMarksService,
    PcPrefsService,
    {
      provide: PC_MARKS_REPOSITORY_TOKEN,
      useClass: PcMarksRepository,
    },
    {
      provide: PC_PREFS_REPOSITORY_TOKEN,
      useClass: PcPrefsRepository,
    },
  ],
  exports: [
    PcMarksService,
    PcPrefsService,
    PC_MARKS_REPOSITORY_TOKEN,
    PC_PREFS_REPOSITORY_TOKEN,
  ],
})
export class PcModule {}
