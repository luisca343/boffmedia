# StarBank

Consulta saldo, cuentas, transacciones y gráficos. Enviar es un recorrido separado. [Catálogo SmartRotom](../smartrotom.md).

- Ruta canónica `/smartrotom/starbank`. App para jugadores según asignación y permisos. [Entrada](../../../apps/web/src/app/smartrotom/starbank/page.tsx).
- useStarBank y las consultas de transacciones alimentan el cuadro. Cambios de moneda, identidad o periodo afectan saldo e históricos. Símbolo de entrada o consulta `Dashboard`. [Módulo API](../../../apps/api/src/api/smartrotom/starbank).

Implementación en `648220a9a`. Consulta el [flujo de asignaciones](../smartrotom.md) para investigar disponibilidad y el [dossier](../wingull.md) para contexto de Wingull.

## Recorrido de mantenimiento

useStarBank elige la cuenta inicial desde la preferencia guardada y conserva la selección mientras siga en la lista actual. Transfer cruza StarbankController, StarbankTransactionService y escritura transaccional del repositorio. Si cambia la selección al recargar, parte de useStarBank y getValidAccountId. Si falta una transferencia, compara cuenta, respuesta y filas antes de tocar caché. Para añadir un movimiento, reutiliza el contrato transaccional y revisa panel, histórico y consumidores de transferencias.

[Entrada del cambio](../../../apps/web/src/app/smartrotom/starbank/_hooks/useStarBank.ts) · [Contrato o consumidor](../../../apps/api/src/api/smartrotom/starbank/services/starbank-transaction.service.ts) · [Fuente complementaria](../../../apps/api/src/api/smartrotom/starbank/repositories/starbank-transaction.repository.ts) · [Ficha en Ohara](obsidian://open?vault=Ohara&file=01%20-%20Proyectos%2FBoffMedia%2FPixelmon%20Wingull%2FApps%20de%20SmartRotom%2FSmartRotom%20%C2%B7%20StarBank.md).
