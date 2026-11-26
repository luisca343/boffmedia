import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { HytaleController } from './hytale.controller';
import { HytaleService } from './hytale.service';

@Module({
  imports: [ConfigModule],
  controllers: [HytaleController],
  providers: [HytaleService],
})
export class HytaleModule {}
