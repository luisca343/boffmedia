import { RequestMethod } from '@nestjs/common';
import { METHOD_METADATA } from '@nestjs/common/constants';
import { IS_PUBLIC_KEY } from '@api/_utils/decorators/public.decorator';
import { ROLES_METADATA_KEY } from '@api/_utils/decorators/roles.decorator';
import { USER_ROLES } from '@api/_utils/auth/roles.constants';
import { AdministracionController } from '../administracion/administracion.controller';
import { ConsultasController } from '../consultas/consultas.controller';
import { EventosController } from '../eventos/eventos.controller';
import { GeneralController } from '../general/general.controller';
import { HaciendaController } from '../hacienda/hacienda.controller';
import { JusticiaController } from '../justicia/justicia.controller';
import { MeController } from '../me/me.controller';
import { NormativaController } from '../normativa/normativa.controller';
import { NotasController } from '../notas/notas.controller';
import { OficiosController } from '../poblacion/oficios/oficios.controller';
import { PoblacionController } from '../poblacion/poblacion.controller';
import { SeguridadController } from '../seguridad/seguridad.controller';
import { UrbanismoController } from '../urbanismo/urbanismo.controller';
import { GOB_RANK_KEY } from './gob-rank.decorator';
import { GOB_NEEDS, GobNeedKey } from './ranks';

type Ctor = { prototype: object; name: string };

const CONTROLLERS: Ctor[] = [
  AdministracionController,
  ConsultasController,
  EventosController,
  GeneralController,
  HaciendaController,
  JusticiaController,
  MeController,
  NormativaController,
  NotasController,
  OficiosController,
  PoblacionController,
  SeguridadController,
  UrbanismoController,
];

// Expected @GobRank key per handler. Reads of staff data use `ver`.
const EXPECTED: Record<string, Record<string, GobNeedKey>> = {
  SeguridadController: {
    listDenuncias: 'ver',
    getDenuncia: 'ver',
    updateDenuncia: 'revisar',
    resolveDenuncia: 'resolver',
    deleteDenuncia: 'cerrarCaso',
    createBuscado: 'buscar',
    updateBuscado: 'buscar',
    deleteBuscado: 'cerrarCaso',
    captureBuscado: 'capturar',
    listAvisos: 'ver',
    resolveAviso: 'revisar',
    listPatrullas: 'ver',
    getPatrulla: 'ver',
    createPatrulla: 'bitacora',
    updatePatrulla: 'bitacora',
    deletePatrulla: 'bitacora',
    listBitacora: 'ver',
    appendBitacora: 'bitacora',
    setServicio: 'bitacora',
  },
  HaciendaController: {
    createMulta: 'multar',
    updateMulta: 'multar',
    deleteMulta: 'anularMulta',
    cancelMulta: 'anularMulta',
    remindMulta: 'recordar',
    createPago: 'tesoreria',
  },
  JusticiaController: {
    listExpedientes: 'ver',
    getExpediente: 'ver',
    createExpediente: 'expediente',
    updateExpediente: 'expediente',
    deleteExpediente: 'cerrarCaso',
    listTimeline: 'ver',
    appendTimeline: 'nota',
    listApelaciones: 'ver',
    getApelacion: 'ver',
    updateApelacion: 'apelacion',
    deleteApelacion: 'apelacion',
    resolveApelacion: 'apelacion',
  },
  UrbanismoController: {
    createZona: 'zona',
    updateZona: 'zona',
    deleteZona: 'zona',
    createParcela: 'parcela',
    updateParcela: 'parcela',
    changeTitular: 'parcela',
    appendHistorial: 'parcela',
    createSubasta: 'subasta',
    updateSubasta: 'subasta',
    deleteSubasta: 'subasta',
    closeSubasta: 'subasta',
  },
  GeneralController: {
    createAnuncio: 'publicar',
    updateAnuncio: 'publicar',
    deleteAnuncio: 'publicar',
    listAuditoria: 'ver',
  },
  EventosController: {
    createEvento: 'evento',
    updateEvento: 'evento',
    deleteEvento: 'evento',
    createObra: 'evento',
    updateObra: 'evento',
    deleteObra: 'evento',
    createEspecie: 'evento',
    updateEspecie: 'evento',
    deleteEspecie: 'evento',
  },
  ConsultasController: {
    create: 'consulta',
    close: 'consulta',
  },
  NormativaController: {
    create: 'normativa',
    update: 'normativa',
  },
  OficiosController: {
    list: 'ver',
    grant: 'nombrar',
    revoke: 'nombrar',
    retry: 'nombrar',
  },
  PoblacionController: {
    grantRole: 'nombrar',
    revokeRole: 'nombrar',
  },
};

// Writes that are not staff actions: a citizen (or the game server) acting as themselves.
// Their identity comes from the session, checked in the service.
const CITIZEN_WRITES = new Set([
  'SeguridadController.createDenuncia',
  'SeguridadController.withdrawDenuncia',
  // A citizen's sighting: any signed-in identity; the service refuses own/closed orders.
  'SeguridadController.createAviso',
  // Notes: a citizen on their own report, or an officer; the service decides per case and rank.
  'NotasController.create',
  'JusticiaController.createApelacion',
  'HaciendaController.payMulta',
  'UrbanismoController.placeBid',
  // The game server's closer (server token) or an Inspector+: the service checks which, there is no
  // rank decorator because the server carries no rank.
  'UrbanismoController.settleSubasta',
  // The game server's comparison: server token only.
  'OficiosController.sync',
  'EventosController.voteObra',
  // A citizen's vote: any signed-in identity; the voter is the session, never a body value.
  'ConsultasController.vote',
  'EventosController.registerCaptura',
]);

// The hacienda tasas write routes intentionally keep @Roles(WINGULL2_GOBIERNO): tax data is hidden-only
// (owner D13, tasas untouched), so they are outside the rank table.
const TASAS_ROLES = new Set([
  'HaciendaController.createTasa',
  'HaciendaController.updateTasa',
  'HaciendaController.deleteTasa',
]);

function handlers(c: Ctor): { name: string; fn: object; method: number }[] {
  return Object.getOwnPropertyNames(c.prototype)
    .filter((n) => n !== 'constructor')
    .map((name) => {
      const fn = (c.prototype as Record<string, object>)[name];
      return {
        name,
        fn,
        method: Reflect.getMetadata(METHOD_METADATA, fn) as number,
      };
    })
    .filter((h) => h.method !== undefined);
}

const rolesOf = (target: object): string[] =>
  (Reflect.getMetadata(ROLES_METADATA_KEY, target) as string[] | undefined) ??
  [];

describe('Gobierno route ranks', () => {
  it.each(
    Object.entries(EXPECTED).flatMap(([ctrl, map]) =>
      Object.entries(map).map(([name, key]) => [ctrl, name, key] as const),
    ),
  )('%s.%s carries @GobRank(%s)', (ctrl, name, key) => {
    const c = CONTROLLERS.find((x) => x.name === ctrl)!;
    const fn = (c.prototype as Record<string, object>)[name];
    expect(fn).toBeDefined();
    expect(Reflect.getMetadata(GOB_RANK_KEY, fn)).toBe(key);
    expect(Object.keys(GOB_NEEDS)).toContain(key);
  });

  it('every write handler is ranked, a citizen write, a tasas route or admin-only', () => {
    const stray: string[] = [];
    for (const c of CONTROLLERS) {
      for (const h of handlers(c)) {
        if (h.method === RequestMethod.GET) continue;
        const id = `${c.name}.${h.name}`;
        if (CITIZEN_WRITES.has(id) || TASAS_ROLES.has(id)) continue;
        if (Reflect.getMetadata(GOB_RANK_KEY, h.fn)) continue;
        const roles = rolesOf(h.fn);
        // Administración: admin roles only.
        if (
          c === AdministracionController &&
          roles.length > 0 &&
          !roles.includes(USER_ROLES.WINGULL2_GOBIERNO)
        ) {
          continue;
        }
        stray.push(id);
      }
    }
    expect(stray).toEqual([]);
  });

  it('no @Roles(WINGULL2_GOBIERNO) is left except the three hacienda tasas writes', () => {
    const left: string[] = [];
    for (const c of CONTROLLERS) {
      if (rolesOf(c.prototype).includes(USER_ROLES.WINGULL2_GOBIERNO)) {
        left.push(`${c.name} (class)`);
      }
      for (const h of handlers(c)) {
        if (rolesOf(h.fn).includes(USER_ROLES.WINGULL2_GOBIERNO)) {
          left.push(`${c.name}.${h.name}`);
        }
      }
    }
    expect(new Set(left)).toEqual(TASAS_ROLES);
  });

  it('no controller is @Public at class level', () => {
    for (const c of CONTROLLERS) {
      expect(Reflect.getMetadata(IS_PUBLIC_KEY, c)).toBeUndefined();
    }
  });

  it('the me routes are JWT-only (no @Public)', () => {
    for (const h of handlers(MeController)) {
      expect(Reflect.getMetadata(IS_PUBLIC_KEY, h.fn)).toBeUndefined();
    }
  });
});
