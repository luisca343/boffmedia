# Conversor de esquemáticos

Abre un archivo de estructura, elige formato y exporta la conversión. Ficha para jugadores y colaboradores. [Catálogo](../herramientas.md).

- Identidad `minecraft.schematic-compat`. Entrada web `/minecraft/schematic-compat`. En el escritorio se abre desde Herramientas por el mismo ID. [Ruta web](<../../../apps/web/src/app/(boffmedia)/(herramientas)/minecraft/schematic-compat/page.tsx>) · [Registro de escritorio](../../../apps/desktop/src/tool-host.ts).
- El procesamiento usa el archivo local. El host presta saveFile para exportar. Reutiliza el motor de estructuras al ampliar formatos y contrasta el visor.
- Para cambiar la pantalla, empieza en `SchematicCompatTool` y conserva el contrato de montaje, navegación y capacidades en ambos hosts. [Componente](../../../packages/tools/minecraft/src/schematic-compat/SchematicCompatTool.tsx) · [Manifiesto](../../../packages/tools/minecraft/src/tools.ts) · [Patrón compartido](../herramientas.md#añadir-o-cambiar-una-herramienta).

Implementación contrastada en `648220a9a`. Consulta [publicaciones](../despliegues.md) para la versión ofrecida en cada host.

## Recorrido de mantenimiento

El worker separa la conversión del hilo de interfaz. La escritura pasa por el exportador del formato, y download usa saveFile del host. Para añadir formato, reutiliza la representación intermedia y añade lectura de ida y vuelta con el escritor correspondiente. Si hay cambios de geometría abre el pipeline; si solo falla guardar, abre el adaptador download y la implementación saveFile del host. Los casos roundtrip especifican fidelidad del formato sin depender del diálogo.

[Entrada del cambio](../../../packages/tools/minecraft/src/schematic-compat/_lib/worker/compat.worker.ts) · [Contrato o consumidor](../../../packages/tools/minecraft/src/schematic-compat/_lib/export/download.ts) · [Fuente complementaria](../../../packages/tools/minecraft/src/schematic-compat/_lib/pipeline/exporter/roundtrip.test.ts) · [Ficha en Ohara](obsidian://open?vault=Ohara&file=01%20-%20Proyectos%2FBoffMedia%2FDominios%2FFichas%20de%20herramientas%2FConversor%20de%20esquem%C3%A1ticos.md).
