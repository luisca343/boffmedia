# MewTube

Explora vídeos, canales e historial desde las rutas de la app. [Catálogo SmartRotom](../smartrotom.md).

- Ruta canónica `/smartrotom/mewtube`. App para jugadores según asignación y permisos. [Entrada](../../../apps/web/src/app/smartrotom/mewtube/page.tsx).
- El servicio de vídeo y el de historial están en _services. Los catálogos dependen de disponibilidad de red. Símbolo de entrada o consulta `MewtubePage`.

Implementación en `648220a9a`. Consulta el [flujo de asignaciones](../smartrotom.md) para investigar disponibilidad y el [dossier](../wingull.md) para contexto de Wingull.

## Comportamiento y mantenimiento

Home es la entrada y historyService guarda historial en localStorage. Si la lista de vídeos funciona pero Historial está vacío, comprueba el almacenamiento del host antes del servicio de vídeo. Para cambiar la forma del historial, conserva la lectura de entradas guardadas.

[Fuente del recorrido](../../../apps/web/src/app/smartrotom/mewtube/_services/historyService.ts) · [Ficha en Ohara](obsidian://open?vault=Ohara&file=01%20-%20Proyectos%2FBoffMedia%2FPixelmon%20Wingull%2FApps%20de%20SmartRotom%2FSmartRotom%20%C2%B7%20MewTube.md).
