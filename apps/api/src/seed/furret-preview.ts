import 'dotenv/config';

import { and, eq, inArray, ne, sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/mysql2';
import * as mysql from 'mysql2/promise';
import { env } from '@/config/env';
import { NewsSection, rotomNews } from '../_db/schema/SmartRotomDocuments';
import { DEMO_CAST } from './bofftest/qa-cast';

const previewRole = 'Edición de muestra';
const previewNotice = '<p><em>Edición de muestra de Furret Today.</em></p>';
const previewAuthors = new Map(
  DEMO_CAST.map((actor) => [actor.byline, actor.username]),
);

// Issue 5 is the preview cover issue, issue 4 the back issue behind Quiosco ?n=4.
const COVER_ISSUE = 5;
const BACK_ISSUE = 4;

interface PreviewStory {
  title: string;
  subtitle: string;
  category: NewsSection;
  subcategory: string;
  author: string;
  imageUrl: string | null;
  content: string;
  issue: number;
  published: boolean;
  featured: boolean;
  exclusive: boolean;
  bigWords: number | null;
  coverFigure: string | null;
  coverLabel: string | null;
  claps: number;
}

type StorySeed = Pick<
  PreviewStory,
  | 'title'
  | 'subtitle'
  | 'category'
  | 'subcategory'
  | 'author'
  | 'imageUrl'
  | 'content'
> &
  Partial<PreviewStory>;

const baseStories: StorySeed[] = [
  {
    title:
      'El Gran Premio Wingull pone a prueba a los pilotos: tres curvas, una recta y margen para remontar',
    subtitle:
      'Reconocemos el circuito y señalamos dónde se gana una vuelta antes de que se agite la bandera.',
    category: 'servidor',
    subcategory: 'Karts',
    // The exclusive lead of the cover issue.
    featured: true,
    exclusive: true,
    bigWords: 3,
    claps: 42,
    author: 'Lola Brújula',
    imageUrl: '/boffmedia/img/events/wingull/banner.png',
    content: `
      <p>En la primera vuelta de reconocimiento, el problema parecía ser la recta del muelle. Con el mar a un lado y las gradas al otro, cualquiera querría acelerar a fondo. Dos vueltas más tarde quedó claro que la carrera se decide antes, en la curva que alimenta esa recta. Entrar un poco más despacio deja el kart listo para salir con velocidad.</p>
      <h2>Tres puntos para mirar desde la grada</h2>
      <p>La horquilla del faro favorece a quien frena pronto y deja espacio al rival. En las eses del almacén, la segunda curva importa más que la primera. Y en el último giro se ve quién ha guardado un poco de paciencia: quien sale pegado al interior tiene menos margen para enderezar el kart.</p>
      <p>La mejor remontada del ensayo empezó con una vuelta limpia. Una piloto dejó pasar a dos karts que peleaban por la misma curva y recuperó ambos puestos al llegar a la recta. Desde la grada, fíjate en el hueco que deja antes del giro. Ahí empezó el adelantamiento.</p>
      <h2>Si es tu primera carrera</h2>
      <p>Haz una vuelta sin mirar el crono. Elige una referencia para frenar y repítela hasta que puedas completar el trazado sin tocar las vallas. Cuando te salga dos veces seguidas, prueba a retrasar la frenada en una sola curva. Así sabrás qué cambio te ha hecho ganar tiempo.</p>`,
  },
  {
    title:
      'El buzón de objetos perdidos del puerto tiene nombre: «Si te sirve, llévatelo»',
    subtitle:
      'Una caja para devolver cañas extraviadas se ha convertido en punto de encuentro para quienes acaban de llegar.',
    category: 'comunidad',
    subcategory: 'Gente del servidor',
    claps: 31,
    author: 'Inés Tinta',
    imageUrl: null,
    content: `
      <p>La primera caña apareció junto a la escalera del muelle. Vera la guardó en un cofre con un cartel y, durante dos días, preguntó si alguien la reconocía. Al tercero había dos cañas más y una nota: «La mía es la que está a punto de romperse».</p>
      <h2>Lo que se queda y lo que vuelve</h2>
      <p>Ahora hay dos cajas. Una lleva el cartel «Perdido» y guarda los objetos durante unos días. La otra, «Si te sirve, llévatelo», reúne mapas, bayas y herramientas que sus dueños han decidido compartir. Cambiar una etiqueta fue suficiente para que los recién llegados dejaran de preguntar si podían coger algo.</p>
      <blockquote>«Si tienes que preguntar tres veces qué puedes coger, al final no coges nada».</blockquote>
      <p>Vera tiene una tarea pendiente: dejar unas hojas en blanco junto a los cofres. Las notas actuales se escriben en cualquier sitio y una acabó en el tablón de Misiones. Al final la caña volvió con su dueño, que dejó otra de repuesto y firmó debajo del cartel.</p>`,
  },
  {
    title:
      'Captura nocturna en Pixelmon: prepara la mochila antes de buscar un shiny',
    subtitle:
      'Una ruta de prueba, un inventario sencillo y tres maneras de evitar que la noche se te vaya dando vueltas.',
    category: 'guias',
    subcategory: 'Captura',
    // Side line of the cover.
    coverFigure: '1 fila',
    coverLabel: 'libre en la mochila',
    claps: 18,
    author: 'Nico Trama',
    imageUrl: null,
    content: `
      <p>Antes de salir, vacía una fila del inventario y decide qué Pokémon vas a buscar. Si el servidor ofrece una guía de apariciones, comprueba ahí el bioma y la franja horaria. Las reglas pueden cambiar entre servidores y versiones. Confirma los datos de tu partida antes de invertir toda la noche.</p>
      <h2>Una vuelta que puedas repetir</h2>
      <ol>
        <li>Lleva Poké Balls, una forma de debilitar sin debilitar por completo al objetivo y suministros para volver con calma.</li>
        <li>Marca dos referencias fáciles de reconocer, como un puente y una colina. Recorre ese tramo una vez a plena luz.</li>
        <li>Da la misma vuelta cuando oscurezca y apunta qué zonas son fáciles de revisar a pie. Ajusta la ruta si pasas más tiempo esquivando desniveles que mirando Pokémon.</li>
      </ol>
      <p>Si aparece algo que quieres capturar, detente antes de cambiar de objeto o iniciar el combate. Comprueba qué Pokémon tienes al frente del equipo. Las prisas se notan sobre todo en ese primer turno.</p>
      <p>Al volver, apunta una sola mejora para la próxima salida. En nuestra ruta de prueba fue mover la referencia del puente unos bloques: al salir del bosque se veía el tejado, pero no el agua.</p>`,
  },
  {
    title:
      'La viñeta de Furret: una foto de equipo que acabó siendo panorámica',
    subtitle:
      'Detrás de la ilustración del número hay una fotógrafa, cinco entrenadores y un Furret que nunca cabía entero.',
    category: 'comunidad',
    subcategory: 'Viñetas',
    claps: 12,
    author: 'Inés Tinta',
    imageUrl: '/smartrotom/img/apps/furrettoday/furret2.png',
    content: `
      <p>La idea era hacer una foto en la escalinata y volver a tiempo para cerrar la edición. La fotógrafa pidió que todo el mundo mirara a cámara. Furret entendió la parte de mirar y se colocó en horizontal sobre el primer escalón. En la primera toma salieron cinco entrenadores, una cara y ninguna cola.</p>
      <h2>Una tira en tres viñetas</h2>
      <p>En la segunda toma, la fotógrafa retrocedió hasta la fuente. Entonces Furret se estiró para alcanzar la bolsa de bayas que alguien había dejado a la derecha. En la tercera, el equipo cambió de fila y la cola ocupó el único hueco que quedaba libre.</p>
      <p>La redacción conservó las tres tomas. Juntas cuentan mejor la tarde que la foto oficial: primero el equipo se coloca, luego entra Furret y al final todo el mundo se ríe. La tira salió con los bordes de las fotos torcidos tal como llegaron a la mesa de edición.</p>
      <p>La foto oficial sigue pendiente. La bolsa de bayas, en cambio, salió enfocada en las tres tomas.</p>`,
  },
  {
    title:
      'El turno que decidió una final: cuándo merece la pena guardar a tu último Pokémon rápido',
    subtitle:
      'Rebobinamos un combate de exhibición para entender una retirada que parecía regalar la iniciativa.',
    category: 'torneos',
    subcategory: 'Análisis de combates',
    // Side line of the cover.
    coverFigure: '3 vs 3',
    coverLabel: 'Pokémon por lado',
    claps: 7,
    author: 'Nico Trama',
    imageUrl: null,
    content: `
      <p>Quedaban tres Pokémon por lado y el público esperaba un ataque. Alba retiró al más rápido de su equipo, cedió el turno y dejó que un compañero aguantara el golpe. La decisión parecía cara: perdió parte de su margen defensivo y el rival siguió marcando el ritmo.</p>
      <h2>Qué vio desde su lado del campo</h2>
      <p>Su respuesta más rápida era también la única que podía rematar a dos rivales si bajaban lo suficiente de salud. Mantenerla en el campo daba una ventaja inmediata, pero exponía esa opción a recibir daño. Al guardarla, Alba pudo usar dos turnos para desgastar al rival y reservar la entrada decisiva para más adelante.</p>
      <blockquote>«Antes de elegir el ataque, decidí quién necesitaba seguir en el equipo al final del combate».</blockquote>
      <p>En la repetición, pausa justo antes del cambio y prueba a nombrar qué Pokémon de cada equipo resuelve el último tramo. Después mira de nuevo los dos turnos siguientes. Entender qué quería conservar Alba explica el cambio mejor que mirar solo cuánto daño hizo cada ataque.</p>`,
  },
  {
    title: 'Por qué las rutas de captura no deberían tener cartel de «difícil»',
    subtitle:
      'Una columna sobre el miedo a salir sin guía y lo que cambia cuando alguien te acompaña la primera vez.',
    category: 'opinion',
    subcategory: 'Columna',
    author: 'Lola Brújula',
    imageUrl: null,
    claps: 3,
    content: `
      <p>Un cartel de «difícil» no ayuda a nadie a decidir. Dice que el camino cuesta, pero no dice dónde ni por qué. Quien lo lee solo piensa en volver a casa.</p>
      <p>Prefiero un cartel que cuente lo que hay delante: dos desniveles, un puente estrecho y, a la derecha, un claro donde descansar. Con eso se puede elegir si hoy toca subir o dejarlo para otro día.</p>
      <blockquote>«Un camino se vuelve difícil cuando nadie te ha dicho qué te vas a encontrar».</blockquote>
      <p>La próxima vez que montes una ruta, escribe qué hay en ella antes de decir cuánto cuesta.</p>`,
  },
  {
    title: 'Borrador: la agenda de la próxima semana en el servidor',
    subtitle: 'Notas sueltas de la redacción, todavía sin cerrar.',
    category: 'servidor',
    subcategory: 'Agenda',
    author: 'Inés Tinta',
    imageUrl: null,
    published: false,
    content: `
      <p>Pendiente de confirmar fechas con el equipo de eventos. No se publica hasta que estén cerradas.</p>`,
  },
  {
    title: 'El muelle estrena farolas y los karts ya se quejan del brillo',
    subtitle:
      'Un cambio pequeño en la costa que ha reabierto el debate sobre las curvas de noche.',
    category: 'servidor',
    subcategory: 'Obras',
    author: 'Lola Brújula',
    imageUrl: null,
    issue: BACK_ISSUE,
    claps: 9,
    content: `
      <p>Las farolas llegaron un martes y para el miércoles la mitad de los pilotos ya tenía una opinión. Unos dicen que se ve mejor la curva del faro. Otros, que el brillo les come la referencia de frenada.</p>
      <p>La redacción dio tres vueltas de noche. En la primera se vio mejor. En la segunda, peor. En la tercera, nadie apuntó nada.</p>`,
  },
  {
    title: 'La liga de otoño cierra inscripciones con una plaza libre',
    subtitle:
      'Quedan días para apuntarse y un hueco que nadie quiere ocupar en el grupo más duro.',
    category: 'torneos',
    subcategory: 'Ligas',
    author: 'Nico Trama',
    imageUrl: null,
    issue: BACK_ISSUE,
    claps: 14,
    content: `
      <p>Hay siete equipos apuntados y un grupo con una plaza vacía. Los organizadores cuentan con que se llene a última hora, como casi siempre.</p>
      <p>Si dudas, prueba un entrenamiento abierto antes de decidir: sirve para saber si el ritmo del grupo es el tuyo.</p>`,
  },
  {
    title: 'Cómo ordenar el cofre de bayas sin perder la cabeza',
    subtitle:
      'Tres etiquetas, un criterio y una hora de domingo bastan para dejarlo listo.',
    category: 'guias',
    subcategory: 'Organización',
    author: 'Inés Tinta',
    imageUrl: null,
    issue: BACK_ISSUE,
    claps: 5,
    content: `
      <p>Empieza por sacar todo y separar las bayas por uso: cocina, cría y combate. No hace falta más.</p>
      <p>Pon una etiqueta por grupo y deja un espacio libre para lo que llegue esta semana.</p>`,
  },
];

const stories: PreviewStory[] = baseStories.map((story) => ({
  issue: COVER_ISSUE,
  published: true,
  featured: false,
  exclusive: false,
  bigWords: null,
  coverFigure: null,
  coverLabel: null,
  claps: 0,
  ...story,
}));

async function main() {
  if (env.NODE_ENV === 'production' || env.DB_NAME !== 'bofftest') {
    throw new Error('Furret Today preview requires the bofftest database.');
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
  const previewStories = and(
    eq(rotomNews.authorRole, previewRole),
    inArray(
      rotomNews.title,
      stories.map(({ title }) => title),
    ),
  );

  try {
    const [[target]] = await connection.query<mysql.RowDataPacket[]>(
      "SELECT DATABASE() AS name, GET_LOCK('bofftest:furret-preview', 5) AS locked",
    );
    if (target.name !== 'bofftest' || target.locked !== 1) {
      throw new Error('Could not lock the verified bofftest database.');
    }

    await db.transaction(async (tx) => {
      const existing = await tx
        .select({ title: rotomNews.title })
        .from(rotomNews)
        .where(previewStories);
      const knownTitles = new Set(existing.map(({ title }) => title));

      // Re-running the seed refreshes the preview rows (sections, covers, claps)
      // instead of skipping them, so an old seed run picks up the new shape.
      for (const story of stories) {
        const row = {
          ...story,
          author: previewAuthors.get(story.author) ?? story.author,
          subtitle: `${previewRole} · ${story.subtitle}`,
          content: previewNotice + story.content.trim(),
          authorRole: previewRole,
          buttonText: 'Leer el artículo',
        };
        if (knownTitles.has(story.title)) {
          await tx
            .update(rotomNews)
            .set(row)
            .where(
              and(
                eq(rotomNews.authorRole, previewRole),
                eq(rotomNews.title, story.title),
              ),
            );
        } else {
          await tx.insert(rotomNews).values(row);
        }
      }

      // One lead per issue: only the preview lead keeps the flag in its issue.
      const lead = stories.find((story) => story.featured);
      if (lead) {
        await tx
          .update(rotomNews)
          .set({ featured: false })
          .where(
            and(
              eq(rotomNews.issue, lead.issue),
              ne(rotomNews.title, lead.title),
            ),
          );
      }
    });

    console.table(
      await db
        .select({
          id: rotomNews.id,
          issue: rotomNews.issue,
          title: rotomNews.title,
          published: rotomNews.published,
          featured: rotomNews.featured,
          bodyCharacters: sql<number>`char_length(${rotomNews.content})`,
        })
        .from(rotomNews)
        .where(previewStories)
        .orderBy(rotomNews.id),
    );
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
