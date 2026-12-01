# Misiones

Filtra el tablón y abre una misión para consultar progreso. Bitácora, mapa, mazmorra, mochila y trama tienen secciones propias. [Catálogo SmartRotom](../smartrotom.md).

- Ruta canónica `/smartrotom/misiones`. App para jugadores según asignación y permisos. [Entrada](../../../apps/web/src/app/smartrotom/misiones/page.tsx).
- useBoard alimenta el tablón desde la capa de consultas. Reutiliza la presentación de estados y la advertencia de datos desactualizados. Símbolo de entrada o consulta `TablonPage`. [Módulo API](../../../apps/api/src/api/smartrotom/misiones).

Implementación en `648220a9a`. Consulta el [flujo de asignaciones](../smartrotom.md) para investigar disponibilidad y el [dossier](../wingull.md) para contexto de Wingull.

## Recorrido de mantenimiento

BoardState guarda el ID destacado en localStorage y vuelve a la primera misión ACTIVE si la fijada deja de estar activa. useQuestSystem separa datos del catálogo y progreso asociado al jugador. Para añadir un estado, revisa normalizeStatus, el filtro y la condición que reconcilia el destacado. Si la misma misión tiene progreso diferente en web y juego, comprueba identidad y respuesta de getQuestsForUser. Si cambia solo la carta destacada, lee BoardState antes de investigar sincronización del juego.

[Entrada del cambio](../../../apps/web/src/app/smartrotom/misiones/_hooks/useBoard.tsx) · [Contrato o consumidor](../../../apps/web/src/app/smartrotom/misiones/_hooks/queries.ts) · [Fuente complementaria](../../../apps/api/src/api/smartrotom/misiones/misiones.controller.ts) · [Ficha en Ohara](obsidian://open?vault=Ohara&file=01%20-%20Proyectos%2FBoffMedia%2FPixelmon%20Wingull%2FApps%20de%20SmartRotom%2FSmartRotom%20%C2%B7%20Misiones.md).
