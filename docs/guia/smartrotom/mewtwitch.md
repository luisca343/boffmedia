# MewTwitch

Directos de Twitch dentro de SmartRotom, con los creadores del servidor primero: directorio, categorías, canales, directo con chat, vídeos, clips e historial. [Catálogo SmartRotom](../smartrotom.md).

- Ruta canónica `/smartrotom/mewtwitch`. App para jugadores según asignación y permisos. [Entrada](../../../apps/web/src/app/smartrotom/mewtwitch/page.tsx).
- Rutas: `/` (directorio), `/categories`, `/game/[id]`, `/search?q=`, `/stream/[channel]`, `/user/[username]`, `/video/[id]`, `/clips`, `/clip/[id]` y `/history`.
- Los datos de Twitch pasan por el proxy del servidor `GET /api/twitch/helix?endpoint=<nombre>` ([ruta](../../../apps/web/src/app/api/twitch/helix/route.ts)). Valida cada endpoint y cada parámetro, no llama fuera si algo no encaja (400), guarda respuestas en memoria y renueva sola la credencial de aplicación.
- Lo propio de la cuenta (seguidos, historial, muro de creadores) vive en la API, módulo `smartrotom/media` ([controlador](../../../apps/api/src/api/smartrotom/media/media.controller.ts)).

## Qué ve el jugador

- **Inicio**: el muro de creadores del servidor que están en directo, el directorio de Twitch y categorías.
- **Directo**: reproductor y chat **de solo lectura** ([twitchChat](../../../apps/web/src/app/smartrotom/mewtwitch/_services/twitchChat.ts)); la pantalla lo dice. Si solo falla el chat, investiga ese canal por separado.
- **Canal**: próximo directo, vídeos y clips. Seguir un canal lo pone en la barra lateral.
- **Clips** e **Historial** (pausable y borrable).
- **Mini-reproductor**: el directo sigue en una esquina al navegar. En la ventana del juego (854×432) se reduce a una fila: etiqueta, nombre, silencio y cerrar; el nombre devuelve el directo a pantalla completa.

## Muro de creadores y vínculo con Twitch

Un jugador vincula su cuenta de Twitch desde `/perfil` y decide si aparece en el muro. El vínculo guarda solo la identidad y ese consentimiento (`boffmedia_user_twitch_links`): **no se guarda ningún token de Twitch**. El muro solo se llena a medida que los jugadores se vinculan y aceptan.

## Historial

Con sesión de jugador, el historial es de la cuenta (`rotom_media_history`) y registra directos, clips y vídeos. Sin sesión, se guarda solo en el dispositivo y la pantalla lo dice ([deviceHistory](../../../apps/web/src/components/smartrotom/behavior/media/deviceHistory.ts)); al entrar con cuenta se importa una vez.

## Kit de componentes

MewTwitch lleva su propio kit en `_components/ui`, con su barril `index.ts`, y sus propios tokens `mtw-*` (raíz `.mtw-app`, definidos en `tailwind.config.ts`). No comparte componentes visuales con MewTube. El kit está documentado en el capítulo MewTwitch / Kit de la [guía de componentes de SmartRotom](../../../apps/web/src/app/smartrotom/styles/components/page.tsx). Una pieza nueva va primero en la pantalla que la usa; pasa al kit cuando la use una segunda pantalla.

Reglas visibles: el morado solo marca selección; el directo es rojo y siempre lleva la palabra o la cifra de espectadores al lado.

## Estados y juego

Un único contrato por región (`cargando`, `listo`, `vacío`, `error`, `sin conexión`), más estados propios del chat (conectando, abierto, reconectando, cerrado) y del directo (en directo, terminado, desconectado). Un error nunca se pinta como lista vacía: lleva su código y un botón para reintentar.

Dentro del juego (navegador MCEF), si el reproductor falla o no avisa en 10 segundos, el área del directo muestra miniatura, título, un enlace a twitch.tv y el botón «Copiar enlace». No se añade ninguna consulta nueva a `window.mcefQuery`.

El monitor antiguo `automation/twitch` no está programado: `GET /automation/twitch/status` responde `disabled` y solo `check-now` ejecuta una vuelta.

## Fuera, a propósito

Escribir en el chat de Twitch, avisos cuando un canal empieza directo y Watch Party no existen. Se construyó parte y se quitó el 2026-12-07 por no tener uso demostrado. Vuelven solo si los jugadores los piden, cada uno como un ciclo pequeño con su propia justificación.

[Ficha en Ohara](obsidian://open?vault=Ohara&file=01%20-%20Proyectos%2FBoffMedia%2FPixelmon%20Wingull%2FApps%20de%20SmartRotom%2FSmartRotom%20%C2%B7%20MewTwitch.md).
