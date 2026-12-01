# Visor de esquemáticos

Importa un esquemático y explora sus bloques en una vista 3D. Ficha para jugadores y colaboradores. [Catálogo](../herramientas.md).

- Identidad `minecraft.schematic-viewer`. Entrada web `/minecraft/schematic-viewer`. En el escritorio se abre desde Herramientas por el mismo ID. [Ruta web](<../../../apps/web/src/app/(boffmedia)/(herramientas)/minecraft/schematic-viewer/page.tsx>) · [Registro de escritorio](../../../apps/desktop/src/tool-host.ts).
- El insumo es local. Si cambia el modelo de estructura, revisa el visor y el conversor.
- Para cambiar la pantalla, empieza en `SchematicViewerTool` y conserva el contrato de montaje, navegación y capacidades en ambos hosts. [Componente](../../../packages/tools/minecraft/src/schematic-viewer/SchematicViewerTool.tsx) · [Manifiesto](../../../packages/tools/minecraft/src/tools.ts) · [Patrón compartido](../herramientas.md#añadir-o-cambiar-una-herramienta).

Implementación contrastada en `648220a9a`. Consulta [publicaciones](../despliegues.md) para la versión ofrecida en cada host.

## Diagnóstico y cambio

SchematicViewerTool separa acciones, estado del visor y motor. Si la importación termina pero cambia la orientación, compara el modelo cargado y el entorno del visor antes de revisar el archivo de salida. Si cambia cámara o controles, conserva la estructura importada y revisa useViewerEngine.

[Fuente del recorrido](<../../../packages/tools/minecraft/src/schematic-viewer/SchematicViewerTool.tsx>) · [Ficha en Ohara](obsidian://open?vault=Ohara&file=01%20-%20Proyectos%2FBoffMedia%2FDominios%2FFichas%20de%20herramientas%2FVisor%20de%20esquem%C3%A1ticos.md).
