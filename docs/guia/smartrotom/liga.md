# Liga Pokémon

Abre una repetición de Liga desde una tarjeta de combate de Rooker o un enlace que te hayan compartido. [Catálogo SmartRotom](../smartrotom.md).

- Ruta canónica `/smartrotom/liga`. App para jugadores según asignación y permisos. [Entrada](../../../apps/web/src/app/smartrotom/liga/page.tsx).
- El módulo Liga posee sus registros. `LigaPokemon` enlaza Cámara Lucha, cuyo listado está sin implementar. Gimnasios y Torneos muestran encabezados. El visor directo `VerPage` sí consulta por ID numérico. Ficus Simulator consume replays de Liga a través de una ruta propia. Contrasta ambos consumidores al cambiar la representación. [Módulo API](../../../apps/api/src/api/smartrotom/liga) · [Visor de SmartRotom](<../../../apps/web/src/app/smartrotom/liga/camaralucha/ver/[id]/page.tsx>) · [Ficus Simulator](../ficus-simulator.md).

Implementación en `648220a9a`. Consulta el [flujo de asignaciones](../smartrotom.md) para investigar disponibilidad y el [dossier](../wingull.md) para contexto de Wingull.

## Dos entradas para un registro de Liga

En el teléfono, `BattleCard` de Rooker aporta el ID numérico a Cámara Lucha. `VerPage` lo pasa a `LigaService.getReplay`, que consulta la API de Liga. La vista consume la primera entrada de la respuesta y carga el reproductor compartido `Game`. En Ficus Simulator, `BattlesimController.getLeagueReplay` consulta `ReplayService.findReplayById` y construye la respuesta propia del simulador. Ambos caminos dependen del registro de Liga. Los UUID de repeticiones propias del simulador siguen su almacén y contrato. [Cliente de Liga](../../../apps/web/src/services/api/smartrotom/ligaService.ts) · [Controlador de Liga](../../../apps/api/src/api/smartrotom/liga/liga.controller.ts) · [Servicio](../../../apps/api/src/api/smartrotom/liga/services/replay.service.ts) · [Comparación de orígenes](../ficus-simulator.md#de-un-enlace-al-visor) · [Ficha de uso en Ohara](obsidian://open?vault=Ohara&file=01%20-%20Proyectos%2FBoffMedia%2FPixelmon%20Wingull%2FApps%20de%20SmartRotom%2FSmartRotom%20%C2%B7%20Liga%20Pok%C3%A9mon.md).

Si cambias la forma del registro, empieza en `LigaRepository.findReplayById` y revisa las dos proyecciones HTTP y la tarjeta de Rooker. Conserva equipos, participantes y log que consume `Game`. Ante un enlace que queda cargando en el teléfono, distingue ID, respuesta de Liga y montaje del visor. El visor de Ficus Simulator aplica sus propias reglas de 400/404. La portada de Cámara Lucha vacía es un caso distinto del fallo de un enlace directo. [Repositorio](../../../apps/api/src/api/smartrotom/liga/repositories/liga.repository.ts) · [Especificación de Liga](../../../apps/api/src/api/smartrotom/liga/services/replay.service.spec.ts).
