import * as dotenv from 'dotenv';

import { sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/mysql2';
import * as mysql from 'mysql2/promise';

import { boffMediaRoles } from '../_db/schema/BoffMedia';
import {
  gobiernoNormativa,
  gobiernoTasas,
} from '../_db/schema/SmartRotomGobierno';
import { seedHouseAccounts } from './house-accounts';
import pino from 'pino';

const logger = pino({ name: 'gobierno-seed' });

// Idempotent rate card. `code` carries the uniqueness — re-running this
// script updates the existing rows in place rather than duplicating them. Percentage-based
// rates (captura) have no fixed `amount`; what's actually collected always derives from the
// StarBank ledger, never from this column.
export const GOB_ROLES = [
  'WINGULL2_GOBIERNO',
  'WINGULL2_AGENTE',
  'WINGULL2_INSPECTOR',
  'WINGULL2_ALCALDE',
] as const;

export const TASAS = [
  {
    code: 'TAS-PARCELA',
    concept: 'Impuesto de parcela',
    kind: 'parcela',
    rate: '500₽/parcela',
    amount: 500,
  },
  {
    code: 'TAS-LICENCIA',
    concept: 'Licencia comercial',
    kind: 'comercio',
    rate: '2000₽/trimestre',
    amount: 2000,
  },
  {
    code: 'TAS-PEAJE',
    concept: 'Peaje de ruta',
    kind: 'transporte',
    rate: '50₽/tránsito',
    amount: 50,
  },
  {
    code: 'TAS-CAPTURA',
    concept: 'Tasa de captura',
    kind: 'subasta',
    rate: '5% del botín',
    amount: 0,
  },
  {
    code: 'TAS-REGISTRO',
    concept: 'Registro de propiedad',
    kind: 'parcela',
    rate: '1000₽/traspaso',
    amount: 1000,
  },
];

// The Normativa as drawn in the design (4 titles, 13 articles). Seeded insert-if-missing on
// `number`: once the Alcalde edits an article in Publicar the seed must never put the original
// text back, so an existing row is left exactly as it is.
export const NORMATIVA: ReadonlyArray<{
  titleNumber: number;
  titleName: string;
  number: string;
  name: string;
  text: string;
  sanction: string | null;
}> = [
  {
    titleNumber: 1,
    titleName: 'Convivencia',
    number: '1.1',
    name: 'Respeto entre entrenadores',
    text: 'Se sancionan el acoso, los insultos y la suplantación de otro jugador.',
    sanction: '500 – 3.000 ₽',
  },
  {
    titleNumber: 1,
    titleName: 'Convivencia',
    number: '1.2',
    name: 'Cofres y pertenencias',
    text: 'Lo que hay en un cofre ajeno es de su dueño, esté protegido o no.',
    sanction: '800 – 5.000 ₽ y devolución',
  },
  {
    titleNumber: 1,
    titleName: 'Convivencia',
    number: '1.3',
    name: 'Daños en parcela ajena',
    text: 'Romper, quemar, inundar o pisar cultivos en una parcela que no es tuya.',
    sanction: '600 – 4.000 ₽ y reparación',
  },
  {
    titleNumber: 2,
    titleName: 'Parcelas y construcción',
    number: '2.1',
    name: 'Límites de la parcela',
    text: 'Nada puede sobresalir del límite marcado en el catastro, tampoco bajo tierra ni sobre el agua.',
    sanction: '1.000 – 2.500 ₽',
  },
  {
    titleNumber: 2,
    titleName: 'Parcelas y construcción',
    number: '2.2',
    name: 'Altura y uso de la zona',
    text: 'Cada zona fija una altura máxima y un uso. Consulta la ficha de tu zona en el Mapa.',
    sanction: '500 – 2.000 ₽',
  },
  {
    titleNumber: 2,
    titleName: 'Parcelas y construcción',
    number: '2.4',
    name: 'Horario de obra',
    text: 'En zona residencial, las obras con explosivos o maquinaria terminan a las 22:00.',
    sanction: '300 – 900 ₽',
  },
  {
    titleNumber: 2,
    titleName: 'Parcelas y construcción',
    number: '2.6',
    name: 'Embargo de parcela',
    text: 'Tres sanciones firmes por la misma parcela en treinta días permiten al Gobierno embargarla y sacarla a subasta.',
    sanction: 'Pérdida de la parcela',
  },
  {
    titleNumber: 3,
    titleName: 'Comercio y vía pública',
    number: '3.1',
    name: 'Puestos del mercado',
    text: 'Solo se vende en parcelas comerciales o en los puestos que el Gobierno reparte en las ferias.',
    sanction: '800 ₽',
  },
  {
    titleNumber: 3,
    titleName: 'Comercio y vía pública',
    number: '3.2',
    name: 'Carteles',
    text: 'Los carteles en rutas y plazas los coloca el Gobierno. Pide el tuyo en el Despacho.',
    sanction: '300 ₽',
  },
  {
    titleNumber: 3,
    titleName: 'Comercio y vía pública',
    number: '3.4',
    name: 'Pokémon en zona comercial',
    text: 'Sin combates entre los puestos; los Pokémon de más de dos metros van en su Poké Ball.',
    sanction: '400 – 1.200 ₽',
  },
  {
    titleNumber: 4,
    titleName: 'Sanciones y recursos',
    number: '4.1',
    name: 'Plazo de pago',
    text: 'Una multa se paga en siete días desde Mis trámites. Vencido el plazo, pasa a «Observado».',
    sanction: null,
  },
  {
    titleNumber: 4,
    titleName: 'Sanciones y recursos',
    number: '4.2',
    name: 'Apelación',
    text: 'Puedes apelar una multa mientras esté pendiente o hasta siete días después de pagarla. Si se anula, se devuelve el importe.',
    sanction: null,
  },
  {
    titleNumber: 4,
    titleName: 'Sanciones y recursos',
    number: '4.3',
    name: 'Busca y captura',
    text: 'Solo un oficial puede detener. Quien dé el aviso que lleve a la captura cobra la recompensa.',
    sanction: null,
  },
];

export async function main() {
  // This module's constants are also imported by the credential-free SQL drift check.
  dotenv.config({ quiet: true });
  const { env } = await import('@/config/env');
  const DATABASE_URL = env.DATABASE_URL;
  if (!DATABASE_URL) throw new Error('DATABASE_URL env var is required');

  const connection = await mysql.createConnection(DATABASE_URL);
  const db = drizzle(connection);

  // ── Roles ──────────────────────────────────────────────────────────────────
  logger.info('Seeding gobierno roles…');
  for (const name of GOB_ROLES) {
    await db
      .insert(boffMediaRoles)
      .values({ name })
      .onDuplicateKeyUpdate({ set: { name: sql`name` } });
  }

  // ── Treasury account ─────────────────────────────────────────────────────────
  // The treasury is one of the house accounts, so it is seeded with the rest of them from a
  // single registry (starbank/house-accounts.ts) rather than by whichever app happens to need
  // it first. Running the whole set here is harmless — it is idempotent.
  await seedHouseAccounts(db);

  // ── Tasas rate card ───────────────────────────────────────────────────────────
  logger.info('Seeding rotom_gobierno_tasas…');
  for (const tasa of TASAS) {
    await db
      .insert(gobiernoTasas)
      .values({ ...tasa, active: true })
      .onDuplicateKeyUpdate({
        set: {
          concept: tasa.concept,
          kind: tasa.kind,
          rate: tasa.rate,
          amount: tasa.amount,
        },
      });
  }

  // ── Normativa ─────────────────────────────────────────────────────────────────
  // Insert-if-missing on the unique `number`: never overwrites an article the Alcalde edited.
  logger.info('Seeding rotom_gobierno_normativa…');
  for (const art of NORMATIVA) {
    await db
      .insert(gobiernoNormativa)
      .values(art)
      .onDuplicateKeyUpdate({ set: { number: sql`number` } });
  }

  // ── Zonas ──────────────────────────────────────────────────────────────────────
  // Deliberately left empty: seeding real zonas needs a town → zone-kind mapping that isn't
  // derivable from wingull/towns (which only lists town ids, not their commercial/civic
  // districts). An empty table is fine — the UI handles it — rather than inventing fake zones.

  await connection.end();
  logger.info('✓ Gobierno seed complete');
}

// Direct invocation only; `seed:system` imports `main` and awaits it.
if (require.main === module) {
  main().catch((err) => {
    logger.error(err);
    process.exit(1);
  });
}
