# Mina

Consulta energía, juega, revisa recompensas o consulta el ranking. [Catálogo SmartRotom](../smartrotom.md).

- Ruta canónica `/smartrotom/mina`. App para jugadores según asignación y permisos. [Entrada](../../../apps/web/src/app/smartrotom/mina/page.tsx).
- La API de Mina conserva el estado y las reclamaciones. Distingue visualizar un premio de haberlo reclamado. Símbolo de entrada o consulta `Mina`. [Módulo API](../../../apps/api/src/api/smartrotom/mine).

Implementación en `648220a9a`. Consulta el [flujo de asignaciones](../smartrotom.md) para investigar disponibilidad y el [dossier](../wingull.md) para contexto de Wingull.

## Comportamiento y mantenimiento

La entrada Mina monta BarraEnergia y enlaza pantallas de juego, historial, drops, ranking y reclamación. La API tiene contrato propio. Al cambiar un premio, verifica por separado el resultado y el trámite de reclamación. Si falta el premio, identifica cuál de las dos pantallas dejó de actualizarse.

[Fuente del recorrido](../../../apps/web/src/app/smartrotom/mina/_components/BarraEnergia.tsx) · [Ficha en Ohara](obsidian://open?vault=Ohara&file=01%20-%20Proyectos%2FBoffMedia%2FPixelmon%20Wingull%2FApps%20de%20SmartRotom%2FSmartRotom%20%C2%B7%20Mina.md).
