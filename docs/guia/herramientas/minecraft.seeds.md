# Buscador de semillas de Minecraft

Introduce una semilla y selecciona la configuración del mundo para buscar y explorar posiciones. Ficha para jugadores y colaboradores. [Catálogo](../herramientas.md).

- Identidad `minecraft.seeds`. Entrada web `/minecraft/seeds`. En el escritorio se abre desde Herramientas por el mismo ID. [Ruta web](<../../../apps/web/src/app/(boffmedia)/(herramientas)/minecraft/seeds/page.tsx>) · [Registro de escritorio](../../../apps/desktop/src/tool-host.ts).
- El cálculo pertenece a la herramienta. El host presta saveFile para exportar.
- Para cambiar la pantalla, empieza en `SeedFinderTool` y conserva el contrato de montaje, navegación y capacidades en ambos hosts. [Componente](../../../packages/tools/minecraft/src/seeds/SeedFinderTool.tsx) · [Manifiesto](../../../packages/tools/minecraft/src/tools.ts) · [Patrón compartido](../herramientas.md#añadir-o-cambiar-una-herramienta).

Implementación contrastada en `648220a9a`. Consulta [publicaciones](../despliegues.md) para la versión ofrecida en cada host.

## Diagnóstico y cambio

SeedFinderTool separa seedDraft de la semilla aplicada y monta useSeedsEngine y useSeedSearch por separado. Al cambiar el buscador conserva el formato de enlace y el estado de búsqueda. Ante un resultado que aún corresponde a la semilla anterior, revisa primero el paso de borrador a semilla aplicada.

[Fuente del recorrido](<../../../packages/tools/minecraft/src/seeds/SeedFinderTool.tsx>) · [Ficha en Ohara](obsidian://open?vault=Ohara&file=01%20-%20Proyectos%2FBoffMedia%2FDominios%2FFichas%20de%20herramientas%2FBuscador%20de%20semillas%20de%20Minecraft.md).
