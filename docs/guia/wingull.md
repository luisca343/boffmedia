# Wingull 1.21.1 y su recorrido histórico

[Entrada](README.md) · [Inventario](ecosistema.md) · [Evidencia de despliegue](despliegues.md)

Wingull es el proyecto central de la comunidad. En el histórico, Minecraft 1.16.5 integraba el teléfono SmartRotom mediante MCEF y el plugin Wungill. En la migración, los proyectos Teras, Rústico y Fureniku’s Roads apuntan a Minecraft 1.21.1 y NeoForge. El manifiesto de temporada y el build en servicio quedan pendientes del registro operativo.

¿Qué parte abro para jugar o para hacer un cambio? El jugador entra al servidor según las instrucciones de su temporada y usa el [catálogo del teléfono](smartrotom.md) para localizar Pokédex, misiones, Liga y servicios. Las comarcas forman parte del mundo y del contexto de sus temporadas. Consulta la historia y los mapas originales en Ohara. Cada temporada necesita su propio registro de comarcas y de mods activos. Para un cambio de pantalla abre Boffmedia. Para eventos del juego o contenido de mundo abre el repositorio del mod correspondiente.

## Módulos de la migración

Referencias locales comprobadas el 26-11-2026 mediante Git. Boffmedia `648220a9abe81b30067f89c6f78befd404bc2e1f`, Teras `cf9719738505e0fe492868501df2c695b341b83a`, Rústico `9408c8589aeebfea3cf90a95a51f552ec10bcd48`, Roads `3e1e13d5ae507cd2136bfc89de321335f2237710`. Los casos citados describen el comportamiento previsto.

| Proyecto | Punto de entrada y patrón | Prueba y diagnóstico |
|---|---|---|
| Teras `cf97197` | Bajo `src/main/java/es/boffmedia/teras`, `dex/DexBridge` habilita `dex/pixelmon/PixelmonDexSync` cuando Pixelmon está cargado. El listener reúne datos del jugador, y `util/net/SmartRotomService.registerPokedex` construye la solicitud y envía el registro. | `src/test/java/es/boffmedia/teras/util/net/PokedexRegistrationBodyTest.java` fija la forma JSON. Si falta el dato, comprueba el evento, las especies/formas emitidas, identidad, servidor, respuesta y persistencia antes de revisar la UI. |
| Rústico `9408c85` | En `src/main/java/rustic/common/world`, `ModFeatures.TERRACED_GROVE` registra `TerraceFeature`, que planifica terrazas a partir de pendientes reales. | `TerraceGameTests.aGroveStepsARealSlopeInRiserBands` verifica las bandas y `aGroveDoesNotAppearOnFlatGround` comprueba la exclusión. Si el terreno difiere, revisa primero la configuración y el plan de columnas. |
| Fureniku’s Roads `3e1e13d` | Bajo `src/main/java/com/silvaniastudios/roads`, `registries/PaintGunItemRegistry` registra la herramienta y `items/PaintGun` aplica la selección y consume pintura. | `gametest/ToolTests.gun_places_its_selection_and_spends_paint` verifica colocación y gasto. Comprueba selección, estado inicial de la pistola, bloque y cantidad posterior. |

## Qué llega a SmartRotom

El camino en código para **Teras** es `PixelmonDexSync.onPokedexChanged` → `SmartRotomService.registerPokedex` → `POST /smartrotom/pokemon/register` → [`PokemonController.registerPokemon`](../../apps/api/src/api/smartrotom/pokemon/pokemon.controller.ts). El listener traduce el estado de Pixelmon a visto o capturado y el servicio construye el registro por UUID Minecraft. En API, `PokedexManagementService.registerPokemon` resuelve la identidad de especie, forma y paleta, y emite captura cuando procede. En web [`useVitrina`](../../apps/web/src/app/smartrotom/rooker/_hooks/useVitrina.ts) pide el registro mediante [`PokemonService.getPokedexRegistries`](../../apps/web/src/services/api/smartrotom/pokemonService.ts). Filtra capturas por `caughtAt`, rellena forma y paleta por defecto y deriva shiny de la paleta. La Vitrina presenta datos del registro de Pokédex. Los 41 casos de la [suite del controlador](../../apps/api/src/api/smartrotom/pokemon/pokemon.controller.integration.spec.ts) pertenecen a la revisión histórica. [Gestión de registros](../../apps/api/src/api/smartrotom/pokemon/services/pokedex-management.service.ts).

```mermaid
flowchart LR
    MOD["Teras · evento de Pixelmon"] -->|registra por UUID| A["API · Pokédex"]
    A -->|conserva especie, forma y captura| DB["Registro Pokédex"]
    DB -->|sirve registros| P["Pokédex"]
    DB -->|alimenta capturas| V["Vitrina de Rooker"]
```

Si falta una captura, localiza primero el evento y el cuerpo del mod. A continuación, confirma entorno, UUID, estado y fila del registro. Si el registro existe y falta en la Vitrina, revisa `caughtAt`, paleta y estado de la consulta. Para ampliar **Rústico**, sigue el registro `TERRACED_GROVE` hasta `TerraceFeature.place` y `plan`. El plan decide si la pendiente permite terrazas y qué columnas se transforman. Para ampliar **Roads**, sigue `PaintGunItemRegistry` hasta `PaintGun.useOn` y `selectedPaint`. La herramienta retiene selección y cantidades en `PaintGunData`. Colocación y consumo deben seguir el resultado de la colocación del `BlockItem` elegido. Para recuperar una de estas fuentes, ejecuta `git show <SHA>:<ruta>` en el clon del mod con la referencia de la tabla.

## Qué pertenece a cada etapa

```mermaid
flowchart TD
    W["Pixelmon Wingull"] -->|tiene un recorrido histórico| H["Minecraft 1.16.5 · Wungill y MCEF"]
    W -->|tiene una migración con repos propios| M["Minecraft 1.21.1 · NeoForge"]
    H -->|integra el teléfono| S["SmartRotom"]
    M -->|lleva registros vía Teras| S
    M -->|amplía mundo y construcción| R["Rústico y Roads"]
```

Los dos esquemas históricos de Ohara conservan el contexto de la versión anterior. Este mapa relaciona las referencias de cada etapa. El [registro](despliegues.md) recoge la evidencia de la versión servida y las comarcas activas cuando el operador la aporte.

## Distinguir una incidencia de terreno y una de juego

- **Teras.** Si se ve la animación de la Pokédex pero falta el progreso, sigue la escritura por UUID y las dos lecturas. `DexBridge` elige el listener del motor y `PixelmonDexSync` escucha en el bus de Pixelmon. El cuerpo de `registerPokedex` conserva la identidad de especie, forma y paleta. La ficha técnica de Pokédex explica cuándo la animación, el estado agregado y la Vitrina pueden divergir. [Pokédex](smartrotom/pokedex.md#por-qué-falta-una-captura).
- **Rústico.** Si se buscaba un bancal en una ladera y no se generó, separa densidad, bioma y viabilidad del plan en `TerraceFeature.place`. `plan` mide, suaviza y agrupa alturas antes de escribir el mundo. Prueba el bioma de cada columna. El filtro de la feature al origen deja sin decidir las columnas de una ladera que cruza biomas. Para cambiar la forma de la terraza conserva la separación entre cálculo del plan y `paint`. `TerraceGameTests` especifica pendiente y terreno plano.
- **Roads.** Si una marca no se pinta, observa selección, pintura disponible, cara clicada y si el bloque puede reemplazarse. `PaintGun.useOn` cobra solo cuando el bloque llega a colocarse, en el servidor y fuera de creativo. Al agacharse aplica reglas adicionales de apilado. Para cambiar el coste o destino, conserva colocación antes de gasto y revisa `PaintGunData` y `ToolTests`.

Estos recorridos se contrastaron con los SHAs de los mods indicados arriba. Un resultado de mundo también depende de la compilación, configuración y chunks de la temporada que opera Wingull.

## Plugin histórico y almacenamiento

- **Wungill** está en el clon local facilitado por Luisca. La rama `main` apunta a `8dae1f88149c86b6b33d457e86bdc82d2c81e909`. `pom.xml` declara `wungill` `1.0-BETA-6` y referencias Spigot/Pixelmon 1.16.5. `src/main/resources/plugin.yml` y `src/main/java/lizardon/es/wungill/Wungill.java` son entradas del plugin. El [cliente MCEF](../../apps/web/src/services/mcef) pertenece a este recorrido histórico.
- **`laboon/`** es un directorio operativo ignorado en Boffmedia. Se observaron directorios de blobs de packs, builds CEF, releases, fuentes de herramientas y copias. [`laboonPath`](../../apps/api/src/config/paths.ts) resuelve el punto de montaje usado por API. El [servicio de descargas](../../apps/api/src/api/packs/packs-downloads.service.ts) usa `pack-blobs` y el [servicio de actualizaciones](../../apps/api/src/api/desktop-updates/desktop-updates.service.ts) usa `desktop-releases`.
- **`public/`** es el árbol local de recursos de lectura. En el checkout Windows, `apps/web/public` apunta al `public/` raíz. El backend dispone de [`publicPath`](../../apps/api/src/config/paths.ts) y `PUBLIC_ROOT`. Para un recurso ausente, comprueba el consumidor, el montaje y el subdirectorio esperado. La presencia de un archivo local solo acredita esa copia.
- **Dondozo** identifica el panel Pterodactyl en Docker, alojado en Hetzner según Luisca. La temporada desplegada y su manifiesto se registrarán con evidencia del operador.
