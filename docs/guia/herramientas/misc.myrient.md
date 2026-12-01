# Myrient

Navega por el catálogo e inicia una descarga disponible. Ficha para jugadores y colaboradores. [Catálogo](../herramientas.md).

- Identidad `misc.myrient`. Entrada web `/otros/myrient`. En el escritorio se abre desde Herramientas por el mismo ID. [Ruta web](<../../../apps/web/src/app/(boffmedia)/(herramientas)/otros/myrient/page.tsx>) · [Registro de escritorio](../../../apps/desktop/src/tool-host.ts).
- Depende de API y de la disponibilidad de la fuente. Reutiliza el cliente de herramienta y los controles de acceso del servicio.
- Para cambiar la pantalla, empieza en `MyrientDownloader` y conserva el contrato de montaje, navegación y capacidades en ambos hosts. [Componente](../../../packages/tools/misc/src/myrient/MyrientDownloader.tsx) · [Manifiesto](../../../packages/tools/misc/src/tools.ts) · [Patrón compartido](../herramientas.md#añadir-o-cambiar-una-herramienta).

Implementación contrastada en `648220a9a`. Consulta [publicaciones](../despliegues.md) para la versión ofrecida en cada host.

## Diagnóstico y cambio

MyrientDownloader separa búsqueda de catálogo, archivos locales y progreso de streamDownloadSelected. Si falla una descarga, conserva el elemento y su estado dentro del flujo antes de cambiar la consulta. Los cambios a la respuesta de progreso afectan el panel y el cierre de la operación.

[Fuente del recorrido](<../../../packages/tools/misc/src/myrient/MyrientDownloader.tsx>) · [Ficha en Ohara](obsidian://open?vault=Ohara&file=01%20-%20Proyectos%2FBoffMedia%2FDominios%2FFichas%20de%20herramientas%2FMyrient.md).
