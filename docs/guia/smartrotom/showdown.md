# Showdown

Abre el destino configurado por NEXT_PUBLIC_SHOWDOWN_URL mediante WebExterna. El relay competitivo es una capacidad del adaptador web de Ficus Simulator. [Catálogo SmartRotom](../smartrotom.md).

Ruta `/smartrotom/showdown`, adaptador `Showdown`. Esta entrada delega en el destino asociado. Comprueba la entrada y la disponibilidad del destino por separado. [Ruta](<../../../apps/web/src/app/smartrotom/(redirects)/showdown/page.tsx>).

Implementación en `648220a9a`.

## Alcance y mantenimiento

Showdown monta WebExterna con NEXT_PUBLIC_SHOWDOWN_URL. Observa el valor público y la respuesta del iframe antes de investigar el relay de Ficus Simulator. Un cambio de destino se hace en la configuración de esta ruta, con el contenedor compartido intacto.

[Fuente](<../../../apps/web/src/app/smartrotom/(redirects)/showdown/page.tsx>) · [Ficha en Ohara](obsidian://open?vault=Ohara&file=01%20-%20Proyectos%2FBoffMedia%2FPixelmon%20Wingull%2FApps%20de%20SmartRotom%2FSmartRotom%20%C2%B7%20Showdown.md).
