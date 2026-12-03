# Ficus Simulator

Elige formato, equipo y modo de juego. El combate produce un protocolo que puede reproducirse desde el visor. Ficha para jugadores y colaboradores. [Catálogo](../herramientas.md).

- Identidad `pokemon.battlesim`. Entrada web `/pokemon/battlesim`. En el escritorio se abre desde Herramientas por el mismo ID. [Ruta web](<../../../apps/web/src/app/(boffmedia)/(herramientas)/pokemon/battlesim/page.tsx>) · [Registro de escritorio](../../../apps/desktop/src/tool-host.ts).
- El host presta almacenamiento. El juego conectado pide ticket y red. El relay Showdown pertenece a la web.
- Para cambiar la pantalla, empieza en `BsimRoot` y conserva el contrato de montaje, navegación y capacidades en ambos hosts. [Componente](../../../packages/tools/battlesim/src/BsimRoot.tsx) · [Manifiesto](../../../packages/tools/battlesim/src/tools.ts) · [Patrón compartido](../herramientas.md#añadir-o-cambiar-una-herramienta).

Implementación contrastada en `648220a9a`. Consulta [publicaciones](../despliegues.md) para la versión ofrecida en cada host.

[Ficha de producto](../ficus-simulator.md).
