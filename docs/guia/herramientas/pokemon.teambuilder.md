# Constructor de equipos

Elige formato y edita los sets de un equipo para usarlo en combate. Ficha para jugadores y colaboradores. [Catálogo](../herramientas.md).

- Identidad `pokemon.teambuilder`. Entrada web `/pokemon/teambuilder`. En el escritorio se abre desde Herramientas por el mismo ID. [Ruta web](<../../../apps/web/src/app/(boffmedia)/(herramientas)/pokemon/teambuilder/page.tsx>) · [Registro de escritorio](../../../apps/desktop/src/tool-host.ts).
- El registro exige almacenamiento. Reutiliza el constructor y revisa la selección de equipos y los formatos al cambiar su representación.
- Para cambiar la pantalla, empieza en `TeamBuilderApp` y conserva el contrato de montaje, navegación y capacidades en ambos hosts. [Componente](../../../packages/tools/battlesim/src/teambuilder/TeamBuilderApp.tsx) · [Manifiesto](../../../packages/tools/battlesim/src/tools.ts) · [Patrón compartido](../herramientas.md#añadir-o-cambiar-una-herramienta).

Implementación contrastada en `648220a9a`. Consulta [publicaciones](../despliegues.md) para la versión ofrecida en cada host.

## Diagnóstico y cambio

TeamBuilderApp acepta una navegación incluida por el host. El formato compartido de battle-core decide si el motor necesita un equipo empaquetado. Al cambiar el formato revisa constructor, selección de equipo y validación del motor. Si guardaste un equipo y no aparece al lanzar partida, compara el formato y el destino de navegación.

[Fuente del recorrido](<../../../packages/tools/battlesim/src/teambuilder/TeamBuilderApp.tsx>) · [Ficha en Ohara](obsidian://open?vault=Ohara&file=01%20-%20Proyectos%2FBoffMedia%2FDominios%2FFichas%20de%20herramientas%2FConstructor%20de%20equipos.md).
