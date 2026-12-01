# TCG Pocket

Consulta cartas y sobres, gestiona la colección y explora las vistas de combates o galería. Ficha para jugadores y colaboradores. [Catálogo](../herramientas.md).

- Identidad `pokemon.tcgpocket`. Entrada web `/pokemon/tcgpocket`. En el escritorio se abre desde Herramientas por el mismo ID. [Ruta web](<../../../apps/web/src/app/(boffmedia)/(herramientas)/pokemon/tcgpocket/page.tsx>) · [Registro de escritorio](../../../apps/desktop/src/tool-host.ts).
- Usa API y almacenamiento. Contrasta la identidad de cartas y colección entre el estado del cliente y la API del dominio. Las rutas antiguas `galeria` y `galeria/[username]` redirigen a colección, con `?u=` para un usuario concreto.
- Para cambiar la pantalla, empieza en `TcgpApp` y conserva el contrato de montaje, navegación y capacidades en ambos hosts. [Componente](../../../packages/tools/pokemon/src/tcgpocket/TcgpApp.tsx) · [Manifiesto](../../../packages/tools/pokemon/src/tools.ts) · [Patrón compartido](../herramientas.md#añadir-o-cambiar-una-herramienta).

Implementación contrastada en `648220a9a`. Consulta [publicaciones](../despliegues.md) para la versión ofrecida en cada host.

## Diagnóstico y cambio

TcgpApp reúne pestañas y el término de carta, con búsqueda inicial desde el host web. Si cambias las rutas conserva los enlaces históricos de galería y el parámetro de usuario. Si aparecen cartas y falta colección, revisa identidad, consulta de colección y galería de lectura antes del catálogo público.

[Fuente del recorrido](<../../../packages/tools/pokemon/src/tcgpocket/TcgpApp.tsx>) · [Ficha en Ohara](obsidian://open?vault=Ohara&file=01%20-%20Proyectos%2FBoffMedia%2FDominios%2FFichas%20de%20herramientas%2FTCG%20Pocket.md).
