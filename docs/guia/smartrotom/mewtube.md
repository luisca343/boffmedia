# MewTube

Vídeo de YouTube dentro de SmartRotom, con el contenido del servidor primero: inicio, búsqueda, canales, reproductor, Cortos y Biblioteca. [Catálogo SmartRotom](../smartrotom.md).

- Ruta canónica `/smartrotom/mewtube`. App para jugadores según asignación y permisos. [Entrada](../../../apps/web/src/app/smartrotom/mewtube/page.tsx).
- Rutas: `/` (inicio), `/search?q=`, `/channel/[id]`, `/video/[id]` (admite `?list=` para una lista de reproducción), `/shorts`, `/library` y `/admin` (solo `WINGULL2_ADMIN`). `/history` sigue existiendo y lleva a la Biblioteca.
- Los datos de YouTube vienen del proxy del servidor `/api/youtube` ([ruta](../../../apps/web/src/app/api/youtube/route.ts)), que guarda la clave fuera del navegador y solo reenvía recursos y parámetros permitidos. Un fallo se devuelve con un cuerpo único (`source`, `code`, `status`, `endpoint`).
- Lo propio de la cuenta (seguidos, Ver más tarde, Me gusta, historial, ranking, carriles del servidor) vive en la API, módulo `smartrotom/media` ([controlador](../../../apps/api/src/api/smartrotom/media/media.controller.ts), [MewTube](../../../apps/api/src/api/smartrotom/media/mewtube.controller.ts)).

## Qué ve el jugador

- **Inicio**: destacado, «Seguir viendo», los carriles del servidor (Torneos y replays, Guías, Creadores del servidor), el ranking semanal y tendencias por región.
- **Ranking semanal**: los vídeos que vieron jugadores del servidor esta semana. Un vídeo solo aparece si lo vieron al menos 2 jugadores, para que nadie quede expuesto por lo que ve.
- **Reproductor**: capítulos, «A continuación», Seguir, Me gusta, Ver más tarde y los comentarios de YouTube en solo lectura.
- **Biblioteca**: Ver más tarde, Me gusta, Historial y Siguiendo. El historial se puede pausar y borrar.
- **Mini-reproductor**: el vídeo sigue en una esquina al navegar por la app.

## Carriles del servidor

Los carriles salen de `rotom_media_sources`, que el staff rellena en `/smartrotom/mewtube/admin` con canales o listas de YouTube y su tipo (replays, guías, creador). **Si la tabla está vacía, los carriles no aparecen.** Es lo primero que hay que revisar si el inicio no muestra nada del servidor.

## Historial

Con sesión de jugador, el historial es de la cuenta (`rotom_media_history`). Sin sesión, se guarda solo en el dispositivo y la pantalla lo dice ([deviceHistory](../../../apps/web/src/components/smartrotom/behavior/media/deviceHistory.ts)). Al entrar por primera vez con cuenta, lo del dispositivo se importa una vez. Conserva las claves `youtube-history` y `twitch-history`: si cambias su forma, sigue leyendo las entradas ya guardadas.

## Kit de componentes

MewTube lleva su propio kit en `_components/ui`, con su barril `index.ts`, y sus propios tokens `mtb-*` (raíz `.mtb-app`, definidos en `tailwind.config.ts`). No comparte componentes visuales con MewTwitch: lo común es comportamiento sin estilo en `components/smartrotom/behavior/media`. El kit está documentado en el capítulo MewTube / Kit de la [guía de componentes de SmartRotom](../../../apps/web/src/app/smartrotom/styles/components/page.tsx). Una pieza nueva va primero en la pantalla que la usa; pasa al kit cuando la use una segunda pantalla.

## Estados y juego

Cada región de datos pasa por un único contrato (`cargando`, `listo`, `vacío`, `error`, `sin conexión`). Un error nunca se pinta como un resultado vacío.

Dentro del juego (navegador MCEF, 854×432), si el reproductor falla o no avisa en 10 segundos, el área del vídeo muestra miniatura, título, un enlace a youtube.com y el botón «Copiar enlace». No se añade ninguna consulta nueva a `window.mcefQuery`.

## Fuera, a propósito

Comentarios propios del servidor, avisos y Watch Party no existen. Se construyeron y se quitaron el 2026-12-07 por no tener uso demostrado. Vuelven solo si los jugadores los piden, cada uno como un ciclo pequeño con su propia justificación.

[Ficha en Ohara](obsidian://open?vault=Ohara&file=01%20-%20Proyectos%2FBoffMedia%2FPixelmon%20Wingull%2FApps%20de%20SmartRotom%2FSmartRotom%20%C2%B7%20MewTube.md).
