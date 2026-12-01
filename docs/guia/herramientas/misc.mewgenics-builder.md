# Constructor de Mewgenics

Configura una build y conserva o exporta el resultado. Ficha para jugadores y colaboradores. [Catálogo](../herramientas.md).

- Identidad `misc.mewgenics-builder`. Entrada web `/otros/mewgenics/builder`. En el escritorio se abre desde Herramientas por el mismo ID. [Ruta web](<../../../apps/web/src/app/(boffmedia)/(herramientas)/otros/mewgenics/builder/page.tsx>) · [Registro de escritorio](../../../apps/desktop/src/tool-host.ts).
- Comparte datos con el códice. Usa las capacidades storage, saveFile y siteUrl del host.
- Para cambiar la pantalla, empieza en `MewBuilderTool` y conserva el contrato de montaje, navegación y capacidades en ambos hosts. [Componente](../../../packages/tools/mewgenics/src/MewRoot.tsx) · [Manifiesto](../../../packages/tools/mewgenics/src/tools.ts) · [Patrón compartido](../herramientas.md#añadir-o-cambiar-una-herramienta).

Implementación contrastada en `648220a9a`. Consulta [publicaciones](../despliegues.md) para la versión ofrecida en cada host.

## Diagnóstico y cambio

MewBuilderTool elige la entrada de constructor en MewRoot. Comparte navegación y datos con el Códice, aunque guardar o exportar pertenece al constructor. Si ambos pierden la misma entrada, empieza por el dataset; si solo falla guardar o abrir una configuración, sigue el estado del constructor y su capacidad de archivo.

[Fuente del recorrido](<../../../packages/tools/mewgenics/src/MewRoot.tsx>) · [Ficha en Ohara](obsidian://open?vault=Ohara&file=01%20-%20Proyectos%2FBoffMedia%2FDominios%2FFichas%20de%20herramientas%2FConstructor%20de%20Mewgenics.md).
