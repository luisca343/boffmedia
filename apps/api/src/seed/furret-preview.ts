import 'dotenv/config';

import { and, eq, inArray, max, sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/mysql2';
import * as mysql from 'mysql2/promise';
import { env } from '@/config/env';
import { rotomNews } from '../_db/schema/SmartRotomDocuments';

const previewRole = 'Edición de muestra';
const previewNotice = '<p><em>Edición de muestra de Furret Today.</em></p>';

const stories = [
  {
    title:
      'El Gran Premio Wingull pone a prueba a los pilotos: tres curvas, una recta y margen para remontar',
    subtitle:
      'Reconocemos el circuito y señalamos dónde se gana una vuelta antes de que se agite la bandera.',
    category: 'Eventos',
    subcategory: 'Karts',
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
    category: 'Comunidad',
    subcategory: 'Gente del servidor',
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
    category: 'Guías',
    subcategory: 'Captura',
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
    category: 'Cultura',
    subcategory: 'Viñetas',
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
    category: 'Competitivo',
    subcategory: 'Análisis de combates',
    author: 'Nico Trama',
    imageUrl: null,
    content: `
      <p>Quedaban tres Pokémon por lado y el público esperaba un ataque. Alba retiró al más rápido de su equipo, cedió el turno y dejó que un compañero aguantara el golpe. La decisión parecía cara: perdió parte de su margen defensivo y el rival siguió marcando el ritmo.</p>
      <h2>Qué vio desde su lado del campo</h2>
      <p>Su respuesta más rápida era también la única que podía rematar a dos rivales si bajaban lo suficiente de salud. Mantenerla en el campo daba una ventaja inmediata, pero exponía esa opción a recibir daño. Al guardarla, Alba pudo usar dos turnos para desgastar al rival y reservar la entrada decisiva para más adelante.</p>
      <blockquote>«Antes de elegir el ataque, decidí quién necesitaba seguir en el equipo al final del combate».</blockquote>
      <p>En la repetición, pausa justo antes del cambio y prueba a nombrar qué Pokémon de cada equipo resuelve el último tramo. Después mira de nuevo los dos turnos siguientes. Entender qué quería conservar Alba explica el cambio mejor que mirar solo cuánto daño hizo cada ataque.</p>`,
  },
];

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
        .select({ title: rotomNews.title, issue: rotomNews.issue })
        .from(rotomNews)
        .where(previewStories);
      const knownTitles = new Set(existing.map(({ title }) => title));
      const missing = stories.filter(({ title }) => !knownTitles.has(title));
      if (missing.length === 0) return;

      const [issueState] = await tx
        .select({ latest: max(rotomNews.issue) })
        .from(rotomNews);
      const issue = existing[0]?.issue ?? (issueState.latest ?? 0) + 1;
      const [cover] = await tx
        .select({ id: rotomNews.id })
        .from(rotomNews)
        .where(eq(rotomNews.featured, true))
        .limit(1);

      await tx.insert(rotomNews).values(
        missing.map((story) => ({
          ...story,
          subtitle: `${previewRole} · ${story.subtitle}`,
          content: previewNotice + story.content.trim(),
          authorRole: previewRole,
          issue,
          published: true,
          featured: !cover && story === stories[0],
          buttonText: 'Leer el artículo',
        })),
      );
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
