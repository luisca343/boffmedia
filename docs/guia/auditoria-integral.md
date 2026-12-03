# Auditoría integral de Boffmedia y SmartRotom

## Línea base y alcance

27 de noviembre de 2026. Rama `boffmedia-v2/pre-release-0.10.0`, HEAD `648220a9abe81b30067f89c6f78befd404bc2e1f`. La referencia preliminar y HEAD coinciden. El árbol tenía cambios previos en las guías, `CONTRIBUTING.md`, `.gitignore` y tres archivos web de Arcade y StarBank. Los cambios de la auditoría se mantienen fuera del índice para preservar el trabajo preparado.

Inventario sobre `git -c core.quotePath=false ls-tree -r --name-only HEAD` (sin contar cambios locales). Hay 5.915 archivos, 232 `page.[jt]sx`, 84 `*.controller.ts` y 426 archivos con sufijo `spec`, `test` o `e2e-spec` de JS/TS. Estos recuentos describen el inventario, no la cobertura de ejecución.

| Área | Archivos | Cobertura al abrir la auditoría |
| --- | ---: | --- |
| API NestJS | 1.462 | Inventariada. Revisión inicial de subidas web y de imágenes Desktop. |
| Web Next.js | 2.041 | Inventariada. Versiones de framework contrastadas con el lockfile y la instalación local. |
| Desktop Tauri | 201 | Inventariado. |
| Contratos generados, UI, battle-core, pack-schema y paquetes auxiliares | 1.132 | Inventariados. |
| Herramientas battlesim, hytale, kit, mewgenics, mhwilds, minecraft, misc y pokemon | 939 | Inventariadas. |
| Worker de semillas Hytale | 11 | Inventariado. |
| Scripts | 63 | Inventariados. |
| Documentación y GitHub Actions | 28 | Inventariadas. GitLab CI y Dockerfiles también en alcance. |

## Hallazgos y punto de reanudación

| ID | Dominio | Estado y evidencia |
| --- | --- | --- |
| BM-SEC-001 | Subidas | Corregido en el módulo común web y las imágenes de packs Desktop. Casos de colisión, escritura parcial, fallo de persistencia y directorio enlazado comprobados en disco temporal. Quedan la reconciliación tras caída abrupta, la cuota de retención, la validación completa de otros formatos y los sumideros independientes. |
| BM-SEC-002 | Dependencias | El escaneo de producción bajó de 5 avisos críticos a 0 y de 123 altos a 56. Quedan también 89 moderados y 20 bajos. Cargo y Gradle siguen pendientes. |
| BM-AI-003 | FicusAI | Cuota diaria atómica por jugador comprobada en MySQL. Gemini y Gemma contabilizan `usageMetadata`, con límites de entrada, salida y concurrencia. Faltan reconciliación de reservas sin respuesta, cuota global distribuida y comprobación con el proveedor. |
| BM-SEC-004 | Métricas | Verificado en loopback. El controlador exige un token de scraping y conserva el formato Prometheus. Las rutas HTTP sin plantilla usan una etiqueta fija. Falta comprobar el scrape en despliegue. |
| BM-SEC-005 | Rate limiting | Corregido en seis rutas de BattleSim que admiten sesiones Desktop y web. El límite actúa después de resolver la identidad. El limitador HTTP anónimo admite una lista explícita de IP de proxies. Quedan comprobar la cadena en despliegue, las demás rutas, WebSocket y el almacenamiento distribuido. |
| BM-SEC-006 | Actualizador Desktop | Verificados el origen de los feeds, las descargas, la configuración y la firma Minisign con una clave efímera y el verificador bloqueado por Tauri. Queda ejecutar la instalación y actualización completas en un cliente nativo. |
| SR-BANK-007 | StarBank, transacciones | Orden ascendente de PK y reintentos de transacción en `create` y `setBalance`. MySQL comprobó las transferencias opuestas y la conservación de saldos con un ajuste simultáneo. Queda revisar la coordinación con Gobierno, Wigglypop, Taxi y los demás llamadores. |
| SR-BANK-008 | StarBank, idempotencia | Huella del contenido canónico del libro mayor y conflicto 409 si cambia. MySQL comprobó el reintento concurrente después de gastar el saldo. Se conserva el ámbito de la cuenta pagadora. Pendiente rastrear el patrón en otros dominios. |
| BM-PERF-009 | Carga de i18n | Catálogo común en el layout raíz y catálogos en nueve segmentos. Arcade solo recibe las especies y formas de Pokédex. En `/`, el RSC comprimido pierde 145.389 bytes, un 48,5 %. `check:i18n` comprueba también que cada ámbito monte su proveedor. |
| BM-DEV-010 | Reproducibilidad | Instalación congelada en GitHub CI y ambas imágenes. Verificada también con las copias parciales de manifiestos de los Dockerfiles. Pendientes SBOM, fijación de imágenes base y compilaciones de las imágenes finales. |
| BM-SEC-011 | Contenedores | Confirmado en el runner de la API. Pendiente validar el usuario no privilegiado con los permisos de los montajes y el directorio de Chromium. |
| BM-WEB-012 | Hosts y rutas | Verificado con 15 pruebas Vitest. Lista explícita de hosts de aplicación, segmentación de rutas y preservación de query y prefijos. Pendiente navegación en un navegador. |
| BM-QA-013 | Validación de releases | La validación GitHub de publicación exige las pruebas MySQL y falla si Docker no está disponible. Pendientes GitLab, instalación Desktop, E2E con fixtures y pruebas de rendimiento y accesibilidad. |
| BM-DEV-014 | TypeScript en releases | El comando Web de producción ejecuta `tsc` y compila con Webpack, también en el Dockerfile. Esa cadena pasó con configuración sintética y generó 205 páginas. Se eligió Webpack tras reproducir un fallo de inicio de Nextra con Turbopack en Windows y Node 22.12.0. La imagen Linux completa queda pendiente. |
| SR-AI-015 | Privacidad de FicusAI | Las rutas de historial, estadísticas y envío comprueban el UUID autenticado. El contexto de Gemini y Gemma es local a la petición. Regresiones HTTP y concurrencia añadidas. |

Para reanudar, partir del lockfile actual y las pruebas registradas abajo. Los siguientes bloques son la cuota global de FicusAI, los sumideros de almacenamiento restantes, los avisos npm residuales y los permisos reales del runner API. Mimir conserva los cambios de este bloque en las entradas 880–887. El inventario de [la guía](README.md) recoge los recorridos pendientes. La puntuación integral requiere completar esa cobertura.

## Decisiones de implementación y despliegue

- **Subidas.** Multer conserva como máximo 5 MiB para imágenes o 10 MiB para archivos por petición. El repositorio crea un área privada en el volumen local y publica con un enlace exclusivo después de reservar la ubicación y cuota en la transacción de MySQL. Hace falta un filesystem que admita enlaces duros. El prefijo público y los nombres personalizados válidos conservan su formato. Un fallo o una caída después de publicar y antes de confirmar MySQL puede dejar un archivo sin propietario.
- **FicusAI.** Cada llamada reserva una estimación conservadora basada en los bytes del prompt y las herramientas, más el límite de salida. Un timeout o la ausencia de contadores conserva la reserva del día UTC. El máximo de llamadas simultáneas es de una por jugador y 16 por proceso. No se midió coste monetario ni se realizaron llamadas al proveedor.
- **Prometheus.** Configurar `METRICS_SCRAPE_TOKEN` en la API y el mismo valor en el archivo de credenciales del scraper antes de actualizar la API. La API devuelve 401 cuando falta el token. Procedimiento en el [runbook](../runbooks/runbook-prometheus-grafana.md).
- **Limitación HTTP anónima.** `THROTTLE_TRUSTED_PROXY_IPS` acepta las IP de socket verificadas de los proxies que añaden su par observado a `X-Forwarded-For`. La API usa la primera IP no confiable desde su conexión hacia el cliente y, en conexiones directas, usa el socket. Una lista vacía conserva los límites anónimos por ruta. Verificar el valor con la topología real antes de activarlo.
- **Desktop.** Configurar `DESKTOP_UPDATE_BASE_URL` como el origen HTTPS público en cualquier despliegue con `NODE_ENV=production`. Para desarrollo se usa `http://localhost:$PORT` cuando se omite. Se conservan las rutas públicas, el SHA-512 del catálogo y la configuración de clave pública de Tauri.

## Referencias de dependencias

Next.js 16.0.7 corrige el aviso inicial CVE-2025-66478. Hay correcciones posteriores de disponibilidad y exposición de código en React Server Components que requieren actualizar el framework y verificar sus dependencias. [Aviso inicial de Next.js](https://nextjs.org/blog/CVE-2025-66478) · [Actualización de React](https://react.dev/blog/2025/12/11/denial-of-service-and-source-code-exposure-in-react-server-components).

Versiones fijadas e instaladas en este bloque. Next.js, el analizador y la configuración ESLint pasan a 16.4.6. React y React DOM pasan a 19.3.1 en Web y Desktop. [Publicación de Next.js 16.4.6](https://github.com/vercel/next.js/releases/tag/v16.4.6) · [Paquete React 19.3.1](https://www.npmjs.com/package/react/v/19.3.1).

Avisos críticos retirados del resultado de `pnpm audit --prod --json`. Se eliminó `next-i18next`, sin importaciones en Web, junto con su cadena vulnerable a `i18next-fs-backend`. Se instalaron `next-auth@4.24.15`, `@sentry/nextjs@10.78.0`, `proxy-addr@2.0.8` y `protobufjs@7.6.6`. [i18next](https://github.com/advisories/GHSA-2933-q333-qg83) · [Auth.js](https://github.com/advisories/GHSA-7rqj-j65f-68wh) · [Sentry](https://github.com/advisories/GHSA-mchm-gjx6-7h55) · [proxy-addr](https://github.com/advisories/GHSA-jqcg-44mw-7w3h) · [Protobuf.js](https://github.com/advisories/GHSA-xq3m-2v4x-88gg).

El lockfile resuelve Axios 1.21.1, Multer 2.5.0, mysql2 3.24.6 y Drizzle ORM 0.45.4. También se actualizaron `socket.io-parser`, `body-parser`, `fast-uri` y `path-to-regexp`. La auditoría de producción ya no lista avisos altos en esos ocho paquetes. [Axios](https://github.com/axios/axios/releases) · [Multer](https://github.com/expressjs/multer/releases) · [Drizzle](https://github.com/drizzle-team/drizzle-orm/releases) · [body-parser](https://github.com/expressjs/body-parser/releases).

La última revisión actualizó AdmZip a 0.6.1, Engine.IO a 6.6.10 y Undici a 6.29.1 en Discord y 7.30.1 en Cheerio. El resultado fue 0 avisos críticos, 56 altos, 89 moderados y 20 bajos de producción. Un fixture comprobó lectura y escritura CBZ y realizó peticiones HTTP y un intercambio Socket.IO en loopback. Siguen los avisos de compatibilidad en Necord con `discord-api-types` y Vitest de BattleSim con Vite 5. Priorizar los avisos restantes en `@xmldom/xmldom`, `sharp` y las cadenas de parsers. [AdmZip](https://github.com/cthackers/adm-zip/releases/tag/v0.6.1) · [Engine.IO](https://github.com/socketio/socket.io/releases/tag/engine.io%406.6.10) · [Undici](https://github.com/nodejs/undici/releases).

## Evidencia de verificación

| Comprobación | Resultado |
| --- | --- |
| Jest API, rutas y servicios modificados | Validación inicial de 20 suites y 317 casos. Tras actualizar parsers y base de datos, pasaron 81 casos en cinco suites de subidas, packs y Desktop. Los cambios de AdmZip, Engine.IO y Undici pasaron 57 casos en cuatro suites de Manga y gateways. Se usaron loopback, proveedores simulados y directorios temporales. |
| Vitest Web | 36 suites y 384 casos correctos con el lockfile final. Incluye catálogos reales en español e inglés, proxy, generación del cartel PNG y cachés de Pokédex y sprites. |
| Cartel y Minecraft | La ruta de cartel genera un PNG de 500 × 300 desde el entorno Node. Pasaron también 15 casos de lectura y escritura de semillas tras corregir la importación de Pako. |
| MySQL 8 en Testcontainers | 26 casos correctos en la suite completa, incluido StarBank. El caso que detectó una comparación de `DATE` sensible a la zona horaria pasó tras la corrección en una repetición focalizada desde `Europe/Madrid`. También pasaron los siete casos unitarios de presupuesto después de ese cambio. |
| MySQL con el lockfile actualizado | 30 de 30 casos en cinco suites desde `Europe/Madrid`. MySQL aplicó 0005 y 0006 y volvió a ejecutar el journal. Las dos actualizaciones concurrentes de Desktop conservaron los metadatos de cada generación y el estado de rollout. Pasaron además los casos de cuota de blobs, StarBank, FicusAI y usuarios. |
| Origen del límite HTTP | 19 casos de guard y entorno. Se verificaron conexiones directas, cadenas con proxies IPv4 e IPv6, cabeceras incompletas y la exención de Minecraft autenticado. |
| Navegación cliente en Edge | En loopback, inicio → Descarga la app y Furret Today → Pokédex → Movimientos conservaron el documento y las traducciones. El fixture de movimientos mostró «Absorber» y no registró errores `MISSING_MESSAGE`. |
| Respuestas 503 en SmartRotom | Edge comprobó que los errores del manifiesto y de Pokédex dejan un solo intento automático. El botón de cada vista repite la petición y recupera la pantalla con datos sintéticos. El caso de navegación localizada quedó en la suite Playwright. |
| TypeScript | API correcto con el lockfile final. Web correcto dentro de la compilación de producción y Desktop correcto con Next.js 16.4.6 y React 19.3.1 instalados en el workspace. |
| Comprobaciones del repositorio | Git diff, cobertura CI, ejemplos de entorno, capas, errores de dominio, catálogo de códigos, titularidad y paridad Prometheus correctos. |
| Lockfile y Docker | Instalación local congelada con `--ignore-scripts` en los 20 workspaces y resolución offline de los 7 manifiestos API y 18 Web usados en los Dockerfiles. |
| Preflight de memoria | Prueba del analizador de `/proc/meminfo` con datos sintéticos de Linux y del cálculo de Windows sin procesos auxiliares. En Windows, también se comprobó que el script rechaza memoria insuficiente sin intentar ejecutar `cat`. |
| Secretos | Búsqueda por formatos de claves privadas y tokens comunes en texto versionado, excluidos los lockfiles. HEAD sin coincidencias. La búsqueda histórica, limitada a 25 commits coincidentes, encontró claves de Google API y una clave privada de cuenta de servicio. Véase BM-SEC-018. |
| Rust | `cargo metadata --locked --offline --no-deps` resolvió `boffmedia-app 0.9.1-beta.1` y 30 dependencias directas. Auditoría de avisos y compilación nativa pendientes. |

Medición BM-PERF-009. Respuestas RSC HTTP 200 de dos builds Webpack locales con idioma español. Cada petición incluye el layout raíz. Los bytes en tránsito se midieron con gzip.

| Ruta | RSC antes → después | gzip antes → después |
| --- | ---: | ---: |
| `/` | 979.260 → 484.835 | 299.896 → 154.507 |
| `/app` | 979.473 → 490.141 | 299.913 → 156.883 |
| `/smartrotom/pokedex` | 967.266 → 875.702 | 295.835 → 264.936 |
| `/smartrotom/arcade` | 966.002 → 663.383 | 295.290 → 210.768 |
| `/smartrotom/rooker` | 965.392 → 478.592 | 295.250 → 153.541 |

## Seguimiento de hallazgos adicionales

- **BM-SEC-016, releases Desktop.** Cada publicación escribe una generación privada inmutable y confirma su puntero junto con el hash y la firma en MySQL. Se conservan el acceso a los archivos heredados y las URLs. Pasaron 21 pruebas focalizadas. Un verificador Minisign con la versión bloqueada por Tauri aceptó la descarga original tras un fallo SQL simulado y rechazó un reemplazo del mismo tamaño. Queda verificar la instalación nativa y preparar la limpieza de generaciones antiguas. Una descarga iniciada mantiene sus bytes. Tras un reemplazo confirmado de la misma versión, un cliente con un feed previo puede necesitar consultarlo de nuevo.
- **BM-SEC-017, packs.** El stream se limita al saldo consultado. Ambas vías de publicación cuentan los bytes de cada blob recibido en la misma cuota que las subidas directas. La transacción vuelve a comprobar el saldo bajo un bloqueo por usuario y publica por SHA-512. Los fallos de escritura revierten el consumo y eliminan el temporal. La concurrencia y el rollback se verificaron en MySQL. Quedan el límite agregado de temporales simultáneos y la conciliación de archivos huérfanos tras una caída.
- **BM-SEC-018, credenciales históricas.** Clave privada de una cuenta de servicio de Google Cloud en `boffmedia-a39cdd7a63c7.json`, línea 5 de `d4fc49b87c43`. También hay literales de Google API en `apps/web/src/app/api/youtube/route.ts`, línea 14 del padre de `747bf150651f`, y `apps/web/src/app/smartrotom/mewtube/types.ts`, línea 116 del padre de `49feeb2481b0`. En el árbol anterior al monorepo aparecen coincidencias adicionales en `src/app.service.ts`, `src/smartrotom/pokemon/` y `src/app/smartrotom/youtube/`. Comprobar en Google Cloud si las credenciales siguen vigentes, revocar o rotar las activas y revisar su actividad. La auditoría registró solamente ubicaciones y formatos.
- **SR-WEB-019, recuperación de Pokédex.** La navegación con fixtures reveló ciclos de carga al fallar el manifiesto de sprites o el detalle del jugador. El proveedor de sprites conserva un fallo HTTP y espera un reintento explícito. El layout de Pokédex gestiona la carga y la suscripción a invalidaciones. La caché conserva datos en un fallo del mismo jugador y separa los datos al cambiar de cuenta. Verificado en Edge y con los casos de caché en Vitest.

La auditoría aún cubre una parte del inventario. Quedan pendientes la instalación y actualización nativas, los recorridos completos de cada app, las pruebas con Minecraft y el informe final con puntuaciones respaldadas por esa cobertura.

Las pruebas de integración requieren Docker en CI. El banco de pruebas aplica el journal de Drizzle a la base desechable. Se corrigieron además el token de inyección de Drizzle del fixture de usuarios, su clave foránea hacia SmartRotom y la consulta que comprueba las reglas `ON DELETE`. La validación de idempotencia ejecuta el journal por segunda vez.

La migración inicial de 0.10.0 incluye la columna `desktop_releases.artifact_storage_id` y la tabla `pack_blob_upload_usage`. Sigue el [procedimiento de inicialización](../runbooks/runbook-ci-cd-pipeline.md#inicializar-la-base-de-producción-de-0100) antes de arrancar la API nueva. Pausar las subidas Desktop durante el cambio y drenar todas las instancias antiguas antes de reanudarlas. Para volver a un binario anterior, mantener las escrituras pausadas, copiar cada generación Desktop activa a su ruta heredada, verificar el SHA-512 y el tamaño, y solo entonces limpiar su puntero. Se pueden conservar la columna y la tabla nuevas durante la reversión. Validar además el scrape autenticado, el feed HTTPS y las subidas sobre los volúmenes previstos.
