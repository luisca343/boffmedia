# Mina

Minijuego de excavación al estilo Diamante/Perla: gasta energía, excava un muro, guarda lo que encuentres y recógelo en el juego. [Catálogo SmartRotom](../smartrotom.md).

- Ruta canónica `/smartrotom/mina`. App para jugadores según asignación y permisos. [Menú](../../../apps/web/src/app/smartrotom/mina/_components/MinaHome.tsx).
- Rutas: `/` (menú), `/historial`, `/ranking`, `/drops` y `/reclamar` (paneles junto al menú, grupo de rutas `(menu)`), y `/jugar` (la partida, fuera del grupo).
- La API vive en el módulo `smartrotom/mine` ([controlador](../../../apps/api/src/api/smartrotom/mine/mine.controller.ts)). Energía, partida, guardado, historial, pendientes y reclamación exigen sesión de jugador. Ranking, tablas de premios y estadísticas son públicos.

Rediseño «Roca y farol», 2026-12-14: `3f5f374ea`, `51ffb44f4`, `5b67377f9` y `8c6e08b8e`. Plan, revisiones y pendientes en `.sdd/archive/2026-12-14-smartrotom-mina-redesign/` (solo en el clon local).

## Qué ve el jugador

- **Menú**: la pintura de fondo, el título y seis palabras (Jugar, Historial, Ranking, Drops, Reclamar, Salir) con avisos en vivo («Gasta 1 de energía», «N por recoger», sin energía con cuenta atrás). Abajo, diez celdas de energía y el tiempo hasta la siguiente.
- **Paneles**: se abren al lado del menú, que no se mueve. La cabecera da un resumen, no repite el nombre del menú.
  - **Historial**: fila de estadísticas (Partidas, Puntos, Media por ronda, Puesto), las 10 últimas rondas y «Cargar rondas anteriores», que añade 10 más debajo.
  - **Ranking**: top 50 histórico con la fila del jugador fijada.
  - **Drops**: guía de los 70 objetos con probabilidad, tamaño, puntos y si ya lo encontraste.
  - **Reclamar**: lo pendiente de recoger. Se ve en la web, pero el botón solo funciona dentro de Minecraft.
- **Partida**: muro de 18×10 casillas con el arte original, Pico (1) y Martillo (2), vista previa del golpe y teclas de flecha. Una bandeja con una casilla por objeto que generó el muro (de 3 a 5, sin repetir). El medidor de derrumbe llega a 50: el pico suma 1 y el martillo 2. La ronda acaba al encontrar todo, al derrumbarse el muro o con «Terminar». Lo que no se desenterró aparece como sombra.
- **Resultado**: los hallazgos, el total y si quedó guardado. Si el guardado falla, el aviso y «Reintentar» quedan fijos y «Volver a jugar» espera. Salir con el botín sin guardar pregunta antes («Tu botín aún no está guardado»).
- **Móvil en vertical**: pide girar el teléfono y no gasta energía hasta que la partida empieza de verdad.

## Reglas del servidor

- **Energía**: máximo 10. Se recarga 1 por hora contando desde `lastCharge`. Al gastar con la barra llena, el reloj vuelve a empezar. Sin energía, `play` responde 400.
- **Un guardado por ronda**: `endgame` acepta como mucho 5 ids distintos de la tabla de premios. Repetidos, más de 5 o un id desconocido responden 400. Una segunda llamada para la misma ronda responde 409, y el cliente la muestra como guardada.
- **El servidor manda en el valor**: puntos y rareza salen de la fila de `mine_rewards`, nunca del `value` que envía el cliente ([GameService](../../../apps/api/src/api/smartrotom/mine/services/game.service.ts)).
- **Historial paginado**: `GET history/:uuid` admite `limit` (1-50) y `before` (id de partida). Sin parámetros responde todo, como antes. Drops lo usa así para marcar lo encontrado.

## Mantenimiento

- **Un `value`, tres usos**: el `value` de cada premio en [mine-rewards.ts](../../../apps/api/src/seed/mine-rewards.ts) es a la vez el peso del sorteo, los puntos y la rareza (≥1000 legendario, ≥500 épico, ≥200 raro, ≥50 poco común). Subir un premio lo hace más frecuente y más valioso a la vez. La misma tabla de rarezas está en el servidor y en [rarity.ts](../../../apps/web/src/app/smartrotom/mina/_utils/rarity.ts): cambia las dos.
- **Empezar una ronda**: solo se gasta energía si el jugador pulsó Jugar en esta pestaña ([startIntent](../../../apps/web/src/app/smartrotom/mina/_utils/startIntent.ts)). Recargar `/jugar`, llegar por un enlace o volver con Adelante lleva al menú sin gastar. Respeta esta regla al tocar [useRound](../../../apps/web/src/app/smartrotom/mina/_hooks/useRound.ts).
- **Reclamar en el juego**: con el protocolo `source`, `darCaja("mine")` pregunta al servidor qué se debe y lo entrega. Con el protocolo antiguo, la página reclama en la API y pasa al mod solo lo que esa llamada reclamó ([ReclamarPanel](../../../apps/web/src/app/smartrotom/mina/_components/ReclamarPanel.tsx)). Si falta un premio, mira primero si `unclaimed` lo lista y después qué protocolo informó el mod.
- **Aspecto**: estilos propios en [mina.css](../../../apps/web/src/app/smartrotom/mina/mina.css) bajo `.mn-app`, con consultas de contenedor por altura para la ventana del juego (854×432). Etiquetas en Jersey 20, autoalojada en `public/boffmedia/fonts/Jersey 20/`, que debe estar en el volumen de recursos de cada entorno. Si falta, se ve Saira. El texto usa Saira. Sonidos en el host estático (`apps/mina/`). Sistema de diseño SmartRotom: nada de `@boffmedia/ui` salvo `useFormat`.
- **Textos**: espacio `mina` en `apps/web/locales/{es,en}/smartrotom/mina.json`.

## Sin cubrir

Ir atrás en el navegador o cerrar la pestaña con un botín sin guardar no se intercepta: solo preguntan Menú y Reclamar. El 409 no es atómico ante dos guardados exactamente simultáneos.

[Ficha en Ohara](obsidian://open?vault=Ohara&file=01%20-%20Proyectos%2FBoffMedia%2FPixelmon%20Wingull%2FApps%20de%20SmartRotom%2FSmartRotom%20%C2%B7%20Mina.md).
