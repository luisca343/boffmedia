# Biblioteca

Explora el catálogo y abre un recurso publicado. Ficha para jugadores y colaboradores. [Catálogo](../herramientas.md).

- Identidad `misc.biblioteca`. Entrada web `/otros/biblioteca`. En el escritorio se abre desde Herramientas por el mismo ID. [Ruta web](<../../../apps/web/src/app/(boffmedia)/(herramientas)/otros/biblioteca/page.tsx>) · [Registro de escritorio](../../../apps/desktop/src/tool-host.ts).
- El catálogo usa API. apiUrl resuelve el origen de descarga y openUrl abre el enlace desde el host. Revisa permisos antes de exponer un recurso.
- Para cambiar la pantalla, empieza en `BibliotecaView` y conserva el contrato de montaje, navegación y capacidades en ambos hosts. [Componente](../../../packages/tools/misc/src/biblioteca/BibliotecaView.tsx) · [Manifiesto](../../../packages/tools/misc/src/tools.ts) · [Patrón compartido](../herramientas.md#añadir-o-cambiar-una-herramienta).

Implementación contrastada en `648220a9a`. Consulta [publicaciones](../despliegues.md) para la versión ofrecida en cada host.

## Diagnóstico y cambio

BibliotecaView usa useBiblioteca para filtros y búsqueda. El host aporta apiUrl y openUrl para entregar el recurso. Si la fila existe y falla abrir, comprueba origen de descarga y apertura del host antes de depurar el filtro. Si cambia el catálogo conserva identidad por consola y filtros de región.

[Fuente del recorrido](<../../../packages/tools/misc/src/biblioteca/useBiblioteca.ts>) · [Ficha en Ohara](obsidian://open?vault=Ohara&file=01%20-%20Proyectos%2FBoffMedia%2FDominios%2FFichas%20de%20herramientas%2FBiblioteca.md).
