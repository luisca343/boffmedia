# Matriz de cobertura documental

¿Qué puede consultar cada lector y de dónde sale? Entrada desde la [guía técnica](README.md). Referencia común de implementación, identificada como B en la tabla, `648220a9abe81b30067f89c6f78befd404bc2e1f`. Las referencias externas están fijadas en sus capítulos. El estado documental describe el árbol de trabajo.

| Bloque y capacidad | Lector | Estado del producto | Estado documental y original | Evidencia | Siguiente vacío y fuente |
|---|---|---|---|---|---|
| P0 · Entrada, piloto y registros | Todas las audiencias | Piloto cerrado | Índice y cierre consultables en Git y Ohara. [Entrada](README.md) · [Revisión](revision-piloto.md) | B, encargo de Luis, notas y consultas de Ohara | Mantener el enlace desde ambas portadas cuando se publique la guía técnica. |
| P1 · Producto, historia y peso | Incorporación y Luis | Wingull central. PokeEmerald pausado según Luis | [Historia](historia.md) · [Ecosistema](ecosistema.md). Original de producto e historia en Ohara | B, repos previos, decisión de Luis y Mimir | Luis. Identificar responsables, cronología anterior y cifras con evidencia. |
| P2 · Wingull y SmartRotom | Jugador y desarrollador | Rutas y mods contrastables. Temporada servida por confirmar | [Dossier](wingull.md) · [Catálogo](smartrotom.md) | B, cuatro repos de juego | Operador. Temporada y asignaciones. Los dos dibujos históricos de Wingull y el recorrido de la migración se localizaron en Ohara. |
| P3 · Comunidad, herramientas y combate | Jugador, organizador y desarrollo | Capacidades integradas según rutas y registros | [Plataforma](comunidad.md) · [Herramientas](herramientas.md), 24 fichas compartidas y dos utilidades administrativas · [Ficus Simulator](ficus-simulator.md) | B | Operación. Disponibilidad por entorno. |
| P4 · Escritorio y packs | Jugador, soporte y desarrollo | Piloto cerrado. Versión ofrecida por canal por confirmar | [Escritorio](escritorio.md) · [Packs](packs-escritorio.md) · [Windows](medicion-windows.md) | B, confirmación de Luis y revisión histórica | Operador de releases. Feed y evidencia versionada. |
| P5 · Arquitectura transversal | Desarrollo | Fronteras y contratos integrados | [Manual](arquitectura.md) · [Recorridos](recorridos.md) | B y grafo Horus contrastado con Git | Mantener los consumidores y artefactos al cambiar contratos. |
| P6 · Operación y edición | Operación, editores, jugadores | Integración BookStack pausada según Luis | [Operación](despliegues.md) · [Selección editorial](bookstack.md) | B, Janus `b746cf4` y `d781108`, ensayo histórico | Operador. Evidencia aplicada y lectura de wiki. |
| P7 · Integración y mantenimiento | Todas las audiencias | Revisión documental | [Contribución](../../CONTRIBUTING.md) y esta matriz | Navegación Git y referencias de implementación | Mantener la navegación y revisar los dibujos que cambien. Consultar la evidencia más reciente de cada publicación. |

## Reconciliación con Ohara

El 26-11-2026 se reconcilió el inventario con Ohara mediante la CLI oficial de Obsidian. La copia local ignorada `docs/piloto-ohara-local/` queda como material histórico. Se actualizaron la portada, la revisión del piloto y el dibujo de Ficus Simulator con autorización de Luis. Las tres piezas conservan sus rutas.

| Elementos identificados | Acción documental |
|---|---|
| `00 - Indices/Guía de Uso del Vault.md` | Referenciar para adoptar la convención real de propiedades, títulos y entradas. |
| `01 - Proyectos/BoffMedia/BoffMedia.md` | Ampliada con seis accesos, enlaces a los originales de Ohara y referencias portables a Git. La tarea de próxima acción apunta a la matriz. |
| Nota de revisión del piloto | Actualizada en `Piloto documental/Revisión del piloto de packs.md`. Registra el cierre, fuente y límites de la evidencia. Conserva resultados fechados y objetivos. [Revisión Git](revision-piloto.md#cierre-comunicado-por-luis). |
| `Dominios`, `Pixelmon Wingull`, diarios, recursos y dos dibujos históricos de Wingull | Referenciados desde la portada. La portada de Wingull enlaza los dos esquemas históricos y el recorrido de la migración. Se verificaron referencias a las diarias de origen y a la historia. La temporada activa y los roles requieren evidencia operativa. |
| `Inventario de Boffmedia`, `Escritorio Boffmedia`, `Elección de Tauri`, `Mapa Boffmedia.excalidraw` y `Flujo de packs de escritorio.excalidraw` | Acceso permanente desde la portada. Enlaces internos de formas comprobados con el índice de Obsidian. |
| `Medir compatibilidad de escritorio`, `Referencia de escritorio 0.9.1-beta.1`, `Registros del piloto.base` y `Vistas del piloto Boffmedia` | La Base viva abarca el proyecto completo y exige fecha y evidencia además del estado para confirmar una publicación. Las cinco vistas devolvieron 10 filas de catálogo, 2 de cronología, 4 de deuda, 1 de publicaciones y 0 confirmadas. La revisión del piloto figura una vez en Deuda con estado cerrado. |
| `Importar-piloto.ps1`, notas y dibujos de la copia local | Histórico. El inventario se usa para comparación con la fuente viva. |
| Registro de temporada y evidencia de despliegue | Por crear o enlazar a la fuente operativa existente tras localizarla. |

## Fichas de producto en Ohara

El inventario de Ohara enlaza los catálogos `Dominios/Herramientas compartidas.md` y `Pixelmon Wingull/SmartRotom.md`. El primero enlaza 26 entradas, incluidas las dos utilidades administrativas y la ficha preexistente de Ficus Simulator. El segundo enlaza 29 entradas y distingue apps de jugador, staff, interfaces ocultas, sistema y accesos históricos o externos. Se crearon 54 fichas individuales con ID, familia, uso, acceso y dependencias. El [catálogo técnico de herramientas](herramientas.md) y el [catálogo técnico de SmartRotom](smartrotom.md) siguen siendo la entrada para cambiar la implementación.

Al añadir una entrada, revisa la ficha y su catálogo en Ohara y actualiza las referencias técnicas en Git. El 26-11-2026 se verificaron los enlaces de ida y vuelta de las 54 fichas nuevas y el destino de sus 106 referencias de código en la revisión de implementación.

## Comprobaciones de navegación

| Pregunta | Entrada, pasos y destino en B |
|---|---|
| ¿Qué es Boffmedia y por qué importa Wingull? | [Índice](README.md) → [Historia](historia.md) → [Dossier](wingull.md) → [Catálogo](smartrotom.md) → índice. En Ohara, `BoffMedia` → `Pixelmon Wingull` → esquemas históricos o `Wingull 1.21.1` → portada. |
| ¿Dónde se cambia un campo del pack? | [Índice](README.md) → [Contrato](packs-escritorio.md#añadir-un-campo-al-manifiesto) → esquema Zod, API, JSON Schema y parser Rust. |
| ¿Dónde se cambia una exportación? | [Herramientas](herramientas.md) → [Conversor](herramientas/minecraft.schematic-compat.md) → componente y manifiesto → contrato del host `saveFile`. |
| ¿Dónde se sigue una repetición numérica? | [Ficus Simulator](ficus-simulator.md#de-un-enlace-al-visor) → `ReplayDetailView` → `BattlesimController.getLeagueReplay` → `leagueReplays.findReplayById`. |
| ¿Qué se puede compartir? | [Selección editorial](bookstack.md#selección-para-revisión-editorial) → borrador por audiencia. Los orígenes privados siguen en sus registros y los costes agregados requieren fuente. |

El 26-11-2026 se cruzaron los catálogos con los manifiestos y las rutas de B. Las 24 herramientas compartidas y las dos utilidades administrativas tienen ficha. SmartRotom tiene 24 apps, una superficie de sistema y cuatro accesos externos o históricos con ficha. Se comprobaron destinos relativos, encabezados, estructura de los Mermaid y los tres enlaces del [dibujo de Ficus Simulator](ficus-simulator-repeticiones.excalidraw). En Ohara se comprobó la resolución de los enlaces internos y la exportación SVG clara y oscura de nueve dibujos. El dibujo de Ficus Simulator conserva el flujo de combate y presenta las dos fuentes en una sección propia. Las etiquetas de ambas ramas y del visor aparecen en los dos SVG.

## Criterios editoriales acordados

- 26-11-2026, Luis. BookStack abre con instalación y actualización de un pack de Wingull. La segunda guía propuesta localiza una repetición de liga.
- 26-11-2026, Luis. Borrador operativo con roles funcionales y costes agregados cuando exista evidencia. Nombres, importes exactos y contexto interno se conservan en sus fuentes privadas.
