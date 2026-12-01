# PC

Selecciona caja o Pokémon, compara ejemplares y mueve los disponibles cuando el contexto lo permite. [Catálogo SmartRotom](../smartrotom.md).

- Ruta canónica `/smartrotom/pc`. App para jugadores según asignación y permisos. [Entrada](../../../apps/web/src/app/smartrotom/pc/page.tsx).
- El cliente combina consultas de PC, estado de UI y cola de movimientos. Si cambia la ubicación o la confirmación de movimiento, revisa el backend y el arrastre masivo. Símbolo de entrada o consulta `PCPage`. [Módulo API](../../../apps/api/src/api/smartrotom/pc).

Implementación en `648220a9a`. Consulta el [flujo de asignaciones](../smartrotom.md) para investigar disponibilidad y el [dossier](../wingull.md) para contexto de Wingull.

## Recorrido de mantenimiento

useMoveQueue ejecuta movimientos de uno en uno. El plan presupone que cada intercambio anterior ya quedó aplicado. Ante cancelación o error, se detiene y conserva el avance; volver a ejecutar un plan antiguo puede partir de posiciones incorrectas. Para añadir un modo de ordenar, modifica primero el plan puro, conserva el significado de origen y destino y reutiliza la cola. Ante una caja parcialmente ordenada, observa el contador y la lectura actual del tablero antes de revisar la última mutación.

[Entrada del cambio](../../../apps/web/src/app/smartrotom/pc/_hooks/useMoveQueue.ts) · [Contrato o consumidor](../../../apps/web/src/app/smartrotom/pc/_utils/movePlan.ts) · [Fuente complementaria](../../../apps/web/src/app/smartrotom/pc/_hooks/queries.ts) · [Ficha en Ohara](obsidian://open?vault=Ohara&file=01%20-%20Proyectos%2FBoffMedia%2FPixelmon%20Wingull%2FApps%20de%20SmartRotom%2FSmartRotom%20%C2%B7%20PC.md).
