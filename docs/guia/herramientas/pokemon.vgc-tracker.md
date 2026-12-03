# Registro de partidas VGC

Registra sesiones, series y partidas y consulta su rendimiento. Ficha para jugadores y colaboradores. [Catálogo](../herramientas.md).

- Identidad `pokemon.vgc-tracker`. Entrada web `/pokemon/vgc/tracker`. En el escritorio se abre desde Herramientas por el mismo ID. [Ruta web](<../../../apps/web/src/app/(boffmedia)/(herramientas)/pokemon/vgc/tracker/page.tsx>) · [Registro de escritorio](../../../apps/desktop/src/tool-host.ts).
- Registra sesiones, series y partidas en el almacén local y encola la sincronización. La API sirve para sincronizar con cuenta y red. Conserva la jerarquía y la clave de sesión al cambiar el enrutado o persistencia.
- Para cambiar la pantalla, empieza en `TrackerApp` y conserva el contrato de montaje, navegación y capacidades en ambos hosts. [Componente](../../../packages/tools/pokemon/src/vgc/tracker/TrackerApp.tsx) · [Manifiesto](../../../packages/tools/pokemon/src/tools.ts) · [Patrón compartido](../herramientas.md#añadir-o-cambiar-una-herramienta).

Implementación contrastada en `648220a9a`. Consulta [publicaciones](../despliegues.md) para la versión ofrecida en cada host.

## Recorrido de mantenimiento

vgcDb deriva el namespace de la cuenta y deja el namespace base para la sesión anónima. TrackerSyncContext usa ToolOutbox para sincronizar desde la copia local. Al añadir datos a partidas, conserva las claves de sesión, serie y partida en importación y sincronización. Si falta una partida, separa el namespace activo, el documento local y el estado de outbox antes de consultar red. El router VGC conserva lo que significa el enlace en los dos hosts.

[Entrada del cambio](../../../packages/tools/pokemon/src/vgc/tracker-core/db.ts) · [Contrato o consumidor](../../../packages/tools/pokemon/src/vgc/tracker-core/context/TrackerSyncContext.tsx) · [Fuente complementaria](../../../packages/tools/pokemon/src/vgc/tracker-core/utils/exportImport.ts) · [Ficha en Ohara](obsidian://open?vault=Ohara&file=01%20-%20Proyectos%2FBoffMedia%2FDominios%2FFichas%20de%20herramientas%2FRegistro%20de%20partidas%20VGC.md).
