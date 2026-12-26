# Gobierno de Teras

Gestiona zonas, parcelas, expedientes y otros servicios públicos del juego. Selecciona área y registro para consultar o modificar su estado. [Catálogo SmartRotom](../smartrotom.md).

- Ruta canónica `/smartrotom/gobierno`. Acceso de staff. [Entrada](../../../apps/web/src/app/smartrotom/gobierno/page.tsx).
- El layout aplica el control de acceso de Gobierno y la API autoriza cada operación. Urbanismo y Administración son secciones. La interfaz de Administración exige `WINGULL2_ADMIN` o `BOFF_ADMIN` e incluye apps de jugador, megafonía, notificaciones y señalización. Símbolo de entrada o consulta `InicioPage`. [Módulo API](../../../apps/api/src/api/smartrotom/gobierno).
- `WINGULL2_ADMIN` es un rol de la web. El grupo `wingull2_admin` de LuckPerms se llama igual, pero es otra cosa: tener uno no da el otro y ninguna sincronización debe copiarlos.

Implementación en `648220a9a`. Consulta el [flujo de asignaciones](../smartrotom.md) para investigar disponibilidad y el [dossier](../wingull.md) para contexto de Wingull.

## Recorrido de mantenimiento

useOfficer deriva rango del rol compartido, elige el rango más alto y permite abrir por rol de Gobierno, rango o administración. AdminLayout requiere WINGULL2_ADMIN o BOFF_ADMIN. Las operaciones de escritura de Urbanismo tienen guards declarados en UrbanismoController; no deduzcas autorización del mero render. Si se añade un rango, revisa roles compartidos, useOfficer y los decorators de cada ruta. Ante un rechazo, distingue la redirección de UI del error del endpoint y anota la operación concreta.

[Entrada del cambio](../../../apps/web/src/app/smartrotom/gobierno/_hooks/useOfficer.ts) · [Contrato o consumidor](../../../apps/web/src/app/smartrotom/gobierno/admin/layout.tsx) · [Fuente complementaria](../../../apps/api/src/api/smartrotom/gobierno/urbanismo/urbanismo.controller.ts) · [Ficha en Ohara](obsidian://open?vault=Ohara&file=01%20-%20Proyectos%2FBoffMedia%2FPixelmon%20Wingull%2FApps%20de%20SmartRotom%2FSmartRotom%20%C2%B7%20Gobierno%20de%20Teras.md).
