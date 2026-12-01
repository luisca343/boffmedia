# Códice de Mewgenics

Busca y consulta entradas del códice del juego. Ficha para jugadores y colaboradores. [Catálogo](../herramientas.md).

- Identidad `misc.mewgenics-codex`. Entrada web `/otros/mewgenics`. En el escritorio se abre desde Herramientas por el mismo ID. [Ruta web](<../../../apps/web/src/app/(boffmedia)/(herramientas)/otros/mewgenics/page.tsx>) · [Registro de escritorio](../../../apps/desktop/src/tool-host.ts).
- MewRoot comparte montaje y pack de datos con el constructor. El host proporciona storage y enlaces al sitio.
- Para cambiar la pantalla, empieza en `MewCodexTool` y conserva el contrato de montaje, navegación y capacidades en ambos hosts. [Componente](../../../packages/tools/mewgenics/src/MewRoot.tsx) · [Manifiesto](../../../packages/tools/mewgenics/src/tools.ts) · [Patrón compartido](../herramientas.md#añadir-o-cambiar-una-herramienta).

Implementación contrastada en `648220a9a`. Consulta [publicaciones](../despliegues.md) para la versión ofrecida en cada host.

## Diagnóstico y cambio

MewCodexTool monta MewRoot con el Códice como pantalla inicial. Ambos usan el mismo pack de datos. Para ampliar una entrada del catálogo conserva su identidad en los dos consumidores. Ante una entrada ausente, separa selección de pantalla y disponibilidad del pack.

[Fuente del recorrido](<../../../packages/tools/mewgenics/src/MewRoot.tsx>) · [Ficha en Ohara](obsidian://open?vault=Ohara&file=01%20-%20Proyectos%2FBoffMedia%2FDominios%2FFichas%20de%20herramientas%2FC%C3%B3dice%20de%20Mewgenics.md).
