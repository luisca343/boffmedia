# Pokémon Mundo Misterioso: Exploradores del Cielo

Consulta los datos de referencia del juego desde la pantalla de búsqueda. Ficha para jugadores y colaboradores. [Catálogo](../herramientas.md).

- Identidad `pokemon.pmdsky`. Entrada web `/pokemon/pmdsky`. En el escritorio se abre desde Herramientas por el mismo ID. [Ruta web](<../../../apps/web/src/app/(boffmedia)/(herramientas)/pokemon/pmdsky/page.tsx>) · [Registro de escritorio](../../../apps/desktop/src/tool-host.ts).
- El manifiesto declara cero capacidades requeridas. Revisa la fuente de consulta del paquete al actualizar el catálogo.
- Para cambiar la pantalla, empieza en `PmdSkyView` y conserva el contrato de montaje, navegación y capacidades en ambos hosts. [Componente](../../../packages/tools/pokemon/src/pmdsky/PmdSkyView.tsx) · [Manifiesto](../../../packages/tools/pokemon/src/tools.ts) · [Patrón compartido](../herramientas.md#añadir-o-cambiar-una-herramienta).

Implementación contrastada en `648220a9a`. Consulta [publicaciones](../despliegues.md) para la versión ofrecida en cada host.

## Diagnóstico y cambio

PmdSkyView separa los índices de búsqueda y recibe callbacks opcionales para copiar o hidratar enlaces. Conserva ese contrato al cambiar navegación. Si un enlace compartido pierde la selección, revisa hidratación antes que el resultado de búsqueda.

[Fuente del recorrido](<../../../packages/tools/pokemon/src/pmdsky/PmdSkyView.tsx>) · [Ficha en Ohara](obsidian://open?vault=Ohara&file=01%20-%20Proyectos%2FBoffMedia%2FDominios%2FFichas%20de%20herramientas%2FPok%C3%A9mon%20Mundo%20Misterioso%20%C2%B7%20Exploradores%20del%20Cielo.md).
