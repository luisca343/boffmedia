import { Module, forwardRef } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { DrizzleModule } from '@api/_utils/drizzle/drizzle.module';
import { SocketsModule } from '@api/_utils/sockets/sockets.module';
import { NotificationsModule } from '@api/boffmedia/notifications/notifications.module';
import { NotificationsModule as RotomNotificationsModule } from '../notifications/notifications.module';
import {
  STARBANK_ACCOUNT_REPOSITORY_TOKEN,
  STARBANK_TRANSACTION_REPOSITORY_TOKEN,
} from '@api/_utils/repositories/interfaces/repository.token';
import { WingullModule } from '../wingull/wingull.module';
import { ChatappModule } from '../chatapp/chatapp.module';
import { AuditService } from '@api/_repositories/audit.service';
import { StarbankAccountRepository } from '../starbank/repositories/starbank-account.repository';
import { StarbankTransactionRepository } from '../starbank/repositories/starbank-transaction.repository';

// Shared
import { AuditoriaRepository } from './_shared/auditoria.repository';
import { AuditoriaService } from './_shared/auditoria.service';
import { PeopleRepository } from './_shared/people.repository';
import { CountersRepository } from './_shared/counters.repository';
import { CountersService } from './_shared/counters.service';
import { StarbankHouseAccountService } from '../starbank/services/starbank-house-account.service';
import { TreasuryService } from './_shared/treasury.service';
import { GobRankGuard } from './_shared/gob-rank.guard';
import { GobiernoSocketsService } from './_shared/gobierno-sockets.service';
import { GobiernoNoticesService } from './_shared/gobierno-notices.service';

// Notas
import { NotasRepository } from './notas/notas.repository';
import { NotasService } from './notas/notas.service';
import { NotasController } from './notas/notas.controller';

// Urbanismo
import { UrbanismoRepository } from './urbanismo/urbanismo.repository';
import { UrbanismoService } from './urbanismo/urbanismo.service';
import { SubastaSettlementService } from './urbanismo/services/subasta-settlement.service';
import { UrbanismoController } from './urbanismo/urbanismo.controller';

// Seguridad
import { SeguridadRepository } from './seguridad/seguridad.repository';
import { SeguridadService } from './seguridad/seguridad.service';
import { SeguridadController } from './seguridad/seguridad.controller';

// Hacienda
import { HaciendaRepository } from './hacienda/hacienda.repository';
import { HaciendaService } from './hacienda/hacienda.service';
import { HaciendaController } from './hacienda/hacienda.controller';

// Justicia
import { JusticiaRepository } from './justicia/justicia.repository';
import { JusticiaService } from './justicia/justicia.service';
import { JusticiaController } from './justicia/justicia.controller';

// Poblacion
import { PoblacionRepository } from './poblacion/poblacion.repository';
import { PoblacionService } from './poblacion/poblacion.service';
import { PoblacionController } from './poblacion/poblacion.controller';
import { OficiosRepository } from './poblacion/oficios/oficios.repository';
import { OficiosServerClient } from './poblacion/oficios/oficios-server.client';
import { OficiosService } from './poblacion/oficios/oficios.service';
import { OficiosController } from './poblacion/oficios/oficios.controller';

// General (anuncios / auditoria / counters)
import { GeneralRepository } from './general/general.repository';
import { GeneralService } from './general/general.service';
import { GeneralController } from './general/general.controller';

// Eventos
import { EventosRepository } from './eventos/eventos.repository';
import { EventosService } from './eventos/eventos.service';
import { EventosController } from './eventos/eventos.controller';

// Consultas
import { ConsultasRepository } from './consultas/consultas.repository';
import { ConsultasService } from './consultas/consultas.service';
import { ConsultasController } from './consultas/consultas.controller';

// Normativa
import { NormativaRepository } from './normativa/normativa.repository';
import { NormativaService } from './normativa/normativa.service';
import { NormativaController } from './normativa/normativa.controller';

// Me (caller identity, rank, own paperwork)
import { MeService } from './me/me.service';
import { MeController } from './me/me.controller';

// Administracion
import { AdministracionRepository } from './administracion/administracion.repository';
import { AdministracionService } from './administracion/administracion.service';
import { AdministracionController } from './administracion/administracion.controller';

// Administracion · Red viaria
import { ViariaRepository } from './administracion/viaria/viaria.repository';
import { ViariaService } from './administracion/viaria/viaria.service';
import { ViariaController } from './administracion/viaria/viaria.controller';
import { IncidenciasRepository } from './administracion/viaria/incidencias.repository';
import { IncidenciasService } from './administracion/viaria/incidencias.service';
import { IncidenciasController } from './administracion/viaria/incidencias.controller';

@Module({
  imports: [
    // OficiosServerClient reads the address of the game server.
    ConfigModule,
    DrizzleModule,
    WingullModule,
    // Megafonia also lands in the read-only ChatApp channel.
    forwardRef(() => ChatappModule),
    SocketsModule,
    NotificationsModule,
    RotomNotificationsModule,
  ],
  controllers: [
    UrbanismoController,
    SeguridadController,
    HaciendaController,
    JusticiaController,
    PoblacionController,
    OficiosController,
    GeneralController,
    EventosController,
    AdministracionController,
    ViariaController,
    IncidenciasController,
    MeController,
    NotasController,
    ConsultasController,
    NormativaController,
  ],
  providers: [
    // Unified audit service across all domains
    AuditService,

    // Reused directly from StarBank (fresh instances, same DB) so TreasuryService can settle
    // real transactions without StarbankModule needing to export its internal tokens.
    {
      provide: STARBANK_ACCOUNT_REPOSITORY_TOKEN,
      useClass: StarbankAccountRepository,
    },
    {
      provide: STARBANK_TRANSACTION_REPOSITORY_TOKEN,
      useClass: StarbankTransactionRepository,
    },

    AuditoriaRepository,
    AuditoriaService,
    PeopleRepository,
    CountersRepository,
    CountersService,
    StarbankHouseAccountService,
    TreasuryService,
    GobiernoSocketsService,
    GobRankGuard,
    GobiernoNoticesService,

    NotasRepository,
    NotasService,

    UrbanismoRepository,
    UrbanismoService,
    SubastaSettlementService,

    SeguridadRepository,
    SeguridadService,

    HaciendaRepository,
    HaciendaService,

    JusticiaRepository,
    JusticiaService,

    PoblacionRepository,
    PoblacionService,
    OficiosRepository,
    OficiosServerClient,
    OficiosService,

    GeneralRepository,
    GeneralService,

    EventosRepository,
    EventosService,

    ConsultasRepository,
    ConsultasService,

    NormativaRepository,
    NormativaService,

    AdministracionRepository,
    AdministracionService,

    ViariaRepository,
    ViariaService,
    IncidenciasRepository,
    IncidenciasService,

    MeService,
  ],
  // EventosService is read by Furret Today's server feed.
  exports: [EventosService],
})
export class GobiernoModule {}
