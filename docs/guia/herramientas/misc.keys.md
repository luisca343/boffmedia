# Claves de Steam

Consulta el catálogo y realiza las acciones disponibles para gestionar claves. Ficha para jugadores y colaboradores. [Catálogo](../herramientas.md).

- Identidad `misc.keys`. Entrada web `/otros/keys`. En el escritorio se abre desde Herramientas por el mismo ID. [Ruta web](<../../../apps/web/src/app/(boffmedia)/(herramientas)/otros/keys/page.tsx>) · [Registro de escritorio](../../../apps/desktop/src/tool-host.ts).
- El manifiesto exige API y BOFF_ADMIN. Para cambios en permisos revisa el filtro del hub y la autorización del endpoint.
- Para cambiar la pantalla, empieza en `KeysView` y conserva el contrato de montaje, navegación y capacidades en ambos hosts. [Componente](../../../packages/tools/misc/src/keys/KeysView.tsx) · [Manifiesto](../../../packages/tools/misc/src/tools.ts) · [Patrón compartido](../herramientas.md#añadir-o-cambiar-una-herramienta).

Implementación contrastada en `648220a9a`. Consulta [publicaciones](../despliegues.md) para la versión ofrecida en cada host.

## Diagnóstico y cambio

KeysView separa búsqueda y filtros de la carga. El manifiesto exige BOFF_ADMIN y API. Ante una entrada invisible, distingue acceso a la herramienta de una búsqueda sin coincidencias. Si cambia autorización revisa tanto el manifiesto como la respuesta de API, y conserva el ID de la entrada.

[Fuente del recorrido](<../../../packages/tools/misc/src/keys/KeysView.tsx>) · [Ficha en Ohara](obsidian://open?vault=Ohara&file=01%20-%20Proyectos%2FBoffMedia%2FDominios%2FFichas%20de%20herramientas%2FClaves%20de%20Steam.md).
