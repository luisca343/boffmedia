# Arquitectura y uso de Boffmedia App

¿Cómo elige un pack el jugador y dónde sigue el incidente quien da soporte? La app reúne biblioteca, instancias y herramientas. El launcher es la función que prepara y arranca el juego desde esa app. Referencia `648220a9a`. [Guía](README.md) · [Instalar y actualizar un pack](guia-compartible-packs.md) · [Contrato de packs](packs-escritorio.md).

La distribución instalable 0.10.0 incluye biblioteca, instancias y launcher.
La edición de desarrollo permite trabajar también con el catálogo de herramientas.

```mermaid
flowchart LR
    J["Jugador"] -->|elige pack o herramienta| R["Renderer · React y Vite"]
    R -->|invoca comandos| T["Runtime · IPC Tauri"]
    T -->|despacha| I["Rust · instalación y disco"]
    T -->|resuelve recursos| C["Rust · caché y datos locales"]
    I -->|consulta manifiesto y blobs| A["API Boffmedia"]
    T -->|consulta versión ofrecida| U["Feed del ejecutable"]
```

| Área | Dueño del estado y recorrido |
|---|---|
| Pantallas y cuentas | `Packs`, `PackDetail`, `Tools`, `Settings`, `Logs`, `SignIn` y `BoffSignIn` presentan datos del estado compartido y adaptan acciones. `app.tsx` y el reducer enlazan sesión, catálogo y cola. Cuenta Boffmedia para biblioteca y permisos. Cuenta Minecraft para el juego. [Pantallas](../../apps/desktop/src/screens) · [Estado](../../apps/desktop/src/state) · [Auth Rust](../../apps/desktop/src-tauri/src/auth). |
| IPC y arranque de juego | `runtime.ts` concentra el acceso de React a Tauri. `lib.rs` registra comandos. Los módulos `install` resuelven dependencias, manifiesto, versiones, JVM y proceso. [Runtime](../../apps/desktop/src/runtime.ts) · [Comandos](../../apps/desktop/src-tauri/src/lib.rs) · [Instalación](../../apps/desktop/src-tauri/src/install). |
| Biblioteca y autoría | La biblioteca obtiene metadatos y acceso de Packs. Editar un pack local y publicar una versión son operaciones propias. El contrato compartido vive en el paquete Zod. [Edición local](../../apps/desktop/src/services/localPackEdit.ts) · [Packs locales](../../apps/desktop/src-tauri/src/local_packs.rs) · [Publicación](../../apps/desktop/src-tauri/src/publish.rs) · [API](../../apps/api/src/api/packs). |
| Datos y herramientas | El host presta API, sesión, exportación, red y almacenamiento. Rust implementa SQLite para documentos y outbox y el esquema de recursos `boffasset://`. El modo renderer emplea adaptadores web. El resultado sin conexión depende del pack de datos en caché y las capacidades de cada herramienta. [Host](../../apps/desktop/src/tool-host.ts) · [Datos](../../apps/desktop/src-tauri/src/tool_db.rs) · [Recursos](../../apps/desktop/src-tauri/src/tool_assets.rs). |
| Ajustes y recuperación | El disco guarda estado de instalación, ajustes y mundos. Logs, estado, copias e informes orientan la recuperación. [Ajustes](../../apps/desktop/src-tauri/src/settings.rs) · [Mundos](../../apps/desktop/src-tauri/src/worlds.rs) · [Copias](../../apps/desktop/src-tauri/src/backups.rs) · [Informes](../../apps/desktop/src-tauri/src/crash_reports.rs). |

## Cuatro acciones con resultados distintos

1. **Instalar o actualizar un pack.** `PackDetail` y la cola llaman a `installPack`. Rust compara la versión y el marcador previo. En una actualización copia y reconcilia archivos gestionados, conserva datos del jugador y confirma el nuevo estado cuando completa la instalación. El ejemplo opcional `runtime` atraviesa Zod, JSON Schema, `build.rs`, API y Rust. [Recorrido](packs-escritorio.md#añadir-un-campo-al-manifiesto).
2. **Publicar una versión del pack.** El flujo de autoría valida manifiesto, sube blobs y crea y publica la revisión en API. El resultado es una versión visible para quien tiene acceso a ese pack. [Contrato](packs-escritorio.md).
3. **Actualizar el ejecutable.** La versión declarada y el perfil alimentan [el workflow](../../.github/workflows/desktop-release.yml). La API resuelve la oferta según plataforma, versión y canal. Tauri recibe el JSON del updater o 204, y el cliente refleja el estado con `checkForUpdates` y `UpdateBanner`. Distingue el instalador inicial de la actualización verificada por el updater. [Feed](../../apps/api/src/api/desktop-updates/desktop-updates.controller.ts) · [Cliente](../../apps/desktop/src/services/updates.ts) · [Aviso](../../apps/desktop/src/components/UpdateBanner.tsx) · [Runbook histórico](../../apps/desktop/docs/RELEASING.md).
4. **Recuperar una instancia.** Identifica la instancia y copia pertinente antes de actuar. Contrasta versión registrada, archivos gestionados y estado de mundos y opciones. Para saber qué etapa falló, abre Logs y sigue la última fase emitida por Rust. [Runbook de diagnóstico](packs-escritorio.md) · [Progreso](../../apps/desktop/src-tauri/src/install/progress.rs).

| Síntoma | Señal y siguiente fuente |
|---|---|
| Pack ausente en biblioteca | Cuenta Boffmedia, permisos, canal y respuesta de catálogo. [Servicio](../../apps/desktop/src/services/catalog.ts). |
| Actualización del pack interrumpida | Fase de progreso, manifiesto, marcador y copia anterior. [Instalación](../../apps/desktop/src-tauri/src/install/mod.rs). |
| El juego no arranca tras instalar | Log e informe de fallo, JVM, loader, sesión Minecraft y proceso. [Arranque](../../apps/desktop/src-tauri/src/install/process.rs). |
| El aviso de la app no aparece | Versiones ofrecidas y ejecutada, canal, plataforma y respuesta del feed. [Registro de despliegues](despliegues.md). |

La compatibilidad entre versiones de pack y la paridad de herramientas entre hosts tienen denominadores independientes. La confirmación de Luis cierra el piloto. Consulta la evidencia disponible y los porcentajes sin medición en [Windows](medicion-windows.md).
