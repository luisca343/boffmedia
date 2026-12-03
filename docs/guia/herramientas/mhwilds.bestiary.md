# Bestiario

Busca y abre la ficha de un monstruo para consultar su información. Ficha para jugadores y colaboradores. [Catálogo](../herramientas.md).

- Identidad `mhwilds.bestiary`. Entrada web `/mhwilds/monsters`. En el escritorio se abre desde Herramientas por el mismo ID. [Ruta web](<../../../apps/web/src/app/(boffmedia)/(herramientas)/mhwilds/monsters/page.tsx>) · [Registro de escritorio](../../../apps/desktop/src/tool-host.ts).
- El manifiesto declara API y pack MH Wilds. Distingue respuesta de la API de recursos locales al diagnosticar un dato o ilustración.
- Para cambiar la pantalla, empieza en `BestiaryView` y conserva el contrato de montaje, navegación y capacidades en ambos hosts. [Componente](../../../packages/tools/mhwilds/src/bestiary/BestiaryView.tsx) · [Manifiesto](../../../packages/tools/mhwilds/src/tools.ts) · [Patrón compartido](../herramientas.md#añadir-o-cambiar-una-herramienta).

Implementación contrastada en `648220a9a`. Consulta [publicaciones](../despliegues.md) para la versión ofrecida en cada host.

## Diagnóstico y cambio

BestiaryView controla búsqueda, carga y reintento. MonsterDetail separa la ficha del estado de cada icono de material. Para añadir datos al detalle, conserva traducción y fallback de campos. Si no hay ficha, observa la respuesta. Si falta un icono, empieza en DropItemIcon.

[Fuente del recorrido](<../../../packages/tools/mhwilds/src/bestiary/BestiaryView.tsx>) · [Ficha en Ohara](obsidian://open?vault=Ohara&file=01%20-%20Proyectos%2FBoffMedia%2FDominios%2FFichas%20de%20herramientas%2FBestiario.md).
