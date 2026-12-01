# PC antiguo

En Minecraft invoca openPC mediante el puente MCEF y vuelve al inicio. El PC con interfaz propia vive en /smartrotom/pc. [Catálogo SmartRotom](../smartrotom.md).

Ruta `/smartrotom/pcold`, adaptador `PC`. Esta entrada delega en el destino asociado. Comprueba la entrada y la disponibilidad del destino por separado. [Ruta](<../../../apps/web/src/app/smartrotom/(redirects)/pcold/page.tsx>).

Implementación en `648220a9a`.

## Alcance y mantenimiento

PCContent invoca openPC mediante MCEF y vuelve al teléfono aunque haya error. InGameOnly envuelve la acción. Si la vuelta ocurre sin que se abra el PC, abre mcefApi y el error de abrirPC. Conserva el significado del enlace heredado al cambiar el PC actual.

[Fuente](<../../../apps/web/src/app/smartrotom/(redirects)/pcold/page.tsx>) · [Ficha en Ohara](obsidian://open?vault=Ohara&file=01%20-%20Proyectos%2FBoffMedia%2FPixelmon%20Wingull%2FApps%20de%20SmartRotom%2FSmartRotom%20%C2%B7%20PC%20antiguo.md).
