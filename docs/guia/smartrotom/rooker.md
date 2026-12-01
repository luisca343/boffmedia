# Rooker

Consulta el nido, escribe y responde trinos y abre perfiles o la vitrina. [Catálogo SmartRotom](../smartrotom.md).

- Ruta canónica `/smartrotom/rooker`. App para jugadores según asignación y permisos. [Entrada](../../../apps/web/src/app/smartrotom/rooker/page.tsx).
- El módulo Rooker guarda la actividad social. La vitrina usa el registro de Pokédex con useVitrina. Mensajes y notificaciones son secciones internas. Símbolo de entrada o consulta `RookerFeedPage`. [Módulo API](../../../apps/api/src/api/smartrotom/rooker).

Implementación en `648220a9a`. Consulta el [flujo de asignaciones](../smartrotom.md) para investigar disponibilidad y el [dossier](../wingull.md) para contexto de Wingull.

## Publicación, captura y repetición

`RookerFeedPage` selecciona Para ti o Siguiendo y `useFeed` carga los trinos. `RookerController` delega listado y creación a `RookerService`, donde un trino exige texto, medio, captura o replay. `RookerRepository` hidrata las referencias al ensamblar el trino. El perfil recibe un UUID que puede ser distinto del UUID de la sesión. Las vistas de Vitrina se consultan por el UUID del perfil o el propio, según la pantalla. [Feed](../../../apps/web/src/app/smartrotom/rooker/page.tsx) · [Controlador](../../../apps/api/src/api/smartrotom/rooker/rooker.controller.ts) · [Servicio](../../../apps/api/src/api/smartrotom/rooker/rooker.service.ts) · [Repositorio](../../../apps/api/src/api/smartrotom/rooker/rooker.repository.ts).

La Vitrina cruza las capturas devueltas por `useVitrina` con nombres del catálogo y filtra Todos o Shiny. Su porcentaje divide especies distintas del conjunto cargado por el tamaño del catálogo. Ese conjunto proviene de un endpoint de registros recientes. El porcentaje puede diferir del progreso agregado de Pokédex. La tarjeta de combate usa un replay numérico de Liga y pinta victoria o derrota desde el lado del autor. Si falta ganador, la tarjeta conserva el resultado sin decidir. [Vitrina](../../../apps/web/src/app/smartrotom/rooker/vitrina/page.tsx) · [Origen de capturas](pokedex.md#por-qué-falta-una-captura) · [Tarjeta](../../../apps/web/src/app/smartrotom/rooker/_components/cards/BattleCard.tsx) · [Ficha de uso en Ohara](obsidian://open?vault=Ohara&file=01%20-%20Proyectos%2FBoffMedia%2FPixelmon%20Wingull%2FApps%20de%20SmartRotom%2FSmartRotom%20%C2%B7%20Rooker.md).

Para cambiar un adjunto de combate, empieza en `CreatePostDto` y `RookerRepository`, conserva el ID numérico de Liga y revisa `BattleCard` y el visor del teléfono. Si el trino carga pero el enlace falla, separa el dato de tarjeta del resultado de Liga. Si una captura falta solo en la Vitrina, compara UUID, límite de registros, `caughtAt` y el filtro activo. [DTO](../../../apps/api/src/api/smartrotom/rooker/dto/rooker.dto.ts) · [Liga](liga.md).
