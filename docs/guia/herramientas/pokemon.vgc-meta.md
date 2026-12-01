# Análisis del meta VGC

Elige el contexto competitivo y consulta uso y detalle por especie. Ficha para jugadores y colaboradores. [Catálogo](../herramientas.md).

- Identidad `pokemon.vgc-meta`. Entrada web `/pokemon/vgc/meta`. En el escritorio se abre desde Herramientas por el mismo ID. [Ruta web](<../../../apps/web/src/app/(boffmedia)/(herramientas)/pokemon/vgc/meta/page.tsx>) · [Registro de escritorio](../../../apps/desktop/src/tool-host.ts).
- Depende de la API de VGC. Revisa la ventana y el formato del conjunto antes de interpretar diferencias.
- Para cambiar la pantalla, empieza en `MetaLayoutClient` y conserva el contrato de montaje, navegación y capacidades en ambos hosts. [Componente](../../../packages/tools/pokemon/src/vgc/meta/_components/MetaLayoutClient.tsx) · [Manifiesto](../../../packages/tools/pokemon/src/tools.ts) · [Patrón compartido](../herramientas.md#añadir-o-cambiar-una-herramienta).

Implementación contrastada en `648220a9a`. Consulta [publicaciones](../despliegues.md) para la versión ofrecida en cada host.

## Diagnóstico y cambio

MetaLayoutClient combina conjuntos de Smogon, Champions y Limitless con useMetaNavigation. Al cambiar filtros o caché conserva origen y ventana en las consultas. Si dos vistas tienen porcentajes distintos, alinea primero fuente, reglamento y periodo antes de tocar la agregación.

[Fuente del recorrido](<../../../packages/tools/pokemon/src/vgc/meta/_components/MetaLayoutClient.tsx>) · [Ficha en Ohara](obsidian://open?vault=Ohara&file=01%20-%20Proyectos%2FBoffMedia%2FDominios%2FFichas%20de%20herramientas%2FAn%C3%A1lisis%20del%20meta%20VGC.md).
