import 'dotenv/config';

import { mkdir, unlink, writeFile } from 'fs/promises';
import { and, eq, inArray, sql } from 'drizzle-orm';
import { drizzle, MySql2Database } from 'drizzle-orm/mysql2';
import * as mysql from 'mysql2/promise';
import sharp from 'sharp';
import { env } from '@/config/env';
import { uploadsPath } from '@/config/paths';
import { rotomUsers } from '../_db/schema/SmartRotom';
import {
  FurretQuizStored,
  rotomNews,
  rotomNewsComments,
  rotomNewsIssues,
  rotomNewsIssueVotes,
  rotomNewsSubmissions,
  SubmissionKind,
  SubmissionStatus,
} from '../_db/schema/SmartRotomDocuments';

/**
 * Furret Today QA data: fills every signed-in screen so the owner can check
 * the whole app. Run `pnpm --filter api seed:furret-preview` first (the
 * articles), then `seed:furret-qa`; `seed:furret-qa:clean` removes exactly
 * what this file adds. Dev database only (bofftest), same guard as the preview.
 *
 * Ownership without a marker column: every seeded row is either keyed to a
 * fake player (votes, submissions, comments, users) or is a field whose
 * current value equals the literal this file writes (issue poll/brief/poster/
 * quiz, article aside/event). A field holding anything else is real content:
 * the seed skips it and says so, and the cleanup leaves it alone.
 */

const PREVIEW_ROLE = 'Edición de muestra';
const COVER_ISSUE = 5;
const BACK_ISSUE = 4;
const DAY = 24 * 60 * 60 * 1000;

// Fake players: obviously test values, never a real Minecraft UUID.
const PLAYERS = [1, 2, 3, 4, 5, 6].map((n) => ({
  uuid: `00000000-0000-0000-0000-00000000f00${n}`,
  username: `QA_Furret${n}`,
}));
const [P1, P2, P3, P4, P5] = PLAYERS.map((p) => p.uuid);
const PLAYER_UUIDS = PLAYERS.map((p) => p.uuid);

const URL_DIR = '/uploads/furret';
const imageUrl = (name: string) => `${URL_DIR}/${name}`;

// --- Content -----------------------------------------------------------

const COVER_POLL = {
  question: '¿Qué quieres leer más en Furret Today?',
  options: [
    'Más guías de captura',
    'Crónicas de torneos',
    'Gente del servidor',
    'Más viñetas de Furret',
  ],
  // Votes by player index, spread over the four options.
  votes: [0, 0, 1, 1, 2, 3],
};
const BACK_POLL = {
  question: '¿Las farolas del muelle mejoran las curvas de noche?',
  options: ['Sí, se ve mejor', 'No, deslumbran', 'Da igual, frenaré igual'],
  votes: [0, 0, 0, 1, 1, 2],
};
const COVER_BRIEF = { title: 'Muelle cerrado el sábado', when: 'Sábado' };
const COVER_POSTER = {
  file: 'qa-poster.png',
  caption: `${PREVIEW_ROLE} · El cartel del mes, con Furret estirado de lado a lado`,
};
const COVER_QUIZ: FurretQuizStored & { title: string } = {
  title: '¿Qué Furret eres?',
  questions: [
    {
      text: 'Es domingo por la tarde. ¿Dónde te encuentra Furret?',
      options: [
        'Enroscado en la madriguera',
        'Repartiendo notas por todo el pueblo',
        'Buscando el mejor ángulo para una foto',
      ],
    },
    {
      text: 'Alguien te pide ayuda con un cofre desordenado.',
      options: [
        'Le digo que primero merendamos',
        'Lo reparto en cuatro viajes rápidos',
        'Lo ordeno y le hago una foto del antes y el después',
      ],
    },
    {
      text: '¿Cómo sales en las fotos de grupo?',
      options: [
        'Dormido, pero con buena cara',
        'Borroso: ya iba hacia otro sitio',
        'Con la cola fuera de plano, como siempre',
      ],
    },
  ],
  results: [
    {
      letter: 'a',
      title: 'El Furret de la madriguera',
      text: 'Tranquilo, previsible y siempre con sitio para uno más. Contigo la tarde dura el doble.',
    },
    {
      letter: 'b',
      title: 'El Furret mensajero',
      text: 'No paras quieto y cada nota llega a su dueño. Test de muestra: tus resultados no cuentan para nada.',
    },
    {
      letter: 'c',
      title: 'El Furret fotógrafo',
      text: 'Tienes ojo para el encuadre, aunque la cola nunca cabe entera. Edición de muestra.',
    },
  ],
};

const LEAD_EXTRAS = {
  aside:
    'Edición de muestra: si vas al Gran Premio, llega pronto y elige una grada junto a la horquilla del faro.',
  eventFacts: 'Muelle de Wingull · 19:00',
};
const PAST_EVENT_FACTS = 'Sala de exhibición · 18:00';

const COMMENTS = [
  {
    uuid: P1,
    body: 'Edición de muestra: la horquilla del faro es mi curva favorita. Frenar pronto funciona de verdad.',
    hidden: false,
    ago: 3 * 60 * 60 * 1000,
  },
  {
    uuid: P2,
    body: 'Comentario de muestra oculto por la redacción, para comprobar cómo se ve atenuado.',
    hidden: true,
    ago: 2 * 60 * 60 * 1000,
  },
  {
    uuid: P3,
    body: 'Edición de muestra: yo me quedo con la remontada de la última vuelta. ¡Qué paciencia!',
    hidden: false,
    ago: 60 * 60 * 1000,
  },
];

interface SeedSubmission {
  kind: SubmissionKind;
  uuid: string;
  status: SubmissionStatus;
  text: string;
  file?: string;
  reply?: string;
}
const COVER_SUBMISSIONS: SeedSubmission[] = [
  {
    kind: 'foto',
    uuid: P1,
    status: 'winner',
    file: 'qa-photo-1.jpg',
    text: 'Atardecer en el muelle con Furret estirado en la barandilla. Foto de muestra.',
  },
  {
    kind: 'foto',
    uuid: P2,
    status: 'finalist',
    file: 'qa-photo-2.jpg',
    text: 'La escalinata a primera hora, antes de que llegue la gente. Foto de muestra.',
  },
  {
    kind: 'foto',
    uuid: P3,
    status: 'pending',
    file: 'qa-photo-3.jpg',
    text: 'Una ruta de captura al caer la noche. Foto de muestra.',
  },
  {
    kind: 'foto',
    uuid: P4,
    status: 'pending',
    file: 'qa-photo-4.jpg',
    text: 'El cofre de bayas, por fin ordenado. Foto de muestra.',
  },
  {
    kind: 'foto',
    uuid: P5,
    status: 'dropped',
    file: 'qa-photo-5.jpg',
    text: 'Foto de muestra descartada por la redacción.',
  },
  {
    kind: 'carta',
    uuid: P1,
    status: 'published',
    text: 'Edición de muestra: querida redacción, ¿por qué los karts siempre frenan en la misma curva? Un saludo de un lector curioso.',
    reply:
      'Porque es la curva que lo decide todo. Prueba a frenar un poco antes y cuéntanos qué tal. Edición de muestra.',
  },
  {
    kind: 'carta',
    uuid: P2,
    status: 'published',
    text: 'Carta de muestra: me gustaría ver una guía para ordenar el cofre de bayas. Gracias por el trabajo.',
    reply:
      'Apuntado para un próximo número: tres etiquetas y una hora de domingo. Edición de muestra.',
  },
  {
    kind: 'carta',
    uuid: P3,
    status: 'pending',
    text: 'Carta de muestra pendiente: ¿habrá más viñetas de Furret? Son lo primero que busco al abrir el número.',
  },
  {
    kind: 'carta',
    uuid: P4,
    status: 'pending',
    text: 'Carta de muestra pendiente: gracias por contar la historia del buzón de objetos perdidos. Me hizo sonreír.',
  },
];

// --- Images ------------------------------------------------------------

interface Palette {
  skyTop: string;
  skyBottom: string;
  sun: string;
  hill: string;
  body: string;
}

// A tiny landscape with a long, low Furret-ish body. No text, so no font is
// needed on the machine that renders it.
function sceneSvg(w: number, h: number, c: Palette): string {
  const horizon = Math.round(h * 0.62);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="${c.skyTop}"/><stop offset="1" stop-color="${c.skyBottom}"/>
  </linearGradient></defs>
  <rect width="${w}" height="${h}" fill="url(#g)"/>
  <circle cx="${Math.round(w * 0.78)}" cy="${Math.round(h * 0.22)}" r="${Math.round(h * 0.09)}" fill="${c.sun}"/>
  <ellipse cx="${Math.round(w * 0.3)}" cy="${horizon + 40}" rx="${Math.round(w * 0.55)}" ry="${Math.round(h * 0.25)}" fill="${c.hill}"/>
  <rect y="${horizon}" width="${w}" height="${h - horizon}" fill="${c.hill}" opacity="0.85"/>
  <ellipse cx="${Math.round(w * 0.5)}" cy="${horizon + Math.round(h * 0.1)}" rx="${Math.round(w * 0.3)}" ry="${Math.round(h * 0.07)}" fill="${c.body}"/>
  <circle cx="${Math.round(w * 0.78)}" cy="${horizon + Math.round(h * 0.06)}" r="${Math.round(h * 0.06)}" fill="${c.body}"/>
  <circle cx="${Math.round(w * 0.8)}" cy="${horizon + Math.round(h * 0.05)}" r="${Math.round(h * 0.01)}" fill="#222"/>
</svg>`;
}

const IMAGES: {
  name: string;
  w: number;
  h: number;
  palette: Palette;
  format: 'jpeg' | 'png';
}[] = [
  ['qa-photo-1.jpg', '#f6a15b', '#fbe3b0', '#fff4c9', '#5e8c61', '#c68b4e'],
  ['qa-photo-2.jpg', '#8fb7e8', '#e3f0ff', '#ffffff', '#7aa874', '#d9b384'],
  ['qa-photo-3.jpg', '#1b2347', '#48508a', '#e9ecff', '#26404a', '#b98c5a'],
  ['qa-photo-4.jpg', '#b9e0c4', '#f3ffe9', '#fff2a8', '#8fb36a', '#cf9a5d'],
  ['qa-photo-5.jpg', '#d0d0d0', '#f2f2f2', '#ffffff', '#9a9a9a', '#b0a090'],
].map(([name, skyTop, skyBottom, sun, hill, body]) => ({
  name,
  w: 800,
  h: 600,
  format: 'jpeg' as const,
  palette: { skyTop, skyBottom, sun, hill, body },
}));
IMAGES.push({
  name: COVER_POSTER.file,
  w: 640,
  h: 800,
  format: 'png',
  palette: {
    skyTop: '#ff9d6c',
    skyBottom: '#ffe8a8',
    sun: '#fff7d6',
    hill: '#6b9a5b',
    body: '#d79a55',
  },
});
const IMAGE_NAMES = IMAGES.map((i) => i.name);

async function writeImages(): Promise<void> {
  await mkdir(uploadsPath('furret'), { recursive: true });
  for (const img of IMAGES) {
    const svg = Buffer.from(sceneSvg(img.w, img.h, img.palette));
    const pipeline = sharp(svg);
    const buffer =
      img.format === 'png'
        ? await pipeline.png().toBuffer()
        : await pipeline.jpeg({ quality: 80 }).toBuffer();
    // Prove it decodes before it is written.
    const meta = await sharp(buffer).metadata();
    if (meta.width !== img.w || meta.height !== img.h) {
      throw new Error(`Generated image ${img.name} does not decode.`);
    }
    await writeFile(uploadsPath('furret', img.name), buffer);
  }
}

async function removeImages(): Promise<number> {
  let removed = 0;
  for (const name of IMAGE_NAMES) {
    try {
      await unlink(uploadsPath('furret', name));
      removed += 1;
    } catch {
      // already gone
    }
  }
  return removed;
}

// --- Database ----------------------------------------------------------

type Tx = Parameters<Parameters<MySql2Database['transaction']>[0]>[0];

const log: string[] = [];
const note = (line: string) => log.push(line);

const previewArticles = (issue: number) =>
  and(eq(rotomNews.authorRole, PREVIEW_ROLE), eq(rotomNews.issue, issue));

async function ensureIssueRow(tx: Tx, issue: number) {
  await tx
    .insert(rotomNewsIssues)
    .values({ issue })
    .onDuplicateKeyUpdate({ set: { issue } });
  const [row] = await tx
    .select()
    .from(rotomNewsIssues)
    .where(eq(rotomNewsIssues.issue, issue));
  return row;
}

async function seedPoll(
  tx: Tx,
  issue: number,
  poll: { question: string; options: string[]; votes: number[] },
  open: boolean,
  closesAt: Date,
) {
  const row = await ensureIssueRow(tx, issue);
  const ours = row.pollQuestion === poll.question;
  const empty = !row.pollQuestion && !(row.pollOptions ?? []).length;
  if (!ours && !empty) {
    note(`issue ${issue}: poll skipped, the issue already has its own poll`);
    return;
  }
  await tx
    .update(rotomNewsIssues)
    .set({
      pollQuestion: poll.question,
      pollOptions: poll.options,
      pollClosesAt: closesAt,
      pollOpen: open,
    })
    .where(eq(rotomNewsIssues.issue, issue));
  await tx
    .delete(rotomNewsIssueVotes)
    .where(
      and(
        eq(rotomNewsIssueVotes.issue, issue),
        inArray(rotomNewsIssueVotes.userUuid, PLAYER_UUIDS),
      ),
    );
  await tx.insert(rotomNewsIssueVotes).values(
    poll.votes.map((option, i) => ({
      issue,
      userUuid: PLAYER_UUIDS[i],
      option,
    })),
  );
}

async function seedCoverFields(tx: Tx) {
  const row = await ensureIssueRow(tx, COVER_ISSUE);

  // Each group is written only over nothing or over its own earlier seed.
  if (!row.briefTitle || row.briefTitle === COVER_BRIEF.title) {
    await tx
      .update(rotomNewsIssues)
      .set({ briefTitle: COVER_BRIEF.title, briefWhen: COVER_BRIEF.when })
      .where(eq(rotomNewsIssues.issue, COVER_ISSUE));
  } else {
    note(`issue ${COVER_ISSUE}: breve skipped, the issue already has one`);
  }

  if (
    !row.posterImageUrl ||
    row.posterImageUrl === imageUrl(COVER_POSTER.file)
  ) {
    await tx
      .update(rotomNewsIssues)
      .set({
        posterImageUrl: imageUrl(COVER_POSTER.file),
        posterCaption: COVER_POSTER.caption,
      })
      .where(eq(rotomNewsIssues.issue, COVER_ISSUE));
  } else {
    note(`issue ${COVER_ISSUE}: poster skipped, the issue already has one`);
  }

  if (!row.quizTitle || row.quizTitle === COVER_QUIZ.title) {
    await tx
      .update(rotomNewsIssues)
      .set({
        quizTitle: COVER_QUIZ.title,
        quiz: { questions: COVER_QUIZ.questions, results: COVER_QUIZ.results },
      })
      .where(eq(rotomNewsIssues.issue, COVER_ISSUE));
  } else {
    note(`issue ${COVER_ISSUE}: quiz skipped, the issue already has one`);
  }
}

async function seedSubmissions(tx: Tx) {
  const foreign = await tx
    .select({ id: rotomNewsSubmissions.id })
    .from(rotomNewsSubmissions)
    .where(eq(rotomNewsSubmissions.issue, COVER_ISSUE));
  const mine = await tx
    .select({ id: rotomNewsSubmissions.id })
    .from(rotomNewsSubmissions)
    .where(
      and(
        eq(rotomNewsSubmissions.issue, COVER_ISSUE),
        inArray(rotomNewsSubmissions.userUuid, PLAYER_UUIDS),
      ),
    );
  if (foreign.length > mine.length) {
    // Real submissions would collide with the one winner / two finalists rules.
    note(
      `issue ${COVER_ISSUE}: photos and letters skipped, real submissions exist`,
    );
    return;
  }
  await tx
    .delete(rotomNewsSubmissions)
    .where(
      and(
        eq(rotomNewsSubmissions.issue, COVER_ISSUE),
        inArray(rotomNewsSubmissions.userUuid, PLAYER_UUIDS),
      ),
    );
  await tx.insert(rotomNewsSubmissions).values(
    COVER_SUBMISSIONS.map((s) => ({
      issue: COVER_ISSUE,
      kind: s.kind,
      userUuid: s.uuid,
      status: s.status,
      text: s.text,
      imageUrl: s.file ? imageUrl(s.file) : null,
      reply: s.reply ?? null,
    })),
  );
}

async function seedArticleExtras(tx: Tx) {
  const [lead] = await tx
    .select({ id: rotomNews.id })
    .from(rotomNews)
    .where(and(previewArticles(COVER_ISSUE), eq(rotomNews.featured, true)));
  if (!lead) {
    throw new Error(
      'The preview lead of issue 5 is missing. Run `pnpm --filter api seed:furret-preview` first.',
    );
  }
  await tx
    .update(rotomNews)
    .set({
      aside: LEAD_EXTRAS.aside,
      eventAt: new Date(Date.now() + 5 * DAY),
      eventFacts: LEAD_EXTRAS.eventFacts,
    })
    .where(eq(rotomNews.id, lead.id));

  const [past] = await tx
    .select({ id: rotomNews.id })
    .from(rotomNews)
    .where(
      and(previewArticles(COVER_ISSUE), eq(rotomNews.category, 'torneos')),
    );
  if (past) {
    await tx
      .update(rotomNews)
      .set({
        eventAt: new Date(Date.now() - 2 * DAY),
        eventFacts: PAST_EVENT_FACTS,
      })
      .where(eq(rotomNews.id, past.id));
  } else {
    note('no preview torneos article in issue 5: past event skipped');
  }

  // Comments on the lead: replace the fake players' own, nothing else.
  await tx
    .delete(rotomNewsComments)
    .where(
      and(
        eq(rotomNewsComments.newsId, lead.id),
        inArray(rotomNewsComments.uuid, PLAYER_UUIDS),
      ),
    );
  const now = Date.now();
  await tx.insert(rotomNewsComments).values(
    COMMENTS.map((c) => ({
      newsId: lead.id,
      uuid: c.uuid,
      body: c.body,
      createdAt: new Date(now - c.ago),
      hiddenAt: c.hidden ? new Date(now - c.ago + 10 * 60 * 1000) : null,
    })),
  );
  return lead.id;
}

async function seed(db: MySql2Database) {
  await writeImages();
  const leadId = await db.transaction(async (tx) => {
    for (const p of PLAYERS) {
      await tx
        .insert(rotomUsers)
        .values(p)
        .onDuplicateKeyUpdate({ set: { username: p.username } });
    }
    const id = await seedArticleExtras(tx);
    await seedPoll(
      tx,
      COVER_ISSUE,
      COVER_POLL,
      true,
      new Date(Date.now() + 3 * DAY),
    );
    await seedPoll(
      tx,
      BACK_ISSUE,
      BACK_POLL,
      false,
      new Date(Date.now() - 10 * DAY),
    );
    await seedCoverFields(tx);
    await seedSubmissions(tx);
    return id;
  });
  console.log(`Furret QA seeded. Lead article id: ${leadId}`);
}

/** Rows (other than the seeded ones) that still point at a fake player. */
async function otherReferences(tx: Tx): Promise<string[]> {
  const users = await tx
    .select({ id: rotomUsers.id })
    .from(rotomUsers)
    .where(inArray(rotomUsers.uuid, PLAYER_UUIDS));
  const valuesFor: Record<string, (string | number)[]> = {
    uuid: PLAYER_UUIDS,
    id: users.map((u) => u.id),
  };
  const [refs] = (await tx.execute(sql`
    SELECT TABLE_NAME AS tbl, COLUMN_NAME AS col, REFERENCED_COLUMN_NAME AS ref
    FROM information_schema.KEY_COLUMN_USAGE
    WHERE REFERENCED_TABLE_SCHEMA = DATABASE() AND REFERENCED_TABLE_NAME = 'rotom_users'
  `)) as unknown as [{ tbl: string; col: string; ref: string }[]];

  const found: string[] = [];
  for (const { tbl, col, ref } of refs) {
    const values = valuesFor[ref];
    if (!values?.length) continue;
    const [[hit]] = (await tx.execute(sql`
      SELECT COUNT(*) AS n FROM ${sql.identifier(tbl)}
      WHERE ${sql.identifier(col)} IN (${sql.join(
        values.map((v) => sql`${v}`),
        sql`, `,
      )})
    `)) as unknown as [{ n: number }[]];
    if (Number(hit.n) > 0) found.push(`${tbl}.${col} (${hit.n})`);
  }
  return found;
}

async function clean(db: MySql2Database) {
  await db.transaction(async (tx) => {
    // Fake players' own rows.
    await tx
      .delete(rotomNewsComments)
      .where(inArray(rotomNewsComments.uuid, PLAYER_UUIDS));
    await tx
      .delete(rotomNewsSubmissions)
      .where(inArray(rotomNewsSubmissions.userUuid, PLAYER_UUIDS));
    await tx
      .delete(rotomNewsIssueVotes)
      .where(inArray(rotomNewsIssueVotes.userUuid, PLAYER_UUIDS));

    // Issue fields, only where they still hold the seeded literal.
    const issues = [
      { issue: COVER_ISSUE, question: COVER_POLL.question },
      { issue: BACK_ISSUE, question: BACK_POLL.question },
    ];
    for (const { issue, question } of issues) {
      const [row] = await tx
        .select()
        .from(rotomNewsIssues)
        .where(eq(rotomNewsIssues.issue, issue));
      if (!row) continue;
      const [{ n: remaining }] = await tx
        .select({ n: sql<number>`COUNT(*)` })
        .from(rotomNewsIssueVotes)
        .where(eq(rotomNewsIssueVotes.issue, issue));
      const patch: Partial<typeof rotomNewsIssues.$inferInsert> = {};
      if (row.pollQuestion === question) {
        if (Number(remaining) > 0) {
          note(`issue ${issue}: poll kept, real players have voted on it`);
        } else {
          Object.assign(patch, {
            pollQuestion: null,
            pollOptions: null,
            pollClosesAt: null,
            pollOpen: false,
          });
        }
      }
      if (issue === COVER_ISSUE) {
        if (row.briefTitle === COVER_BRIEF.title) {
          Object.assign(patch, { briefTitle: null, briefWhen: null });
        }
        if (row.posterImageUrl === imageUrl(COVER_POSTER.file)) {
          Object.assign(patch, { posterImageUrl: null, posterCaption: null });
        }
        if (row.quizTitle === COVER_QUIZ.title) {
          Object.assign(patch, { quizTitle: null, quiz: null });
        }
      }
      if (Object.keys(patch).length) {
        await tx
          .update(rotomNewsIssues)
          .set(patch)
          .where(eq(rotomNewsIssues.issue, issue));
      }
      // An issue row with nothing left in it is the same as no row.
      const [after] = await tx
        .select()
        .from(rotomNewsIssues)
        .where(eq(rotomNewsIssues.issue, issue));
      const [{ n: votesLeft }] = await tx
        .select({ n: sql<number>`COUNT(*)` })
        .from(rotomNewsIssueVotes)
        .where(eq(rotomNewsIssueVotes.issue, issue));
      if (
        after &&
        Number(votesLeft) === 0 &&
        !after.pollQuestion &&
        !after.pollOptions &&
        !after.pollOpen &&
        !after.pollClosesAt &&
        !after.briefTitle &&
        !after.briefWhen &&
        !after.posterImageUrl &&
        !after.posterCaption &&
        !after.quizTitle &&
        !after.quiz
      ) {
        await tx
          .delete(rotomNewsIssues)
          .where(eq(rotomNewsIssues.issue, issue));
      }
    }

    // Article extras: only on preview articles, only the seeded values.
    await tx
      .update(rotomNews)
      .set({ aside: null })
      .where(
        and(
          eq(rotomNews.authorRole, PREVIEW_ROLE),
          eq(rotomNews.aside, LEAD_EXTRAS.aside),
        ),
      );
    await tx
      .update(rotomNews)
      .set({ eventAt: null, eventFacts: null })
      .where(
        and(
          eq(rotomNews.authorRole, PREVIEW_ROLE),
          inArray(rotomNews.eventFacts, [
            LEAD_EXTRAS.eventFacts,
            PAST_EVENT_FACTS,
          ]),
        ),
      );

    // The fake players, only if nothing else points at them.
    const refs = await otherReferences(tx);
    if (refs.length) {
      note(`fake players kept, still referenced by: ${refs.join(', ')}`);
    } else {
      await tx.delete(rotomUsers).where(inArray(rotomUsers.uuid, PLAYER_UUIDS));
    }
  });
  const files = await removeImages();
  console.log(`Furret QA cleaned. Image files removed: ${files}`);
}

async function main() {
  if (env.NODE_ENV === 'production' || env.DB_NAME !== 'bofftest') {
    throw new Error('Furret QA seed requires the bofftest database.');
  }

  const connection = await mysql.createConnection({
    host: env.DB_HOST,
    port: env.DB_PORT,
    user: env.DB_USER,
    password: env.DB_PASSWORD,
    database: env.DB_NAME,
    connectTimeout: 10_000,
  });
  const db = drizzle(connection);

  try {
    const [[target]] = await connection.query<mysql.RowDataPacket[]>(
      "SELECT DATABASE() AS name, GET_LOCK('bofftest:furret-qa', 5) AS locked",
    );
    if (target.name !== 'bofftest' || target.locked !== 1) {
      throw new Error('Could not lock the verified bofftest database.');
    }
    if (process.argv.includes('--clean')) await clean(db);
    else await seed(db);
    for (const line of log) console.log(`note: ${line}`);
  } finally {
    await connection.end();
  }
}

main().catch((error: Error & { cause?: unknown }) => {
  console.error(
    error.cause instanceof Error ? error.cause.message : error.message,
  );
  process.exitCode = 1;
});
