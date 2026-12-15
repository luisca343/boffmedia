# Evidencia de despliegue para la release

[Entrada](README.md) · [Inventario](ecosistema.md) · [Wingull](wingull.md)

Luisca confirmó el 26-11-2026 que el proyecto todavía carece de un sitio de consulta de despliegues. Esta página deja una entrada versionable y el formato de registro para reunir la evidencia antes de la release.

¿Qué versión explica un comportamiento? El operador compara la referencia integrada, el artefacto construido, la oferta del canal y lo que se ejecuta. Los responsables se indican por función. La pre-release de referencia es `648220a9a`.

| Superficie | Referencia de implementación | Evidencia de publicación y comprobación |
|---|---|---|
| Web | SHA y ejecución del workflow de [deploy](../../.github/workflows). | Fecha y ejecución aplicada al entorno, versión servida y comprobación de una ruta pública. |
| API | SHA o digest de imagen y ejecución de deploy. | Digest o versión en servicio, fecha, resultado de health y comprobación de la ruta afectada. |
| App Windows | [Workflow de release](../../.github/workflows/desktop-release.yml), commit y artefacto firmado. | Publicación efectiva por canal, fecha, SHA-512 del artefacto publicado y feed con la versión ofrecida. [Contrato del feed](../../apps/api/src/api/desktop-updates/entities/desktop-updates.entity.ts). |
| Packs | ID de pack, revisión del manifiesto y versión que devuelve el launcher. | Fecha, manifiesto ofrecido al cliente y hashes de blobs de esa versión. |
| Wingull | Temporada identificada por el operador, modpack/loader y versión del servidor. | Fecha, manifiesto o build aplicado, versiones y hashes de plugins/mods y datapack/resourcepack. |

Para cada publicación, registra producto, canal, entorno, fecha con zona horaria, estado, SHA o versión, responsable, enlace al artefacto o ejecución efectiva, resultado del control y referencia de recuperación. Una fila llega a publicada y confirmada cuando coinciden el estado, la fecha y una prueba del artefacto o despliegue. Conserva referencias privadas en la fuente de operación.

La pre-release `648220a9a` acredita integración en Git. Las publicaciones quedan pendientes de fuentes operativas. Al preparar la release, añade las primeras filas con evidencia y enlázalas desde el changelog o el runbook del producto.

La candidata para la primera publicación oficial se prepara en
`boffmedia-v2/pre-release-0.10.0`. Boffmedia App 0.10.0 distribuye el launcher
Windows x64. Usa el [runbook de los dos pipelines](../runbooks/runbook-ci-cd-pipeline.md)
para secuenciar API, Discord y web, y registra la prueba del instalador firmado
antes de publicar el feed.

La base de producción de 0.10.0 se inicializa vacía con una sola migración.
El [procedimiento de inicialización](../runbooks/runbook-ci-cd-pipeline.md#inicializar-la-base-de-producción-de-0100)
indica cuándo aplicar la migración, cargar los datos de arranque e importar
los datos conservados.

El 03-12-2026 se conciliaron y aplicaron `0005_desktop_artifact_storage_id` y
`0006_pack_blob_upload_usage` en la base de preproducción `bofftest`. El
journal y las estructuras de ambas migraciones quedaron verificados. El
catálogo público de Ficuslab respondió 200 con una lista vacía y el feed
versionado respondió 204. El alias `latest` se verifica después de desplegar
la corrección de la API candidata.

El [changelog](../../CHANGELOG.md) acredita la descripción de los cambios. Para confirmar qué recibe un usuario, añade fecha, canal y artefacto de la publicación al registro de la superficie correspondiente.

## Superficies y operación

| Superficie | Configuración revisada y responsable funcional | Evidencia efectiva |
|---|---|---|
| Web y API HTTP | Los workflows GitHub construyen imágenes para web y API. GitLab conserva un pipeline de build y deploy. El script de despliegue espera health y contempla recuperación. Responsable de release web/API. [GitHub](../../.github/workflows) · [GitLab](../../.gitlab-ci.yml) · [Deploy](../../scripts/deploy/deploy.sh). | Ejecución que aplicó el artefacto, digest, estado y fecha. El [runbook CI/CD](../runbooks/runbook-ci-cd-pipeline.md) es una referencia a reconciliar con el operador. |
| Sockets y Discord | El socket de combate depende del módulo Battle y del ticket emitido por la API. Discord tiene un proceso propio desde el código del proyecto API. Operación de tiempo real e integraciones. [Combate](../../apps/api/src/api/battlesimulator/battle) · [Discord](../../apps/api/src/discord-main.ts). | Estado de cada proceso, hora del incidente y correlación con la versión del servicio. Una respuesta HTTP de la web por sí sola deja pendiente el estado del socket. |
| Persistencia y recursos | MySQL/Drizzle para datos de aplicación. `public` y Laboon son raíces de lectura y almacenamiento. El procedimiento de copias y restauración vive en su runbook. Operación de datos y almacenamiento. [Paths](../../apps/api/src/config/paths.ts) · [Copias](../runbooks/runbook-db-backups.md). | Última copia, resultado de restauración acreditado y versión de los recursos del entorno. |
| Observabilidad | Métricas en API y material versionado de Grafana/Prometheus. Operación de plataforma. [Runbook](../runbooks/runbook-prometheus-grafana.md) · [Dashboard](../grafana-dashboard-boffmedia.json). | Panel, alerta y ventana de incidente del entorno. |
| App y packs | Workflow Windows y feed para la app. API y almacenamiento de blobs para packs. Operación de releases y autoría de packs. [Manual](escritorio.md). | Versión que ofrece el canal y artefacto firmado o manifiesto. |
| Wingull | Servidor, panel Dondozo y recursos de temporada. Operación del servidor y responsables de mods. [Dossier](wingull.md). | Manifiesto aplicado y referencia de temporada en servicio. |
| Modelos 3D de la Pokédex | Fragmentos y binarios con hash bajo `/smartrotom/models/v2/`, publicados con `scripts/deploy/sync-models.sh` y servidos con las cabeceras de `next.config.mjs`. Operación de recursos web. [Runbook](smartrotom/pokedex.md#modelos-3d). | Índice publicado, tamaño total del informe y cabeceras observadas en el entorno. |

Para la selección compartible, el [borrador de operación](guia-compartible-operacion.md) resume el recorrido por función. Los costes agregados se añadirán cuando exista una fuente con periodo y alcance.

## Comprobar qué archivos de public faltan en producción

Desde la raíz del clon de desarrollo, ejecuta `pnpm check:public`. Necesitas la carpeta local `public/` y acceso SSH sin interacción al alias `boffmedia`, con la clave del servidor ya verificada. El [script](../../scripts/deploy/check-public.mjs) consulta `/mnt/public` con `find` en una sola conexión. Puedes cambiar el destino con `BOFF_DEPLOY_HOST` y `BOFF_PUBLIC_ROOT`.

La comparación distingue mayúsculas y minúsculas y usa las rutas relativas de archivos normales. Omite enlaces simbólicos, directorios vacíos y archivos exclusivos del servidor. Solo se transfieren nombres. El contenido puede variar entre entornos, como ocurre con `boffmedia/brand/boff.ico`. La comprobación no publica ni borra recursos.

La consola muestra hasta 20 ausencias. El informe local `var/public-audit.json`, fuera de Git, guarda la fecha, el destino, los recuentos y la lista completa en `missing`. El comando devuelve `0` si están todas las rutas, `1` si faltan archivos y `2` si falla la comprobación. En ese último caso se conserva el informe anterior. Las pruebas de CI usan datos temporales y funcionan sin acceso al servidor.

## Qué anotar si el artefacto y el entorno discrepan

En un incidente de web o API, operación conserva el SHA o digest construido, la ejecución que intentó aplicarlo y el estado del servicio tras el intento. El script puede recuperar la imagen anterior tras un fallo de salud. Un intento con artefacto nuevo puede terminar sirviendo el anterior. Sigue `wait_for_health` y la rama de rollback antes de registrar qué versión quedó activa. [Script de despliegue](../../scripts/deploy/deploy.sh).

Si una persona recibe otra versión de la app, anota plataforma, canal, versión de partida y respuesta del feed. La versión recién construida, la versión publicada y la que ofrece el feed para ese dispositivo son observaciones distintas. Si el desacuerdo se limita a un pack, registra ID y versión de manifiesto en lugar de cambiar el estado del ejecutable. [Flujo de escritorio](escritorio.md) · [Resolución del feed](../../apps/api/src/api/desktop-updates/desktop-updates.service.ts).
