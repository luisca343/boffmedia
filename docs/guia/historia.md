# Boffmedia, su historia y sus decisiones

¿Cómo presento Boffmedia a una amistad o a alguien que empieza a colaborar? Boffmedia reúne los proyectos de videojuegos de Luis y su círculo para crear comunidad. Wingull es el proyecto central. La plataforma también ofrece herramientas, juegos, torneos, sorteos, premios y conversación comunitaria. El [atlas](ecosistema.md) desglosa tamaño, dependencias, actividad y datos que faltan. [Volver a la guía](README.md).

| Nombre | Significado y límites |
|---|---|
| Boffmedia | Plataforma y comunidad. `boffmedia` identifica el monorepo. |
| Wingull | Proyecto Pixelmon. Sus comarcas, temporadas y recursos tienen historia propia. [Dossier](wingull.md). |
| SmartRotom | Teléfono de Minecraft y cliente web del jugador. `/smartrotom` es la raíz de las rutas. |
| Boffmedia App | Aplicación de escritorio. `apps/desktop` identifica el host. «Boff Launcher» aparece en documentación histórica. |
| Ficus Simulator | Simulador de combates, también llamado BattleSim en código y materiales previos. [Ficha](ficus-simulator.md). |
| Ficus Labs | Nombre asociado al espacio de trabajo y a proyectos relacionados. Falta confirmar su alcance organizativo formal con Luis. |
| Ohara | Nombre de la bóveda privada de Obsidian y de la instancia BookStack. Cada superficie tiene su propia procedencia editorial. |
| PokeEmerald | Proyecto propio de hack ROMs pausado según Luis. Su upstream es [pret/pokeemerald](https://github.com/pret/pokeemerald). |

## Cronología acreditada

| Fecha | Hito y fuente |
|---|---|
| 2022-03-15 y 2022-11-15 | Primeros commits de Teras (`7918fcf`) y Wungill (`8b23e90`). Son fechas del historial de repositorio. |
| 2024-02-10 y 2024-03-07 | Primeros commits de `boffmedia-web` (`b153f764833f2258eda161a0b7fd36f6d033efd8`) y `boffmedia-server` (`5ad923b723d6ac11c54efa2ca70d34b29c61573c`). |
| 2025-12-11 | Revisión histórica `8dae1f88149c86b6b33d457e86bdc82d2c81e909` del plugin Wungill para el entorno 1.16.5. |
| 2026-03-25 a 27 | `2d7c45383` importa Nest en `apps/api`, `4ac480d20` conecta workspace, contratos compartidos y CI, y `12b0ea523` amplía Docker y ajustes de integración. |
| 2026-07-30 | El historial incorpora la app Tauri y el esquema de packs y extrae primitivas de UI compartida. Referencias `1439dda3f` y `6cb9d430b`. |
| 2026-08-13 | `2c59a28ca` extrae herramientas de Minecraft y las aloja en el escritorio. |
| 2026-08-28 | Teras `cf97197` en la rama `1.21.1-neoforge`. Rústico `9408c85` y Roads `3e1e13d` aportan otras piezas de la migración. |
| 2026-11-26 | Pre-release `648220a9a` incorpora Hytale y Luis confirma el [cierre del piloto](revision-piloto.md#cierre-comunicado-por-luis). |

En `boffmedia-web` a `b93de8316b2d22667af0bb163c44e177cb5aa34b`, Next.js ya agrupaba `src/app/smartrotom/pokedex` y `src/services/api/smartrotom/pokemonService.ts`. En `boffmedia-server` a `2f97a3d612dbe949d4d6aee37aa3eb821e7c1e5f`, NestJS ya tenía `src/api/smartrotom/pokemon/pokemon.controller.ts`, `src/app.module.ts` y configuración Drizzle. En Boffmedia permanecen esas fronteras bajo `apps/web` y `apps/api`, con un workspace, tipos OpenAPI compartidos y cambios de cliente y servidor que se pueden seguir en el mismo historial. Los cambios de estructura se acreditan por los commits de integración. El motivo original de reunir los repos queda pendiente de testimonio. Boffmedia1 es una copia según Luis y su historial comparte los commits de Web e importación de Nest.

Para volver a una revisión en el clon correspondiente, usa `git show <SHA>:<ruta>`. Las referencias históricas se resolvieron en los clones facilitados por Luis. GitHub no las resolvió con la conexión disponible.

La Pokédex muestra continuidad de contrato. Server ya declaraba `POST register` y `GET dex/registries/:uuid`, y Web ya tenía `PokemonService.getPokedexRegistries`. En la pre-release se conservan esas rutas y la consulta alimenta también la Vitrina de Rooker. La nueva estructura permite seguir ese consumo y el contrato de escritura desde una sola revisión. [Recorrido](wingull.md#qué-llega-a-smartrotom).

## Decisiones y responsabilidades

| Decisión o frontera | Fecha de decisión y registro | Motivo, consecuencias y estado |
|---|---|---|
| Tauri | Fecha original por confirmar. Luis lo registró el 26-11-2026 | Velocidad y bajo consumo según Luis. El escritorio combina React/Vite, IPC y Rust. Vigente en la referencia. |
| Paquetes de herramientas y capacidades del host | Extracción observable en agosto de 2026. Registro de esta guía 26-11-2026 | El kit permite reutilizar pantallas y delegar API, ficheros, datos y sesión a cada host. Mimir 395 conserva el criterio de ofrecer alguna función sin conexión y la separación de datos y caché. |
| Contrato de packs compartido con Rust | Fecha inicial por confirmar. Registro 26-11-2026 | Zod genera JSON Schema y el build Rust deriva tipos. Mimir 315 documenta cómo el runtime propuesto conserva la elección JVM del jugador. [Contrato](packs-escritorio.md#añadir-un-campo-al-manifiesto). |
| Datos y contratos de API | Fecha original por confirmar. Registro 26-11-2026 | Drizzle/MySQL, DTOs y OpenAPI son observables. Mimir 128 documenta los espacios de nombres de tablas. Los registros 190 y 191 sobre PostgreSQL fueron sustituidos por 192 tras pasar las protecciones a Teras. Ese antecedente conserva el motivo histórico de la discusión. |
| Dos sistemas de diseño | Fecha original y motivo por confirmar. Registro 26-11-2026 | El host configura `@boffmedia/ui`. SmartRotom conserva componentes propios. [Fronteras](arquitectura.md). |
| Git, Ohara y BookStack | Encargo de Luis del 26-11-2026 | Git mantiene referencias técnicas, Ohara guarda producto e historia y BookStack reúne guías seleccionadas. El material compartible se prepara en Git para revisión. |

Luis aporta contexto de origen, alcance y prioridad, y valida visibilidad. El operador de Wingull aporta temporada y build de servidor. El responsable de cada host revisa rutas, permisos y dependencias. La persona que publica acredita el artefacto ofrecido. La asignación concreta de esos roles y cómo una propuesta pasa a proyecto quedan por confirmar con Luis y con las actas de Ohara. El trabajo técnico que ya sigue un ciclo documentado tiene entrada en [Contribución](../../CONTRIBUTING.md).
