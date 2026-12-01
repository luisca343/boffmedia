# Juegos gratis de Steam

Consulta la lista de juegos gratuitos que devuelve el servicio. Ficha para jugadores y colaboradores. [Catálogo](../herramientas.md).

- Identidad `misc.steamfree`. Entrada web `/otros/steamfree`. En el escritorio se abre desde Herramientas por el mismo ID. [Ruta web](<../../../apps/web/src/app/(boffmedia)/(herramientas)/otros/steamfree/page.tsx>) · [Registro de escritorio](../../../apps/desktop/src/tool-host.ts).
- La API aporta los resultados. Distingue un catálogo vacío de un fallo de consulta.
- Para cambiar la pantalla, empieza en `SteamFreeView` y conserva el contrato de montaje, navegación y capacidades en ambos hosts. [Componente](../../../packages/tools/misc/src/steamfree/SteamFreeView.tsx) · [Manifiesto](../../../packages/tools/misc/src/tools.ts) · [Patrón compartido](../herramientas.md#añadir-o-cambiar-una-herramienta).

Implementación contrastada en `648220a9a`. Consulta [publicaciones](../despliegues.md) para la versión ofrecida en cada host.

## Diagnóstico y cambio

SteamFreeView muestra error con reintento y resultado vacío con limpieza de búsqueda como estados diferentes. Si cambia la consulta, conserva los filtros al reintentar. Si falta un título, descarta primero la búsqueda activa y comprueba después la fuente remota.

[Fuente del recorrido](<../../../packages/tools/misc/src/steamfree/SteamFreeView.tsx>) · [Ficha en Ohara](obsidian://open?vault=Ohara&file=01%20-%20Proyectos%2FBoffMedia%2FDominios%2FFichas%20de%20herramientas%2FJuegos%20gratis%20de%20Steam.md).
