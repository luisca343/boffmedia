# Sorteos

Prepara participantes, ejecuta el sorteo y exporta el resultado cuando corresponda. Ficha para jugadores y colaboradores. [Catálogo](../herramientas.md).

- Identidad `misc.sorteos`. Entrada web `/otros/sorteos`. En el escritorio se abre desde Herramientas por el mismo ID. [Ruta web](<../../../apps/web/src/app/(boffmedia)/(herramientas)/otros/sorteos/page.tsx>) · [Registro de escritorio](../../../apps/desktop/src/tool-host.ts).
- Usa storage y saveFile del host. La configuración y el resultado del sorteo se manejan en el cliente.
- Para cambiar la pantalla, empieza en `SorteosView` y conserva el contrato de montaje, navegación y capacidades en ambos hosts. [Componente](../../../packages/tools/misc/src/sorteos/SorteosView.tsx) · [Manifiesto](../../../packages/tools/misc/src/tools.ts) · [Patrón compartido](../herramientas.md#añadir-o-cambiar-una-herramienta).

Implementación contrastada en `648220a9a`. Consulta [publicaciones](../despliegues.md) para la versión ofrecida en cada host.

## Diagnóstico y cambio

SorteosView mantiene confirmaciones distintas para participantes e histórico y delega reglas en useSorteos. Al cambiar el flujo de limpieza conserva la diferencia entre ambas operaciones. Si el resultado está en pantalla pero falla guardarlo, investiga saveFile antes de repetir el sorteo.

[Fuente del recorrido](<../../../packages/tools/misc/src/sorteos/SorteosView.tsx>) · [Ficha en Ohara](obsidian://open?vault=Ohara&file=01%20-%20Proyectos%2FBoffMedia%2FDominios%2FFichas%20de%20herramientas%2FSorteos.md).
