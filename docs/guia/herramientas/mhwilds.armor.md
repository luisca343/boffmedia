# Catálogo de armaduras

Filtra piezas de armadura y consulta sus estadísticas y habilidades. Ficha para jugadores y colaboradores. [Catálogo](../herramientas.md).

- Identidad `mhwilds.armor`. Entrada web `/mhwilds/armor`. En el escritorio se abre desde Herramientas por el mismo ID. [Ruta web](<../../../apps/web/src/app/(boffmedia)/(herramientas)/mhwilds/armor/page.tsx>) · [Registro de escritorio](../../../apps/desktop/src/tool-host.ts).
- Lee el pack MH Wilds. El planificador comparte identificadores de piezas y habilidades.
- Para cambiar la pantalla, empieza en `ArmorCatalogView` y conserva el contrato de montaje, navegación y capacidades en ambos hosts. [Componente](../../../packages/tools/mhwilds/src/armor/ArmorCatalogView.tsx) · [Manifiesto](../../../packages/tools/mhwilds/src/tools.ts) · [Patrón compartido](../herramientas.md#añadir-o-cambiar-una-herramienta).

Implementación contrastada en `648220a9a`. Consulta [publicaciones](../despliegues.md) para la versión ofrecida en cada host.

## Diagnóstico y cambio

ArmorCatalogView obtiene piezas y aplica filtros de rango, rareza y tipo. ArmorDetailPreview resuelve la vista previa aparte. Si la pieza figura pero su imagen falla, revisa la fuente de imagen. Si falta con un rango concreto, inspecciona filtros y datos antes del render. Conserva los IDs cuando se amplíe el catálogo.

[Fuente del recorrido](<../../../packages/tools/mhwilds/src/armor/ArmorCatalogView.tsx>) · [Ficha en Ohara](obsidian://open?vault=Ohara&file=01%20-%20Proyectos%2FBoffMedia%2FDominios%2FFichas%20de%20herramientas%2FCat%C3%A1logo%20de%20armaduras.md).
