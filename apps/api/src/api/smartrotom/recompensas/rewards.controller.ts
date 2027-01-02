import { provision } from './provision';
import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  HttpCode,
  Inject,
  Logger,
  Param,
  Post,
  ServiceUnavailableException,
  UseGuards,
} from '@nestjs/common';
import { env } from '@/config/env';
import { DRIZZLE } from '@api/_utils/drizzle/drizzle.module';
import { CurrentMcUuid } from '@api/_utils/decorators/current-user.decorator';
import { Public } from '@api/_utils/decorators/public.decorator';
import { RequireSession } from '@api/_utils/decorators/require-session.decorator';
import { GameServerAuthGuard } from '@api/_utils/guards/game-server-auth.guard';
import { SocketsGateway } from '@api/_utils/sockets/sockets.gateway';
import { StarbankFacadeService } from '../starbank/starbank.facade.service';
import { confirmedExtras } from './confirmed';
import {
  availableApps,
  deliver,
  lookup,
  myApps,
  hasPC,
  type DB,
} from './ledger';

@Controller('smartrotom/recompensas')
export class RewardsController {
  constructor(
    @Inject(DRIZZLE) private readonly db: DB,
    private readonly sockets: SocketsGateway,
    private readonly bank: StarbankFacadeService,
  ) {}
  async onApplicationBootstrap() {
    if (env.WINGULL_REWARDS === 'on') await provision(this.db);
  }

  @RequireSession()
  @Get('recibos')
  async receipts(@CurrentMcUuid() user: string) {
    return env.WINGULL_REWARDS === 'on'
      ? confirmedExtras(this.db, env.MC_WORLD, user)
      : [];
  }
  @RequireSession()
  @Get('descargas')
  async downloads(@CurrentMcUuid() user: string) {
    return env.WINGULL_REWARDS === 'on' ? availableApps(this.db, user) : [];
  }
  @RequireSession()
  @Get('apps')
  async mine(@CurrentMcUuid() user: string) {
    return env.WINGULL_REWARDS === 'on' ? myApps(this.db, user) : [];
  }
  @Public()
  @UseGuards(GameServerAuthGuard)
  // ownership-ok: server-to-server. Only the game server's token passes GameServerAuthGuard.
  @Get('pc/:server/:uuid')
  async pc(@Param('server') server: string, @Param('uuid') uuid: string) {
    if (server !== env.MC_WORLD) throw new ForbiddenException();
    return {
      server,
      uuid,
      allowed: env.WINGULL_REWARDS !== 'on' || (await hasPC(this.db, uuid)),
    };
  }
  @Public()
  @UseGuards(GameServerAuthGuard)
  @Get('entregas/:clave')
  async read(@Param('clave') clave: string) {
    if (env.WINGULL_REWARDS !== 'on') throw new ServiceUnavailableException();
    return lookup(this.db, env.MC_WORLD, clave);
  }
  @Public()
  @UseGuards(GameServerAuthGuard)
  @Post('entregas')
  @HttpCode(200)
  async post(@Body() raw: unknown) {
    if (env.WINGULL_REWARDS !== 'on') throw new ServiceUnavailableException();
    const { result, notification, aviso } = await deliver(
      this.db,
      raw,
      env.MC_WORLD,
      this.bank,
    );
    if (notification) {
      try {
        if (aviso)
          this.sockets.emitToUuid(notification.userUuid, aviso.evento, aviso);
        this.sockets.emitToUuid(
          notification.userUuid,
          'notification:new',
          notification,
        );
      } catch {
        Logger.warn('Reward persisted. Live notification unavailable.');
      }
    }
    return result;
  }
}
