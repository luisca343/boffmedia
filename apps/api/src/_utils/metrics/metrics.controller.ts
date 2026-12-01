import {
  CanActivate,
  Controller,
  ExecutionContext,
  Get,
  Injectable,
  Res,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { PrometheusController } from '@willsoto/nestjs-prometheus';
import { createHash, timingSafeEqual } from 'crypto';
import type { Request, Response } from 'express';
import { Public } from '@api/_utils/decorators/public.decorator';
import { SkipEnvelope } from '@/common/decorators/skip-envelope.decorator';
import { env } from '@/config/env';

@Injectable()
class MetricsAuthGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const secret = env.METRICS_SCRAPE_TOKEN;
    const authorization = context.switchToHttp().getRequest<Request>()
      .headers.authorization;
    const token = /^Bearer ([A-Za-z0-9_-]+)$/i.exec(authorization ?? '')?.[1];
    if (
      !secret ||
      !token ||
      !timingSafeEqual(
        createHash('sha256').update(token).digest(),
        createHash('sha256').update(secret).digest(),
      )
    ) {
      throw new UnauthorizedException();
    }
    return true;
  }
}

@Controller()
@ApiExcludeController()
export class MetricsController extends PrometheusController {
  @Get()
  @Public()
  @UseGuards(MetricsAuthGuard)
  @SkipEnvelope()
  override index(@Res({ passthrough: true }) response: Response) {
    return super.index(response);
  }
}
