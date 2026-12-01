# Lista de deseos

Revisa el equipo objetivo y los materiales necesarios. Ficha para jugadores y colaboradores. [Catálogo](../herramientas.md).

- Identidad `mhwilds.wishlist`. Entrada web `/mhwilds/wishlist`. En el escritorio se abre desde Herramientas por el mismo ID. [Ruta web](<../../../apps/web/src/app/(boffmedia)/(herramientas)/mhwilds/wishlist/page.tsx>) · [Registro de escritorio](../../../apps/desktop/src/tool-host.ts).
- Parte del estado del planificador y de los datos de materiales. Conserva la identidad de piezas al cambiar catálogos.
- Para cambiar la pantalla, empieza en `WishlistView` y conserva el contrato de montaje, navegación y capacidades en ambos hosts. [Componente](../../../packages/tools/mhwilds/src/planner/_components/WishlistView.tsx) · [Manifiesto](../../../packages/tools/mhwilds/src/tools.ts) · [Patrón compartido](../herramientas.md#añadir-o-cambiar-una-herramienta).

Implementación contrastada en `648220a9a`. Consulta [publicaciones](../despliegues.md) para la versión ofrecida en cada host.

## Diagnóstico y cambio

WishlistView combina datos de equipo y useForgePathsForWeapons. La ruta seleccionada afecta la lista prevista. Si un material difiere, compara la pieza y el camino de forja antes de tocar totales. Un cambio de ruta debe preservar la identificación de variantes y pasos.

[Fuente del recorrido](<../../../packages/tools/mhwilds/src/planner/_components/WishlistView.tsx>) · [Ficha en Ohara](obsidian://open?vault=Ohara&file=01%20-%20Proyectos%2FBoffMedia%2FDominios%2FFichas%20de%20herramientas%2FLista%20de%20deseos.md).
