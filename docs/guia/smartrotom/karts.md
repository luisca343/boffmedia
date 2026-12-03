# Karts

La pantalla conserva un encabezado de Karts. [Catálogo SmartRotom](../smartrotom.md).

- Ruta canónica `/smartrotom/karts`. Entrada conservada en código para mantenimiento. [Entrada](../../../apps/web/src/app/smartrotom/karts/page.tsx).
- Stub de interfaz oculto por defecto por construcción pendiente. El módulo API tiene rutas de carrera y ranking. La disponibilidad desplegada necesita evidencia. Símbolo de entrada o consulta `Karts`. [Módulo API](../../../apps/api/src/api/smartrotom/karts). [Regla de visibilidad](../../../apps/web/src/app/smartrotom/_config/hidden-apps.ts).

Implementación en `648220a9a`. Consulta el [flujo de asignaciones](../smartrotom.md) para investigar disponibilidad y el [dossier](../wingull.md) para contexto de Wingull.

## Alcance y mantenimiento

Karts está marcado pending-build. El controlador API declara carrera, ranking y estadísticas. Un cambio de pantalla requiere enlazar los datos al estado de jugador y revisar esos contratos antes de quitar la redirección.

[Fuente](<../../../apps/web/src/app/smartrotom/_config/hidden-apps.ts>) · [Ficha en Ohara](obsidian://open?vault=Ohara&file=01%20-%20Proyectos%2FBoffMedia%2FPixelmon%20Wingull%2FApps%20de%20SmartRotom%2FSmartRotom%20%C2%B7%20Karts.md).
