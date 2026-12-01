# Atlas de Boffmedia

[Entrada de la guía](README.md) · [Historia y decisiones](historia.md) · [Matriz de cobertura](cobertura.md)

Luis y sus amigos crean proyectos alrededor de videojuegos para construir una comunidad cercana. La [portada pública](https://boffmedia.es/) muestra herramientas, SmartRotom, torneos, juegos, comunidad y enlaces a descargas. La comprobación pública consultó el contenido de la portada disponible en caché. Su despliegue, actividad y versión exacta requieren evidencia operativa.

## Pixelmon Wingull

Wingull es el proyecto central. Su recorrido histórico combina Minecraft 1.16.5, Pixelmon, MCEF y el plugin Wungill. SmartRotom es el teléfono del juego y una superficie web. La migración a Minecraft 1.21.1 con NeoForge incorpora los proyectos Teras, Rústico y Fureniku’s Roads. La temporada y el build en servicio están pendientes de evidencia operativa. Sigue [las referencias y límites de Wingull](wingull.md) y el [mapa de apps SmartRotom](../../apps/web/src/app/smartrotom/APPS.md).

## Alcance, actividad y peso

Medición de Git sobre `648220a9a`. Cada fila muestra archivos versionados bajo las rutas indicadas, commits que las tocan entre el 28-10 y el 26-11-2026 inclusive (hora Madrid) y fecha del último commit de esas rutas. Las filas pueden solaparse. Cada commit cuenta una vez por fila. Los archivos son una aproximación al alcance, los commits a la actividad visible en la referencia y el esfuerzo es una estimación cualitativa por dependencias. Los autores de commits no acreditan responsables actuales ni disponibilidad.

| Dominio y audiencia | Alcance y dependencia de cambio | Archivos / commits / último | Mantenimiento estimado y concentración |
|---|---|---|---|
| [Web](../../apps/web), jugador y visitante | Next.js, portada, herramientas, cuenta, comunidad y eventos. Usa API, catálogos y UI compartida. | 2041 / 1 / 26-11 | Alto por rutas, idiomas, autenticación y rendimiento. Concentra visibilidad del producto. |
| [API](../../apps/api), clientes y operadores | NestJS, autorización, MySQL/Drizzle, catálogos, eventos, Discord y adaptadores. HTTP, sockets y jobs. | 1462 / 1 / 26-11 | Alto por contratos, persistencia y operación. Un cambio puede alcanzar web, escritorio y juego. |
| [Escritorio](../../apps/desktop), jugador y autor de packs | React/Vite y Tauri, biblioteca, ejecución de juegos, herramientas, cuentas y updater. | 201 / 1 / 26-11 | Alto por Windows, WebView2, Rust y estado de cada máquina. |
| [Packs](../../apps/api/src/api/packs), jugador y autor | Publicación, acceso, manifiesto y descargas. El [esquema](../../packages/pack-schema) conecta API, autoría y Rust. | 107 / 0 / 10-09 | Alto por contrato, archivos heredados, descargas y compatibilidad de versiones. |
| [Herramientas](../../packages/tools), jugadores y creadores | Kit y siete manifiestos de dominio: Ficus Simulator, Hytale, Mewgenics, MH Wilds, Minecraft, misc y Pokémon. Registro [desktop](../../apps/desktop/src/tool-host.ts) y adaptadores web. Hytale calcula en [Web Workers del cliente](../../packages/tools/hytale/src/seeds/pool.ts). | 939 / 1 / 26-11 | Medio-alto por datos, capacidades de host y fixtures. Dependencias especializadas por juego. |
| [Diseño](../../packages/ui), colaboradores de UI | UI compartida y [Tailwind](../../packages/tailwind-config). SmartRotom usa [su propia UI](../../apps/web/src/components/smartrotom/ui). | 180 / 0 / 21-09 | Alto radio de cambio en hosts. Cuenta solo `packages/ui` y `packages/tailwind-config`. |
| Wingull/SmartRotom, jugadores de Minecraft | Apps, MCEF y servicios Wingull/SR de las cuatro rutas enlazadas arriba, contando `apps/web/src/app/smartrotom` completo. El mod, plugin y servidor cruzan repos. | 1532 / 0 / 21-09 | Alto por integración de juego, web, API, estado en vivo y documentación histórica. |
| Ficus Simulator, jugador competitivo | [Motor](../../packages/battle-core), [herramienta](../../packages/tools/battlesim) y [API](../../apps/api/src/api/battlesimulator). Usa `@pkmn`/Showdown, sockets, replays y puente con liga. | 266 / 0 / 10-09 | Alto en reglas, protocolo y reproducción determinista. La auditoría existente da un punto de partida. [Auditoría de replays](../audits/battlesim-replay-audit.md). |
| Identidad, jugador y soporte | [Auth](../../apps/api/src/api/auth), [identidad Pokémon](../../packages/pokemon-identity). NextAuth, Passport/JWT, identidad Minecraft y proveedores; las sesiones de packs se cubren en Packs. | 51 / 0 / 05-09 | Alto por permisos, vínculo de cuentas y propagación a consumidores. |
| Datos, API y clientes | [Drizzle](../../apps/api/src/_db), [modelos generados](../../packages/shared), catálogos e identidad de Pokémon en [pkmn-names](../../packages/pkmn-names) y paquetes de identidad. | 820 / 1 / 26-11 | Alto por migraciones y contratos. La cifra mide `_db` y `shared`. |
| Comunidad y eventos, jugador y organizador | [Eventos](../../apps/api/src/api/boffmedia/events), [torneos](../../apps/api/src/api/boffmedia/tournaments), [foro](../../apps/api/src/api/boffmedia/forum), [comunidad](../../apps/api/src/api/boffmedia/community) y [Discord](../../apps/api/src/discord). La cifra cubre esas rutas API. | 185 / 0 / 05-09 | Medio-alto por reglas, moderación y operaciones en vivo. Discord tiene [entrada de proceso](../../apps/api/src/discord-main.ts) propia dentro del proyecto API. |
| Infra, publicaciones y datos operativos | [GitHub Actions](../../.github/workflows), [GitLab CI](../../.gitlab-ci.yml), [deploy](../../scripts/deploy), `services` y [runbooks](../runbooks). Web/API usan CI y VPS. Escritorio tiene release propia. | 22 / 1 / 26-11 | Alto por despliegues, restauración y control de versiones. Luis conoce el contexto de operación. |
| Janus y wiki, mantenedores | Mimir, Horus, cableado por agente y plugin histórico de BookStack. La [revisión](bookstack.md) fija referencias, destinos y estado. | Git externo / último de `horus-hardening` 05-08 / sin commits en la ventana para esa referencia | Medio en CLI. Alto al reactivar la publicación por gestión editorial y divergencias. |

Para **cada fila** quedan «sin dato» estas medidas al 26-11-2026. Horas/persona por mes en historial de tareas o registro de dedicación. Uso por mes en analítica web, actividad del foro/torneos y Discord, registros de API, telemetría de escritorio y packs con consentimiento, jugadores en el servidor, uso de CLI o lecturas de wiki según el dominio. Coste en €/mes por factura de Hetzner, almacenamiento, CI, proveedores externos y licencias que correspondan. Responsables por dominio, capacidad de relevo y permisos se confirman con Luis y los colaboradores. La actividad Git no sirve para estimar esas magnitudes. Para repetir el recuento usa `git ls-tree -r --name-only 648220a9a -- <rutas>`, `git rev-list --count --since-as-filter=2026-10-28T00:00:00+01:00 --until=2026-11-26T23:59:59+01:00 648220a9a -- <rutas>` y `git log -1 --format='%h %cs' 648220a9a -- <rutas>`.

## Límites y estado de producto

| Pieza | Estado y evidencia | Qué falta para completar la ficha |
|---|---|---|
| Herramientas, eventos, torneos, comunidad y foro | Integrados en rutas y módulos. La portada pública anuncia estas superficies. | Logs de producción y SHA por producto. |
| Sorteos y premios | Integrados la [herramienta de sorteo](../../apps/web/src/app/(boffmedia)/(herramientas)/otros/sorteos) y el catálogo de claves Steam que enlaza la portada. La visión abarca premios y sorteos comunitarios. | Calendario, reglas y premios efectivamente entregados. Confirmación de Luis. |
| Hytale | Integrado por `648220a9a` en web y escritorio. El cálculo usa el mismo pool de Web Workers. El [adaptador Java](../../services/hytale-seed-worker/README.md) sirve para desarrollo y contraste. | Verificar la versión de los clientes y los datos publicados. |
| MCEF, Teras, plugin Wingull, datapack y resourcepack | MCEF integrado del lado web. Ohara da el alcance histórico de los repos/mods y packs de recursos. | URL, commit/build activo, responsables y verificación dentro del juego. |
| Laboon | El dibujo histórico le atribuye indexación de recursos. Hoy `laboon/` es un árbol de almacenamiento local y punto de montaje usado por la API. `public/` aporta los recursos preparados para lectura. | Vincular ambos árboles a los artefactos de cada publicación. [Rutas y comprobaciones](wingull.md). |
| Dondozo | Luis identifica el panel Pterodactyl dockerizado del servidor en Hetzner. Ohara enlaza el antecedente de panel y el recurso «Huevos de Pelican». | Revisión de configuración y despliegue con el operador. |
| PokeEmerald | Pausado según Luis. Proyecto propio de hack ROMs del grupo sobre la decompilación de Pokémon Emerald. [Repositorio de origen](https://github.com/pret/pokeemerald). | Repo propio, revisión de último artefacto y punto de reanudación. |
| Ohara, wiki y bóveda | La bóveda contiene diseño e historia. Luis confirma que la integración wiki funcionó y su evolución está pausada. | Inventario actual de la wiki con acceso de lectura. |

## Qué se edita y quién lo lee

| Superficie | Original editable y audiencia | Flujo de actualización |
|---|---|---|
| Obsidian Ohara | Luis y colaboradores editan producto, prioridades, decisiones de producto, historia y dibujos. Registros de catálogo, deuda y publicaciones tienen su fuente y próxima acción. | Apunta al SHA, guía o evidencia operativa de origen. Los handoffs se referencian como historia. La próxima acción se escribe en el cuerpo según la plantilla de proyecto. |
| Git Boffmedia | Código, contratos, ejemplos, pruebas y guía para colaboradores/agentes. Los workflows y runbooks expresan procedimientos. | Cambio en código → pruebas y referencia → enlace desde Ohara. Los modelos OpenAPI y JSON Schema se generan desde sus fuentes. |
| Mimir y Horus | Mimir registra motivos, precedentes y sustituciones. Horus deriva el índice desde el árbol. | Enlaza decisiones relevantes desde la guía, conserva el motivo en Mimir y reconstruye el índice para el árbol en uso. |
| BookStack | Guías revisadas para incorporación y operación, con propietario editorial y procedencia. El [ejemplo](guia-compartible-packs.md) se edita en Git. | Candidata en Git → revisión → publicación controlada. Ediciones remotas pasan por revisión antes de volver al original. La documentación privada de cuenta, datos personales y credenciales permanece en sus fuentes privadas. |

Las vistas del piloto son catálogo por producto, plataforma, estado y responsable, cronología de decisiones, deuda con evidencia, impacto y siguiente paso, y publicaciones por producto y canal con versión, fecha, estado y fuente. Cada fila procede de una ficha o evento. La vista de publicaciones confirmadas pide el registro de despliegue o del feed. Las observaciones antiguas del handoff siguen siendo referencias hasta que una revisión marque una acción concreta.

## Mapas y recorridos

| Pregunta | Límite que aclara | Fuente editable |
|---|---|---|
| ¿Qué pertenece a cada etapa de Wingull? | Wungill y MCEF en 1.16.5. Teras, Rústico y Roads en la migración 1.21.1. | [Dossier](wingull.md#qué-pertenece-a-cada-etapa). Los mapas históricos siguen en Ohara. |
| ¿Cómo aparece una captura en la Vitrina? | Evento del mod, identidad y registro de Pokédex, lectura del companion. | [Flujo Teras a SmartRotom](wingull.md#qué-llega-a-smartrotom). |
| ¿De dónde sale una repetición? | Almacén del simulador por UUID y servicio de Liga por ID numérico. | [Dibujo de Ficus Simulator](ficus-simulator.md#de-un-enlace-al-visor). |
| ¿Qué ejecuta cada parte del escritorio? | React, IPC, Rust, disco, API y feed del ejecutable. | [Escritorio](escritorio.md). |
| ¿Cómo viaja un cambio entre hosts, API y datos? | Procesos, paquetes compartidos y modelos generados. | [Arquitectura](arquitectura.md). |
