# Taxi

Selecciona destino y consulta el viaje y su coste antes de confirmarlo si tienes acceso. [Catálogo SmartRotom](../smartrotom.md).

- Ruta canónica `/smartrotom/taxi`. App para jugadores según asignación y permisos. [Entrada](../../../apps/web/src/app/smartrotom/taxi/page.tsx).
- El cliente combina sesión Boffmedia, UUID de jugador y consultas. Contrasta disponibilidad y transacción con el módulo Taxi. Símbolo de entrada o consulta `TaxiPage`. [Módulo API](../../../apps/api/src/api/smartrotom/taxi).

Implementación en `648220a9a`. Consulta el [flujo de asignaciones](../smartrotom.md) para investigar disponibilidad y el [dossier](../wingull.md) para contexto de Wingull.

## Comportamiento y mantenimiento

useTaxiConfig y useStops cargan configuración y destinos. useLedger se habilita por UUID y tiene vigencia corta. Para cambiar una tarifa revisa configuración, cálculo mostrado y contrato del viaje. Si falla solo la lectura de saldo, distingue la consulta de useLedger de la lista de destinos.

[Fuente del recorrido](../../../apps/web/src/app/smartrotom/taxi/_hooks/queries.ts) · [Ficha en Ohara](obsidian://open?vault=Ohara&file=01%20-%20Proyectos%2FBoffMedia%2FPixelmon%20Wingull%2FApps%20de%20SmartRotom%2FSmartRotom%20%C2%B7%20Taxi.md).
