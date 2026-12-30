# Gobierno de Teras

Gestiona zonas, parcelas, expedientes y otros servicios públicos del juego. Selecciona área y registro para consultar o modificar su estado. [Catálogo SmartRotom](../smartrotom.md).

- Ruta canónica `/smartrotom/gobierno`. Acceso de staff. [Entrada](../../../apps/web/src/app/smartrotom/gobierno/page.tsx).
- El layout aplica el control de acceso de Gobierno y la API autoriza cada operación. Urbanismo y Administración son secciones. La interfaz de Administración exige `WINGULL2_ADMIN` o `BOFF_ADMIN` e incluye apps de jugador, megafonía, notificaciones y señalización. Símbolo de entrada o consulta `InicioPage`. [Módulo API](../../../apps/api/src/api/smartrotom/gobierno).
- `WINGULL2_ADMIN` es un rol de la web. El grupo `wingull2_admin` de LuckPerms se llama igual, pero es otra cosa: tener uno no da el otro y ninguna sincronización debe copiarlos.

## Oficios

**Despacho → Población → Oficios** permite dar y quitar Mecánico (`WINGULL2_MECANICO`), Gruista (`WINGULL2_GRUISTA`) y Conductor de autobús (`WINGULL2_CONDUCTOR_AUTOBUS`). Una persona puede tener varios. La tabla `rotom_gobierno_oficios` decide y el grupo de LuckPerms del mismo nombre, en minúsculas, la sigue.

Antes de habilitar los servicios, comprobar los grupos `wingull2_gruista` y `wingull2_conductor_autobus` y sus miembros. La primera sincronización importa las pertenencias existentes. Actualizar conjuntamente API, web y Teras antes de conceder los nuevos oficios. Si falta un grupo, su cambio queda pendiente. El reparto básico es libre.

- Dar o quitar guarda el cambio y avisa al servidor con `POST /oficios` de Teras. Si no responde, la fila queda en espera y se aplica sola.
- Teras compara su lista con `POST poblacion/oficios/servidor` al arrancar, al entrar alguien y cada cinco minutos. La primera vez se incorpora a quien ya tenía el grupo, y queda en Auditoría. Después, quien se añada a mano en LuckPerms se retira.
- Para otro oficio: añádelo a `oficios.ts` en `packages/shared`, a `oficios.constants.ts` en la API, a `Oficio.java` en Teras y a los textos `poblacion.oficios.trades`. Crea antes su grupo en LuckPerms.
- Necesita `WINGULL_API_TOKEN` igual que `httpToken` y `TERAS_API_TOKEN` igual que `apiToken`. Sin ellos no se aplica nada.

Implementación en `648220a9a`. Consulta el [flujo de asignaciones](../smartrotom.md) para investigar disponibilidad y el [dossier](../wingull.md) para contexto de Wingull.

## Recorrido de mantenimiento

useOfficer deriva rango del rol compartido, elige el rango más alto y permite abrir por rol de Gobierno, rango o administración. AdminLayout requiere WINGULL2_ADMIN o BOFF_ADMIN. Las operaciones de escritura de Urbanismo tienen guards declarados en UrbanismoController; no deduzcas autorización del mero render. Si se añade un rango, revisa roles compartidos, useOfficer y los decorators de cada ruta. Ante un rechazo, distingue la redirección de UI del error del endpoint y anota la operación concreta.

[Entrada del cambio](../../../apps/web/src/app/smartrotom/gobierno/_hooks/useOfficer.ts) · [Contrato o consumidor](../../../apps/web/src/app/smartrotom/gobierno/admin/layout.tsx) · [Fuente complementaria](../../../apps/api/src/api/smartrotom/gobierno/urbanismo/urbanismo.controller.ts) · [Ficha en Ohara](obsidian://open?vault=Ohara&file=01%20-%20Proyectos%2FBoffMedia%2FPixelmon%20Wingull%2FApps%20de%20SmartRotom%2FSmartRotom%20%C2%B7%20Gobierno%20de%20Teras.md).
