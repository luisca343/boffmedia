# Changelog

What changed, in words a player reads. Format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/); versions are the
**Boffmedia App**'s, which is the only artifact users install and therefore the
only thing they can be "on a version" of.

The web platform and the API deploy continuously from immutable run-number image
tags and are not versioned here. When a change to either is something a player
would notice, it goes under the app release that shipped alongside it — a
changelog is organised around who reads it, not around which container restarted.

`.github/workflows/desktop-release.yml` checks that the requested version has a
section here. Use `node scripts/release-notes.mjs --notes <version>` to get the
text for the release's **Notes** field in the launcher admin panel. The public
changelog in the web and the app is published from **Administration → Changelog**.

- Draft a starting point from the commits: `node scripts/release-notes.mjs --draft [<since>]`
  — then rewrite every line. Commit subjects are addressed to developers.
- Check a version is documented: `node scripts/release-notes.mjs --check 0.9.0`
- Keep the three version fields in step: `node scripts/release-notes.mjs --check-versions`
  (runs in `pnpm lint`).

## [Unreleased]

### Added

- Ownership, environment and release gates now run in the lint chain, so a
  route, an environment variable or a version that drifts fails a pull request
  instead of a production request.

### Fixed

- The API now refuses to start on an invalid environment with a report that
  names each offending variable, instead of a stack trace containing a zod
  `path` array.
- `pnpm lint` no longer rewrites files. Fixing is `pnpm lint:fix`.
- Sign-in, sign-up, password and admin forms say what is wrong with a field
  again. An invalid form used to do nothing when sent.
- Going back from the Hytale seed map no longer leaves the map's settings in the
  address of the previous page.

## [0.15.0] - 2027-01-02

Versión de la web, la API y la Boffmedia App.

### Añadido

- **SmartRotom · Movilidad:** el garaje, el GPS y los alquileres están en una
  sola app. «Ir a» calcula el camino, «Mis vehículos» reúne tus coches, las
  llaves, la grúa y los recibos, y «Conseguir uno» lleva el concesionario, el
  mercado y los alquileres. Un trabajo o una ruta en marcha quedan siempre a la
  vista en la barra «En curso».
- **SmartRotom · Gobierno, Empleo:** los encargos, las líneas de transporte
  público, los contratos y tus oficios están en la web del Gobierno.
- **SmartRotom · Misiones:** las historias muestran su etapa y su recibo al
  terminar. Recuerdos guarda los carteles y las lecturas que vas encontrando.
- **SmartRotom · Mis apps:** quita del escritorio las que no uses y vuelve a
  ponerlas cuando quieras. Las esenciales se quedan siempre.
- **Boffmedia App · Discord:** tu estado puede enseñar la biblioteca o el juego
  que tienes en marcha. Se apaga en Ajustes.
- **Boffmedia App · Capturas:** pasa de una imagen a otra sin cerrar el visor,
  también en la galería de cada pack.

### Cambiado

- Las direcciones antiguas de Garaje, GPS, Alquileres y Trabajos llevan a su
  sitio nuevo.
- **SmartRotom fuera de Minecraft:** las pantallas que necesitan el juego
  explican qué falta y qué puedes hacer desde el navegador.
- **Starbank:** cada compra, servicio y venta de vehículos tiene un único
  recibo. Repetir una operación a medias no cobra dos veces.

### Corregido

- El rechazo de la grúa explica el motivo y recuerda apagar el contacto.
- SmartRotom deja de renovar una y otra vez una sesión rechazada.
- Las medallas de combate solo se aceptan si las envía el servidor del juego.
- El censo y ChatApp reconocen quién está conectado según el propio servidor.

## [0.14.0] - 2026-12-29

### Añadido

- **Torneos VGC.** Consulta el circuito de temporada, el marcador y tu historial
  competitivo. Importa tu equipo desde Showdown y revisa sus datos antes de
  inscribirte. Las partidas al mejor de tres permiten informar cada resultado
  y consultar las incidencias.
- **Organización.** Configura el reglamento y las fases con plantillas.
  Las inscripciones se procesan por lotes y se coordinan los informes de
  resultados simultáneos para evitar duplicados.
- **SmartRotom.** La inspección de la red viaria muestra el tramo afectado por
  un aviso. La Pokédex reconoce los nombres Hanakko, Aoba y Fuji.

- **Mi equipo y recomendaciones.** Consulta el equipo local y revisa
  sugerencias de rendimiento para cada pack antes de aplicarlas. La memoria
  automática tiene en cuenta la recomendación del creador y la RAM física.
- **Biblioteca de perfiles.** Guarda categorías por pack o para todos los
  compatibles, protege tus preferencias y recupera selecciones anteriores.
  Los ajustes finos se comparten en formato 2. Los perfiles clásicos conservan
  el formato 1.

- **Perfiles de juego en Boffmedia App.** En los packs locales e
  importados de Minecraft puedes elegir un perfil rápido, ajustar las opciones
  compatibles y revisar los cambios antes de aplicarlos. También puedes
  deshacer el último cambio.
- **Compartir perfiles.** Puedes pasar tus preferencias en un archivo JSON
  o incluir una recomendación al exportar el pack de cliente en formato
  `.mrpack`. Cada jugador conserva sus ajustes de memoria y Java al aplicar
  un perfil compartido.

## [0.13.0] - 2026-12-26

Versión de la web, la API y la Boffmedia App.

### Añadido

- **Boffmedia App · Mods cambiados a mano:** si pones o cambias un mod en la
  carpeta de un pack, la app lo reconoce y te deja sustituir el del pack,
  añadirlo o descartarlo.
- **SmartRotom · Gobierno, Oficios** (administración): da y quita oficios, como
  el de mecánico, desde Población. El servidor aplica el cambio al momento,
  aunque el jugador no esté conectado.

### Cambiado

- Los roles de Wingull pasan a llamarse `WINGULL2_`. Cada persona conserva los
  que tenía.

### Corregido

- **Novedades de los packs:** títulos, listas y enlaces se ven con su formato en
  la app y en la web, en vez de con los símbolos a la vista.

## [0.12.0] - 2026-12-26

Versión de la web y la API. La Boffmedia App sigue en la 0.11.0.

### Añadido

- **SmartRotom · Garaje:** catálogo de vehículos e historial de los que has
  tenido.
- Desde el Garaje puedes **aparcar y guardar, pedir la grúa, desatascar el
  coche y prestar las llaves**, cuando el servidor lo permite.
- **SmartRotom · GPS:** mapa en relieve, buscador de pueblos y vehículos, ruta
  paso a paso y modo noche.

### Cambiado

- **SmartRotom · Garaje rediseñado:** cada vehículo con su imagen, dónde está,
  el combustible que le queda y sus daños.
- **SmartRotom · Gobierno, Red viaria** (administración): cinco secciones. Los
  cierres avisan del desvío y de los pueblos que quedan aislados, los carteles
  se ven mientras se escriben, y los partes y las obras están en una sola lista.
- **Mewgenics rediseñado de arriba abajo**, con aspecto de papel y tinta: cuatro
  secciones (Códice, Clases, Aventura y Gatos) y un tema claro a juego.
- **Mewgenics · Códice:** un buscador para todas las categorías y una ficha que
  se abre al lado de la lista. Los enlaces que ya habías copiado siguen
  funcionando.
- Los hechizos mejorados se ven con un interruptor **Base / Mejorada**, sin
  repetirse en la lista.
- **Mewgenics · Clases y Aventura** tienen página propia: estadísticas de cada
  collar, curva de maná y habilidades; zonas por acto con sus eventos,
  probabilidades y enemigos.

### Corregido

- **Red viaria:** el corte de un parte ya resuelto se puede levantar.
- **Mewgenics:** un enlace a un gato del creador abre ese gato en la web, no el
  de por defecto.

## [0.11.0] - 2026-12-21

Una versión centrada en tus propios packs: crearlos, retocarlos y compartirlos
es ahora mucho más cómodo.

### Añadido

- **«Añadir contenido» rediseñado.** Resultados en filas con una ficha lateral
  del proyecto, dependencias a la vista, «Añadido ahora · Deshacer» en cada
  fila y una bandeja con todo lo que has añadido en la sesión. También puedes
  arrastrar un `.jar` o un `.zip` de tu equipo.
- **Progreso y cancelación** al exportar un `.mrpack`, un `.mrpack` de servidor
  o un ZIP de servidor, y al duplicar un pack.
- **Duplicar con formulario**: nombre, resumen, descripción, dirección del
  servidor, icono y qué copiar (mundos, configuración, capturas).
- **Packs de servidor más listos**: dejan fuera los mods que solo funcionan en
  el cliente, usan la memoria y el puerto del pack y avisan si tu Java es
  demasiado antiguo para esa versión de Minecraft.
- **Comprobación automática de actualizaciones** al abrir el contenido de un
  pack, con las actualizaciones primero en la lista.
- Los iconos de los mods se leen del propio `.jar` cuando lo tienes instalado:
  la lista carga antes y sin conexiones de más.
- El inicio de sesión de Minecraft se puede cancelar.

### Cambiado

- Los packs se abren directamente en **Contenido › Mods**.
- Lista de mods con columnas alineadas, logos de Modrinth, CurseForge y
  archivos propios en color y acciones con iconos.
- **Contenido opcional** rediseñado como filas con interruptor.
- Estados escritos en frase y con color según su significado, en vez de
  etiquetas en mayúsculas.
- Tus packs se instalan en `instances/mis-packs/<nombre>`.
- El botón de la barra inferior para parar un servidor muestra un icono de
  parar, no de pausa.

### Corregido

- Un mod desactivado y vuelto a activar ya no aparece como desinstalado: sigue
  en la lista y se puede volver a descargar.
- Exportar un pack ya no falla cuando el autor de un mod ha retirado esa
  versión de Modrinth: el archivo va dentro del `.mrpack` y la App avisa de
  que conviene actualizarlo.
- Los nombres de los mods ya no aparecen sin formato durante un instante al
  abrir la lista.
- El estado de las actualizaciones dice la verdad: ya no anuncia una
  actualización que no existe ni oculta una que sí.

## [0.10.0] - 2026-12-03

Primera versión oficial de Boffmedia App para Windows de 64 bits.

- Instala, actualiza y arranca los packs desde tu biblioteca. Cada instancia
  guarda sus mundos y sus ajustes de juego.
- Entra con tu cuenta de Boffmedia para acceder a tus packs y vincula Minecraft
  cuando lo necesites para jugar.
- Consulta el progreso de las descargas, los avisos de actualización de la App
  y los registros de juego desde el launcher.

## [0.9.1-beta.1] - 2026-09-10

First public prerelease of the next Boffmedia App build.

### Added

- **Reg M-B support** in the VGC tools, including the new format data and
  regulation-aware team validation.
- **Monster Hunter Wilds anatomy editor**, with game-extracted manual pages,
  draggable callouts, saved corrections and the asset pipeline behind them.

### Changed

- The web footer now identifies the web surface separately from the desktop
  app, without presenting the two as one release.

## [0.9.0] - 2026-09-05

First release with notes. The app has been installable for some time; this is
the point at which what shipped in it started being written down.

### Added

- **Installs resume.** An interrupted download picks up where it stopped rather
  than starting the pack again.
- **Crashes are named.** Common failures — a missing Java, a mod conflict, a
  full disk — are reported as what happened instead of a stack trace.
- **The previous build is kept** after an update, so a bad release can be rolled
  back without reinstalling.
- **Sentry error reporting**, off unless you opt in and scrubbed of personal
  data before it is sent.

### Fixed

- **Switching Boffmedia account mid-install no longer corrupts the install.**
  Signing out had no guard at all, which is the case that actually bit.
- **Exporting a pack twice no longer opens two save dialogs** over each other.
- **JVM arguments** show the command line they produce, and the RAM slider no
  longer silently moves a value you typed.
