# Árbol de armas

Selecciona una familia de armas y sigue mejoras y ramas. Ficha para jugadores y colaboradores. [Catálogo](../herramientas.md).

- Identidad `mhwilds.tree`. Entrada web `/mhwilds/tree`. En el escritorio se abre desde Herramientas por el mismo ID. [Ruta web](<../../../apps/web/src/app/(boffmedia)/(herramientas)/mhwilds/tree/page.tsx>) · [Registro de escritorio](../../../apps/desktop/src/tool-host.ts).
- Lee el pack MH Wilds. Contrasta IDs, nodos y relaciones en la fuente de datos al cambiar una rama.
- Para cambiar la pantalla, empieza en `WeaponTreeView` y conserva el contrato de montaje, navegación y capacidades en ambos hosts. [Componente](../../../packages/tools/mhwilds/src/tree/WeaponTreeView.tsx) · [Manifiesto](../../../packages/tools/mhwilds/src/tools.ts) · [Patrón compartido](../herramientas.md#añadir-o-cambiar-una-herramienta).

Implementación contrastada en `648220a9a`. Consulta [publicaciones](../despliegues.md) para la versión ofrecida en cada host.

## Diagnóstico y cambio

WeaponTreeView calcula ocurrencias de nodos con su rama y posición. Guarda marcas locales de propiedad. Al cambiar la representación distingue el arma y su aparición en un camino. Si se pierde una marca después de cambiar de navegador, revisa el almacenamiento local antes de la API.

[Fuente del recorrido](<../../../packages/tools/mhwilds/src/tree/WeaponTreeView.tsx>) · [Ficha en Ohara](obsidian://open?vault=Ohara&file=01%20-%20Proyectos%2FBoffMedia%2FDominios%2FFichas%20de%20herramientas%2F%C3%81rbol%20de%20armas.md).
