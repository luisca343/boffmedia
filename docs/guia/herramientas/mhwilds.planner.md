# Planificador de builds

Combina piezas, habilidades y elementos de equipo y revisa la build resultante. Ficha para jugadores y colaboradores. [Catálogo](../herramientas.md).

- Identidad `mhwilds.planner`. Entrada web `/mhwilds/builds/planner`. En el escritorio se abre desde Herramientas por el mismo ID. [Ruta web](<../../../apps/web/src/app/(boffmedia)/(herramientas)/mhwilds/builds/planner/page.tsx>) · [Registro de escritorio](../../../apps/desktop/src/tool-host.ts).
- Consulta el pack de datos MH Wilds y las capacidades locales declaradas en el manifiesto. Revisa la lista de deseos al cambiar la representación compartida.
- Para cambiar la pantalla, empieza en `PlannerView` y conserva el contrato de montaje, navegación y capacidades en ambos hosts. [Componente](../../../packages/tools/mhwilds/src/planner/_components/PlannerView.tsx) · [Manifiesto](../../../packages/tools/mhwilds/src/tools.ts) · [Patrón compartido](../herramientas.md#añadir-o-cambiar-una-herramienta).

Implementación contrastada en `648220a9a`. Consulta [publicaciones](../despliegues.md) para la versión ofrecida en cada host.

## Diagnóstico y cambio

PlannerView une useGameData, useBuildState y las fuentes de habilidades. El montaje de una pieza usa su hueco. Antes de cambiar una clase de equipo revisa la búsqueda inversa y la acción de equipar. Si el listado encuentra la fuente y falla equipar, comprueba capacidad del hueco antes de revisar el catálogo.

[Fuente del recorrido](<../../../packages/tools/mhwilds/src/planner/_components/PlannerView.tsx>) · [Ficha en Ohara](obsidian://open?vault=Ohara&file=01%20-%20Proyectos%2FBoffMedia%2FDominios%2FFichas%20de%20herramientas%2FPlanificador%20de%20builds.md).
