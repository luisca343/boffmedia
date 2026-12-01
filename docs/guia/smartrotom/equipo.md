# Equipo

La ruta conserva el encabezado de una pantalla de equipo. [Catálogo SmartRotom](../smartrotom.md).

- Ruta canónica `/smartrotom/equipo`. Entrada conservada en código para mantenimiento. [Entrada](../../../apps/web/src/app/smartrotom/equipo/page.tsx).
- Stub archivado y oculto por defecto. PC mantiene su propio flujo de cajas y comparación. Símbolo de entrada o consulta `Equipo`. [Regla de visibilidad](../../../apps/web/src/app/smartrotom/_config/hidden-apps.ts).

Implementación en `648220a9a`. Consulta el [flujo de asignaciones](../smartrotom.md) para investigar disponibilidad y el [dossier](../wingull.md) para contexto de Wingull.

## Alcance y mantenimiento

Equipo comprueba isAppHidden y conserva un encabezado al habilitarse. No hay edición de equipo en esa pantalla. Si cambia el alcance, distingue el equipo activo de las cajas o del constructor competitivo y conserva los IDs de las entradas existentes.

[Fuente](<../../../apps/web/src/app/smartrotom/_config/hidden-apps.ts>) · [Ficha en Ohara](obsidian://open?vault=Ohara&file=01%20-%20Proyectos%2FBoffMedia%2FPixelmon%20Wingull%2FApps%20de%20SmartRotom%2FSmartRotom%20%C2%B7%20Equipo.md).
