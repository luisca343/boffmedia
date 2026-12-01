# Revisión local de Janus y BookStack

[Entrada de la guía](README.md) · [Muestra compartible](guia-compartible-packs.md)

26-11-2026. Ohara identifica la bóveda privada y también la instancia BookStack en `ohara.boffmedia.es`. La consulta web no obtuvo la portada. Queda pendiente inventariar estanterías, libros, capítulos, páginas, propietarios y revisiones con acceso de lectura. Luis confirma que la integración funcionó y está pausada.

## Destino y procedencia

Para la guía compartible se propone estantería **Boffmedia** → libro **Knowledge** → capítulo **Guidelines** → página **Instalar y actualizar un pack**. Luis o la persona que delegue revisaría la guía y fijaría sus permisos. El responsable de Janus mantendría el transporte y registro. El operador de la wiki confirmaría identidades, revisiones, permisos y recuperación. El original es el [Markdown de Git](guia-compartible-packs.md), con equipo autor, SHA y fecha visibles en el cuerpo. El plugin histórico consume `.janus/guidelines/*.md`, por lo que la revisión usa una copia temporal con nombre `Instalar y actualizar un pack.md`. El nombre determina el título del destino.

| Guía existente | Destino declarado por el runbook | Antes de compartir |
|---|---|---|
| [CI/CD](../runbooks/runbook-ci-cd-pipeline.md) | Infrastructure → DevOps → Runbooks → CI/CD Pipeline | Reconciliar GitLab histórico con [GitHub deploy web/API](../../.github/workflows) y registrar un despliegue verificado. |
| [Copias de BD](../runbooks/runbook-db-backups.md) | Infrastructure → DevOps → Runbooks → DB Backups | Confirmar propietario, vigencia y prueba de restauración. |
| [Prometheus y Grafana](../runbooks/runbook-prometheus-grafana.md) | Infrastructure → DevOps → Runbooks → Prometheus & Grafana | Confirmar inventario y procedimiento actuales. |

Los destinos declarados son un inventario candidato. Las guías de operación requieren revisión de datos internos antes de publicarse. La muestra del piloto es para incorporación y soporte e incluye únicamente el recorrido de jugador y los datos que ayudan a diagnosticarlo.

## Selección para revisión editorial

Luis confirmó el 26-11-2026 la guía inicial de packs de Wingull y un nivel operativo por función con costes agregados cuando haya evidencia. Todas las entradas siguientes son borradores en Git.

| Orden y título | Lector y visibilidad propuesta | Destino propuesto | Cómo se mantiene el original |
|---|---|---|---|
| 1. [Instalar y actualizar un pack de Wingull](guia-compartible-packs.md) | Jugador e incorporación | Boffmedia / Knowledge / Guidelines | Actualizar al cambiar biblioteca, login, actualización o diagnóstico. Revisar con soporte. |
| 2. [Localizar una repetición de Liga](guia-compartible-repeticion.md) | Jugador, acceso compartible | Boffmedia / Knowledge / Guidelines | Actualizar cuando cambien Cámara Lucha, el formato de enlace o el visor. Revisar con Liga. |
| [Organizar un torneo](guia-compartible-torneo.md) | Organizadores, acceso de equipo | Boffmedia / Knowledge / Guidelines | Actualizar al cambiar inscripción, confirmación, fases o resultado. Revisar con organización. |
| [Identificar una publicación en servicio](guia-compartible-operacion.md) | Operación, acceso restringido | Infrastructure / DevOps / Runbooks | Actualizar cuando cambien el feed, las fuentes de despliegue o los responsables funcionales. Revisar con operación. |

## De la decisión a la referencia

Localiza el motivo en Mimir, el símbolo y su alcance con Horus, y contrasta la implementación y sus consumidores en Git. Actualiza la guía canónica y la referencia desde Ohara. En Windows usa `mimir.cmd` y `horus.cmd` o los lanzadores locales si el workspace los tiene. La alternativa con Git está en el [manual](arquitectura.md#navegar-solo-con-git). En el clon de Janus, `git show d78110837bf13e50d95242ca6c4a203be31b31e3:docs/agent-wiring.md` describe los bloques administrados.

## Qué hace el código histórico

| Referencia local de Janus | Evidencia |
|---|---|
| `horus-hardening` `d781108` | README, `AGENTS.md`, `docs/agent-wiring.md`, `tool/mimir/README.md` y `tool/horus/README.md` documentan memoria, grafo y cableado. Este checkout no trae el plugin de sincronización antiguo. |
| `origin/janus/restructure` `b746cf4` | `daf9510` extrajo el transporte a `src/plugins/bookstack/`. `bookstack-ensure.ts` resuelve estantería/libros por IDs guardados y nombre. `bookstack-state.ts` persiste `sync-state.json` con los contenedores. `bookstack-pusher.ts` resuelve el capítulo por nombre y la página por nombre dentro del capítulo. |
| `origin/janus-2.0` `4efad7f` y `origin/janus-v2` `7416f9e` | Ambos conservan `src/core/sync/bookstack-{sync,client,render}.ts`. El primero llama `pushGuidelines` con el destino de tareas. El segundo resuelve `Knowledge` antes de invocar los extras. |

En `pushGuidelines`, `gray-matter` retira las propiedades y `demoteH1` aplica `^# ` → `## ` por línea. Es una transformación textual y puede alcanzar un `# ` dentro de un bloque de código. El cliente manda Markdown, nombre y etiquetas. La primera pasada crea. La siguiente actualiza el mismo ID si conserva capítulo y nombre. Los cambios del original se envían en la siguiente pasada. Un renombre puede crear otra página. Una edición manual en destino se sobrescribe con el original porque la guía carece de comparación de hashes o revisión remota antes de actualizar.

Para specs, `bookstack-sync.ts` registra IDs, fecha y hash local en el frontmatter solo cuando todas las páginas terminan correctamente. `bookstack-hash.ts` incluye Spec/Plan/Tasks y excluye los metadatos de sync de Spec. `syncStatus` comprueba primero hash local y después marcas de modificación remotas. La detección orienta al operador y `pull` protege cambios locales salvo `--force`. `push` sigue siendo una actualización por título. Las guías y las specs tienen caminos separados.

## Ensayo del 26-11-2026

Se ejecutó `pushGuidelines` de Janus `b746cf4` con la guía compartible real, un cliente BookStack en memoria y una sustitución del parser de frontmatter para esta muestra. El libro 2 creó el capítulo `Guidelines` (ID 3) y la página «Instalar y actualizar un pack» (ID 7). La segunda pasada conservó la identidad y volvió a escribir el mismo Markdown. Tras una edición manual, la tercera pasada sobrescribió el texto en la misma página. El cliente simulado permitió restaurar esa edición desde su revisión anterior.

Queda por comprobar el historial y el mecanismo de restauración de una instancia BookStack de prueba. Antes de una publicación compartida, hay que confirmar destino y permisos. El ensayo usó identificadores ficticios y la guía de incorporación.

### Qué guardar ante una divergencia editorial

Si la persona responsable de operaciones corrige una pantalla en la wiki, conserva enlace, ID de página, revisión remota y fuente Git junto al cambio. El transporte histórico resuelve por capítulo y nombre. Ante un título nuevo, compara el ID antes de atribuir una duplicación al contenido. Ante una revisión local y otra remota de la misma página, decide con edición cuál se incorpora al original. Los resultados de restauración disponibles pertenecen al ensayo en memoria. La instancia real requiere su propia evidencia de historial y acceso.

## Propuesta para reactivar después de la revisión

Conservar la jerarquía, la atribución y la generación desde Git. Asociar una clave estable de la guía a `pageId`, hash del último contenido aplicado y revisión remota. Sin cambios, omitir el envío. Si solo cambia Git y la página sigue en su revisión base, actualizar conservando ID. Si existe edición remota, detener esa página y mostrar diferencias para incorporar o rechazar editorialmente. Antes de adoptar una página preexistente, confirmar destino, permisos, revisión inicial y posibilidad de recuperar la anterior. Probar creación, repetición, cambio de fuente, edición manual, renombre y fallo parcial en una instancia de prueba. Comparar los tres runbooks con el inventario de lectura cuando esté disponible.
