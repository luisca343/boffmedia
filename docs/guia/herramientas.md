# Herramientas de Boffmedia

¿Qué resuelve cada herramienta y dónde se cambia? Índice para jugadores y desarrolladores. Referencia `648220a9a`. [Guía](README.md) · [Comunidad](comunidad.md) · [Matriz de Windows](medicion-windows.md).

| Dominio | Herramienta | Identificador | Entrada web |
|---|---|---|---|
| battlesim | [Ficus Simulator](herramientas/pokemon.battlesim.md) | `pokemon.battlesim` | `/pokemon/battlesim` |
| battlesim | [Constructor de equipos](herramientas/pokemon.teambuilder.md) | `pokemon.teambuilder` | `/pokemon/teambuilder` |
| hytale | [Visor de semillas de Hytale](herramientas/hytale.seeds.md) | `hytale.seeds` | `/hytale/seeds` |
| minecraft | [Conversor de esquemáticos](herramientas/minecraft.schematic-compat.md) | `minecraft.schematic-compat` | `/minecraft/schematic-compat` |
| minecraft | [Visor de esquemáticos](herramientas/minecraft.schematic-viewer.md) | `minecraft.schematic-viewer` | `/minecraft/schematic-viewer` |
| minecraft | [Buscador de semillas de Minecraft](herramientas/minecraft.seeds.md) | `minecraft.seeds` | `/minecraft/seeds` |
| mhwilds | [Planificador de builds](herramientas/mhwilds.planner.md) | `mhwilds.planner` | `/mhwilds/builds/planner` |
| mhwilds | [Árbol de armas](herramientas/mhwilds.tree.md) | `mhwilds.tree` | `/mhwilds/tree` |
| mhwilds | [Bestiario](herramientas/mhwilds.bestiary.md) | `mhwilds.bestiary` | `/mhwilds/monsters` |
| mhwilds | [Catálogo de armaduras](herramientas/mhwilds.armor.md) | `mhwilds.armor` | `/mhwilds/armor` |
| mhwilds | [Lista de deseos](herramientas/mhwilds.wishlist.md) | `mhwilds.wishlist` | `/mhwilds/wishlist` |
| mewgenics | [Códice de Mewgenics](herramientas/misc.mewgenics-codex.md) | `misc.mewgenics-codex` | `/otros/mewgenics` |
| mewgenics | [Constructor de Mewgenics](herramientas/misc.mewgenics-builder.md) | `misc.mewgenics-builder` | `/otros/mewgenics/builder` |
| misc | [Sorteos](herramientas/misc.sorteos.md) | `misc.sorteos` | `/otros/sorteos` |
| misc | [Claves de Steam](herramientas/misc.keys.md) | `misc.keys` | `/otros/keys` |
| misc | [Juegos gratis de Steam](herramientas/misc.steamfree.md) | `misc.steamfree` | `/otros/steamfree` |
| misc | [Biblioteca](herramientas/misc.biblioteca.md) | `misc.biblioteca` | `/otros/biblioteca` |
| misc | [Myrient](herramientas/misc.myrient.md) | `misc.myrient` | `/otros/myrient` |
| pokemon | [Pokémon Mundo Misterioso: Exploradores del Cielo](herramientas/pokemon.pmdsky.md) | `pokemon.pmdsky` | `/pokemon/pmdsky` |
| pokemon | [TCG Pocket](herramientas/pokemon.tcgpocket.md) | `pokemon.tcgpocket` | `/pokemon/tcgpocket` |
| pokemon | [Calculadora de daño VGC](herramientas/pokemon.vgc-calc.md) | `pokemon.vgc-calc` | `/pokemon/vgc/damage-calculator` |
| pokemon | [Niveles de velocidad VGC](herramientas/pokemon.vgc-speed.md) | `pokemon.vgc-speed` | `/pokemon/vgc/speed` |
| pokemon | [Análisis del meta VGC](herramientas/pokemon.vgc-meta.md) | `pokemon.vgc-meta` | `/pokemon/vgc/meta` |
| pokemon | [Registro de partidas VGC](herramientas/pokemon.vgc-tracker.md) | `pokemon.vgc-tracker` | `/pokemon/vgc/tracker` |
| Administración | [Descargador de manga](herramientas/web.manga.md) | `web.manga` | `/admin?section=manga-downloader` |
| Administración | [Biblioteca de manga](herramientas/web.manga-library.md) | `web.manga-library` | `/admin?section=manga-library` |

Los siete manifiestos y el registro desktop dan 24 IDs compartidos con ruta web. Los dos alias antiguos de manga conducen a utilidades web del panel. El modo Showdown vive dentro de la ficha de Ficus Simulator y se monta solo en el adaptador web. Códice y constructor de Mewgenics tienen fichas separadas porque tienen ID, entrada y propósito propios. El constructor de equipos y el simulador siguen la misma regla. El Randomizer pertenece a eventos, administración y a la ficha de pack en escritorio. [Registro](../../apps/desktop/src/tool-host.ts) · [Flujo de Randomizer](arquitectura.md#dueños-de-funciones-transversales).

Los aliases de `/battlesim` y sus subrutas de juego, PvP, replays y Showdown conservan enlace al simulador. `/battlesim/calc` lleva a la calculadora VGC y `/battlesim/dex` a Pokédex de SmartRotom. Las dos rutas de galería TCG Pocket conservan entrada a colección. [Redirecciones de BattleSim](../../apps/web/src/app/battlesim) · [Ficha TCG Pocket](herramientas/pokemon.tcgpocket.md).

## Añadir o cambiar una herramienta

Define un manifiesto con ID, ruta, título, descripción, icono, layout, capacidades y componente de carga diferida. Añade mensajes es/en en el paquete. Registra el manifiesto en escritorio y monta la misma implementación desde la ruta web. Cuando una URL controla estado, monta el adaptador de navegación en el host. Un layout `document` crece con la página. En `viewport`, el host entrega `--tool-vh` y `--tool-sticky-top`. Consume esos tokens sin incorporar la altura de navegación al paquete. [Contrato del host](../../packages/tools/kit/src/host.ts) · [Registro del kit](../../packages/tools/kit/src/registry.ts) · [Contribución](../../CONTRIBUTING.md).

En [Conversor de esquemáticos](herramientas/minecraft.schematic-compat.md), el archivo entra al motor local y la salida pasa por `saveFile`. El navegador descarga y Tauri delega en runtime. Para [Claves de Steam](herramientas/misc.keys.md), el host aporta API y sesión. El filtro de roles determina visibilidad y la API controla autorización. Al tocar cualquiera de estas fronteras, revisa también el hub, los catálogos, el empaquetado de datos y los consumidores del contrato.
