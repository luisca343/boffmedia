# Arquitectura y manual de desarrollo

¿Qué fronteras atraviesa un cambio y dónde se investiga el resultado? Guía para desarrollo y agentes en un clon. Referencia `648220a9a`. [Índice](README.md) · [Convenciones](../../CONTRIBUTING.md) · [Recorridos](recorridos.md).

```mermaid
flowchart LR
    WEB["Next.js · rutas y sesión web"] -->|adapta| TOOL["Paquetes de herramientas y UI"]
    APP["Vite y React · escritorio"] -->|adapta| TOOL
    APP -->|invoca| RUST["Tauri y Rust · disco y caché"]
    WEB -->|consulta| API["NestJS · autenticación y módulos"]
    RUST -->|consulta| API
    MC["Minecraft · mods y cliente integrado"] -->|registra| API
    API -->|persiste mediante repositorios| DB["Drizzle y MySQL"]
    API -->|describe contratos| GEN["OpenAPI · modelos TypeScript"]
    GEN -->|tipa consumos| WEB
```

La web y la API tienen entradas y despliegues propios. El renderer Vite va dentro del binario Tauri. El proceso de Discord comparte proyecto e imagen de API según el [script de despliegue](../../scripts/deploy/deploy.sh), con una [entrada propia](../../apps/api/src/discord-main.ts). Los paquetes del workspace se integran en sus consumidores. Los sockets de combate pertenecen al módulo de combate. La entrega de notificaciones y correo atraviesa su outbox. [Arranque web](../../apps/web/src/app) · [Arranque NestJS](../../apps/api/src/main.ts) · [Módulos](../../apps/api/src/app.module.ts) · [Registro Rust](../../apps/desktop/src-tauri/src/lib.rs).

## Explorar el esquema de base de datos

Ejecuta `pnpm db:schema` desde la raíz y abre `dist/schema-explorer/index.html` en el navegador. El explorador funciona sin conexión y se genera desde los archivos Drizzle del clon actual. Repite el comando para incorporar cambios del esquema. Puedes ejecutarlo con la API y MySQL apagados y sin configurar un archivo `.env`.

Busca una tabla o una columna, filtra por módulo o selecciona una tabla en el mapa. El inspector muestra columnas, tipos, valores por defecto, claves, índices y relaciones entrantes y salientes. La opción **Related tables** aísla las tablas conectadas directamente. Las flechas señalan hacia la tabla referenciada. El mapa representa las claves foráneas declaradas en Drizzle. Las relaciones que solo existen en consultas o lógica de aplicación quedan fuera. [Definiciones del esquema](../../apps/api/src/_db/schema).

## Recorridos de cambio

| Tarea y entrada | Patrón, artefacto y señal |
|---|---|
| Ampliar la respuesta de un pack desde su ficha | Empieza en la ruta de Packs y su DTO. La validación global de Nest aplica el contrato de entrada y Swagger describe la respuesta. Modela el cambio y mantiene opcionales o valores compatibles cuando haya contenido anterior. `pnpm generate:shared` consume el OpenAPI de API y escribe los modelos en `packages/shared/src`; el wrapper también genera códigos de error. El manifiesto tiene una generación separada hacia JSON Schema y Rust. Sigue `manifestFor` y `parse_manifest` cuando el cambio alcanza el manifiesto. [DTO](../../apps/api/src/api/packs/dto/packs.dto.ts) · [Arranque](../../apps/api/src/main.ts) · [Generación](../../package.json) · [Consumidores](packs-escritorio.md). |
| Añadir pantalla de herramienta a ambos hosts | Parte del [conversor](herramientas/minecraft.schematic-compat.md). Declara manifiesto y capacidades. Registra en desktop y monta el adaptador en la página web. Mantén carga diferida, layout y catálogo es/en. Verifica la elección del ID, la capacidad de archivos y el comportamiento al cambiar host. [Guía](herramientas.md#añadir-o-cambiar-una-herramienta). |
| Cambiar un componente visual | Sigue `configureUi` desde los hosts y el componente reutilizado en `packages/ui`. Conserva nombres accesibles, foco, contraste y expansión de cadenas traducidas. Para un cambio del teléfono, empieza en su [UI propia](../../apps/web/src/components/smartrotom/ui) o en los componentes privados de la app. El paquete compartido evita dependencias Next o Next Intl. [UI compartida](../../packages/ui) · [Configuración desktop](../../apps/desktop/src/tool-host.ts). |
| Investigar un estado de evento incoherente | Desde `EventsController.setEventStatus` sigue la fachada y `EventsService.setStatus`. Identifica estado previo, el rol y permiso para reabrir, y compara la fila y respuesta de lectura. El esquema Drizzle y repositorio controlan persistencia. Si cambia el esquema, versiona migración y conserva lecturas de filas anteriores. [Evento](comunidad.md#cambiar-el-estado-de-un-evento) · [Servicio](../../apps/api/src/api/boffmedia/events/services/events.service.ts) · [Esquemas](../../apps/api/src/_db/schema). |
| Identidad de jugador, organizador o cliente | Un ID ficticio de cuenta `42` puede tener un UUID Minecraft vinculado. Auth posee login web y vinculación. El escritorio usa autorización de dispositivo y el juego transporta identidad Minecraft. Los IDs de jugador, participante de torneo y cuenta cumplen funciones distintas. Antes de cambiar una regla, abre guard del endpoint, origen del principal y consulta de datos. MinecraftMiddleware exige `server` en las mutaciones aplicables. [Auth web](../../apps/web/src/features/authOptions.ts) · [Auth API](../../apps/api/src/api/auth) · [Middleware](../../apps/api/src/minecraft.middleware.ts) · [Estado desktop](../../apps/desktop/src/state/app.tsx). |
| Investigar un aviso de torneo tardío o duplicado | `TournamentNotificationsService.notifyChampion` encola `notification:create` con clave por torneo y destinatario. `OutboxService.dispatch` reclama trabajo pendiente, entrega a notificaciones y reintenta según resultado. Comprueba estado de torneo, fila de outbox, clave y lista del usuario. El envío es secundario a la acción de torneo. El cliente web consulta su bandeja en su módulo de servicio. [Productor](../../apps/api/src/api/boffmedia/tournaments/services/tournament-notifications.service.ts) · [Dispatcher](../../apps/api/src/api/outbox/services/outbox.service.ts) · [Cliente](../../apps/web/src/services/api/boffmedia/notificationsService.ts). |
| Seguir un recurso pesado o ausente | El fondo está en el árbol local `public/smartrotom/img/wingull.avif`. El inicio del teléfono lo lee en `/smartrotom/img/wingull.avif`. Comprueba ubicación, raíz y sincronización del entorno. Laboon aporta montajes operativos, incluidos blobs de packs y releases. Los packs de datos de herramientas se empaquetan por separado y el escritorio los resuelve con su caché. [Inicio SR](../../apps/web/src/app/smartrotom/page.tsx) · [Paths API](../../apps/api/src/config/paths.ts) · [Sincronización public](../../scripts/deploy/sync-public.sh) · [Sync de recursos de herramientas](../../apps/desktop/scripts/sync-tool-assets.mjs) · [Caché de app](../../apps/desktop/src-tauri/src/tool_assets.rs). |

## Dueños de funciones transversales

- **Randomizer y telemetría.** Randomizer enlaza generación y packs en API y ejecución en escritorio. Telemetría de escritorio es opt-in y tiene cliente y módulo propios. [Randomizer](../../apps/api/src/api/randomizer) · [Telemetría API](../../apps/api/src/api/desktop-telemetry) · [Cliente](../../apps/desktop/src/services/telemetry.ts).
- **Correo, retención y exportación.** La outbox incluye acciones de verificación y recuperación. Retención y exportación de datos tienen módulos propios. [Outbox](../../apps/api/src/api/outbox) · [Retención](../../apps/api/src/api/retention) · [Exportación](../../apps/api/src/api/boffmedia/data-export).
- **Integraciones.** Automatización y webhooks tienen módulos propios. El bot de Discord tiene ciclo de ejecución propio y recursos en el proyecto API. [Automatización](../../apps/api/src/automation) · [Webhooks](../../apps/api/src/api/webhooks) · [Discord](../../apps/api/src/discord).

## Navegar solo con Git

```powershell
git ls-tree -r --name-only 648220a9a -- apps/api/src/api/boffmedia/events
git grep -n -e setEventStatus -e 'notification:create' 648220a9a -- apps/api/src
git grep -n -e getLeagueReplay -e getReplayById 648220a9a -- apps/api/src/api/battlesimulator
```

Busca el símbolo y abre sus llamadas, DTO, pruebas existentes y consumidores. Con Janus, Mimir aporta el motivo registrado y Horus ayuda a localizar dependencias y candidatos. La [entrada](README.md#decisión--símbolo--prueba) explica el flujo desde cualquier agente.

## Diagnosticar una diferencia entre hosts

Si una herramienta muestra una etiqueta vacía solo en escritorio, contrasta la clave y el catálogo de ese host antes de cambiar el componente. Web conecta el adaptador desde `ui-runtime.ts`. Escritorio registra idioma en `i18n/index.tsx` y el origen de recursos en `tool-host.ts`. Ambos comparten `configureUi`. Si el mismo componente pierde el foco o cambia su contrato de botón en ambos hosts, el punto de cambio es la primitiva compartida y sus consumidores. SmartRotom mantiene sus componentes de app y sus catálogos. [Web](../../apps/web/src/lib/ui-runtime.ts) · [Escritorio](../../apps/desktop/src/i18n/index.tsx) · [UI](../../packages/ui/src/i18n.tsx).

Si un campo nuevo aparece en la API pero falta en tipos de web, sigue el DTO y la especificación OpenAPI hacia la generación. Para pack, sigue además el campo en Zod, el JSON Schema y la lectura Rust. Un cambio de serialización puede pasar la comprobación de TypeScript y aun así perder un valor al construir el manifiesto. Contrasta qué guarda el repositorio, qué proyecta `manifestFor` y qué interpreta `parse_manifest`. En el ejemplo de runtime, Mimir 315 documenta por qué el pack propone y la instancia conserva la elección de JVM del jugador. [Contrato de packs](packs-escritorio.md#añadir-un-campo-al-manifiesto).
