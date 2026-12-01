# Guía de Boffmedia

Base de implementación revisada el 26-11-2026. Rama `boffmedia-v2/pre-release-0.10.0`, commit `648220a9abe81b30067f89c6f78befd404bc2e1f`, fechado el 26-11-2026 a las 11:21 CET. `HEAD` y la referencia local de `origin` coincidían. Al empezar la fase definitiva, las guías del piloto ya estaban preparadas en el índice de Git. Las ampliaciones de esta fase están en el árbol de trabajo. La publicación de cada producto se registra por separado.

- **Entender Boffmedia** · [Visión, historia y decisiones](historia.md) · [Peso por dominio](ecosistema.md).
- **Wingull** · [Dossier](wingull.md) · [Apps de SmartRotom](smartrotom.md).
- **Productos y comunidad** · [Plataforma](comunidad.md) · [Herramientas](herramientas.md) · [Ficus Simulator](ficus-simulator.md) · [Escritorio](escritorio.md).
- **Cómo se programa** · [Arquitectura y manual](arquitectura.md) · [Recorridos por dominio](recorridos.md) · [Cambiar el contrato de packs](packs-escritorio.md#añadir-un-campo-al-manifiesto) · [Contribuir](../../CONTRIBUTING.md).
- **Operación y publicaciones** · [Evidencia de despliegue](despliegues.md) · [Compatibilidad y paridad](medicion-windows.md) · [Janus y BookStack](bookstack.md).
- **Decisiones e historia** · [Cronología y responsabilidades](historia.md) · [Revisión histórica del piloto](revision-piloto.md).

Para trabajar con Ohara, usa exclusivamente la herramienta de Obsidian. Pide permiso explícito antes de editar la bóveda. Si la herramienta no está disponible, continúa desde Git y registra el bloqueo. El control del PC y la edición directa de archivos quedan fuera de este flujo.

## Punto de reanudación

El piloto está cerrado. Luis confirmó en el encargo de documentación del 26-11-2026 que se probaron las funcionalidades publicadas de Wingull y del escritorio. Los detalles históricos están en la [revisión](revision-piloto.md). Continúa por la primera fila pendiente de la [matriz de cobertura](cobertura.md) y usa sus referencias para mantener la documentación por dominio.

## Desde cualquier agente

Abre la raíz del clon en Claude Code, Codex, Antigravity u OpenCode y da la misma entrada explícita: `Lee docs/guia/README.md y sigue el recorrido que corresponda a mi tarea. Devuélveme punto de entrada, implementación reutilizable, impacto y prueba`. La navegación funciona a partir de `README.md` o `CONTRIBUTING.md` y enlaces relativos. En la referencia, `opencode.json` llega con el clon. `AGENTS.md`, `CLAUDE.md`, `.claude/context/` y los lanzadores locales quedan fuera de Git. En esta copia los archivos de agente locales apuntan a esta entrada. La carga automática depende de las instrucciones activas de cada cliente.

En Git para Windows, si el checkout encuentra rutas largas, clona en una ruta corta y usa `git clone -c core.longpaths=true <origen> <destino>`.

| Cliente | Comprobado el 26-11-2026 | Siguiente validación |
|---|---|---|
| Codex | Sesión de escritorio, lectura de Git, rutas relativas, Mimir y Horus por shell. `codex.exe --version` responde. | Descubrimiento automático en otra sesión sin instrucciones locales. |
| Claude Code | `claude.exe --version` responde (`2.1.257`). | Ejecutar el prompt desde una sesión nueva. La guía usa el enlace local en `CLAUDE.md` cuando existe. |
| Antigravity | Se comprobó la ruta manual compartida por Git. | Abrir el clon en el cliente y comprobar carga de reglas, shell y lectura del piloto. |
| OpenCode | `opencode.json` está en el commit. Se comprobó la ruta manual compartida por Git. | Abrir el clon en el cliente y comprobar lectura de la guía y shell. |

### Decisión → símbolo → prueba

En PowerShell usa los lanzadores `.cmd` de Mimir y Horus si Janus está instalado. En esta sesión los nombres globales no estaban en `PATH` y funcionaron `scripts\mimir.cmd` y `scripts\horus.cmd` de esta copia. Si el shim global devuelve `EPERM`, prueba esos lanzadores cuando estén aprovisionados. La instalación y el cableado se explican en `docs/agent-wiring.md` del repositorio Janus.

```powershell
mimir.cmd search 'desktop pack Tauri install update'
mimir.cmd show 315
horus.cmd status
horus.cmd build
horus.cmd search install_pack --app desktop
horus.cmd impact install_pack
```

La decisión Mimir 315 y su implementación 320 explican por qué el pack propone valores JVM y la instancia conserva la elección del jugador. Mimir aporta el motivo. La fuente del contrato sigue siendo el esquema Zod comprobado en Git. Horus localiza la arista IPC de `installPack` a `install_pack`, los llamadores y posibles candidatos. Comprueba la fecha del índice y verifica las aristas en el commit. Sigue la lógica interna de Rust por módulos y pruebas.

Equivalente con Git desde la raíz, útil cuando Janus o la memoria local faltan:

```powershell
git rev-parse HEAD
git log -G 'proposed|seed_from_pack|jvmArgs' 648220a9a -- packages/pack-schema/src/boffmedia.ts apps/desktop/src-tauri/src/install/runtime.rs
git grep -n -e install_pack -e pack_manifest 648220a9a -- apps/desktop/src/runtime.ts apps/desktop/src-tauri/src/lib.rs apps/desktop/src-tauri/src/install/mod.rs apps/desktop/src-tauri/src/api.rs
git grep -n -e 'stale_files' -e 'the_sweep_removes_only_untouched_files' 648220a9a -- apps/desktop/src-tauri/src/install
```

La [guía de packs](packs-escritorio.md) incluye el contrato, el patrón, los consumidores y las pruebas. Para confirmar otros motivos, consulta el historial, los runbooks y las decisiones de producto que enlaza el [inventario](ecosistema.md).
