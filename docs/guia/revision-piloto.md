# Tres recorridos del piloto de packs

[Entrada](README.md) · [Implementación](packs-escritorio.md) · [Matrices de aceptación](medicion-windows.md)

Revisión del 26-11-2026 sobre la implementación `648220a9a`. Usa el SHA de la guía que tengas abierta para citar el registro. La evidencia indicada abajo corresponde al checkout de trabajo.

## Cierre comunicado por Luis

En el encargo de documentación integral del 26-11-2026, Luis dio por cerrado el Piloto Documental y confirmó que se habían probado las funcionalidades publicadas de Wingull y del escritorio. Los dos manifiestos sintéticos 0.0.1 y 0.0.2 y los cinco blobs SHA-512 ilustran el formato. La confirmación general deja sin desglosar los casos por funcionalidad y el porcentaje alcanzado. Las filas «Pendiente» y las instrucciones de ejecución que siguen conservan el estado y el procedimiento de la revisión histórica. La fase definitiva se verifica mediante documentación, referencias y dibujos.

| Caso y entrada | Patrón reutilizable e impacto | Verificación |
|---|---|---|
| V2 instala en limpio y falla al actualizar. Empieza en `PackDetail`, registra el objetivo y abre el marcador anterior. | `install_pack` bifurca por versión previa, pasa por `backup_before_update` y converge con la instalación en `install_payload`. `stale_files` y `sweep_with` acotan archivos gestionados retirados. Afecta a copia, descargas, preservación e historial. [Implementación Rust](../../apps/desktop/src-tauri/src/install/mod.rs). | **Ejecutada:** 19 pruebas Rust de instancia, incluida `the_sweep_removes_only_untouched_files`. **Pendiente:** comparación de instalaciones completas, copia y recuperación en Tauri. |
| Se añade un campo al manifiesto. Empieza por `PackManifest` en Zod. | Usa `runtime` opcional como precedente. Sigue `createVersion`, `manifestFor`, el JSON Schema, `build.rs` y `parse_manifest`. Afecta a autoría web/escritorio, API, manifiestos previos e instalaciones de versiones soportadas. [Contrato y consumidores](packs-escritorio.md#añadir-un-campo-al-manifiesto). | **Ejecutadas:** comprobación del JSON Schema, 136 pruebas Zod y 3 pruebas Rust de paridad de manifiestos e IPC. **Pendiente:** aceptar la nueva versión con cada cliente Windows soportado. |
| El renderer funciona y Tauri falla. Empieza en `isDesktop` y `installPack`. | El navegador usa `mockInstall`; Tauri envía `{ manifest }` al comando Rust. Usa `Reporter` para localizar la última fase real. El fallo puede estar antes del progreso (manifiesto, IPC, preparación) o durante dependencias, descarga y disco. [Bifurcación del runtime](../../apps/desktop/src/runtime.ts). | **Ejecutadas:** 17 pruebas de cola y forma IPC del renderer. **Localizada:** entrada `dev:renderer` y comando Tauri `install_pack`. **Pendiente:** repetir la misma acción en ambos entornos y capturar el resultado. |

## Pack sintético

Desde la raíz, con Node y las dependencias del monorepo instaladas:

```powershell
pnpm.cmd --filter @boffmedia/pack-schema build
$output = Join-Path ([System.IO.Path]::GetTempPath()) ("boffmedia-piloto-" + [guid]::NewGuid())
node docs/guia/fixtures/packs.mjs "$output"
```

El [generador](fixtures/packs.mjs) crea dos manifiestos válidos y los blobs SHA-512 de archivos de texto. Los archivos generados sirven de entrada a QA. Para probar el circuito remoto completo, usa la API y almacenamiento de pruebas. Crea un pack con un slug aislado, carga los blobs por el flujo de autoría, crea las dos versiones con los datos de los manifiestos y publica cada una en su turno. Registra los IDs asignados por la API. Los IDs del generador identifican la muestra de contrato.

1. Publica v1 en pruebas e instala en una instancia descartable. Edita `config/piloto/retirado-editado.txt` y `config/piloto/preferencias.txt`. Añade un archivo propio que el pack no gestione.
2. Publica v2, instala en limpio y guarda el resultado. Sobre la instancia v1 previamente preparada, actualiza a v2. Compara marcador, copia previa, historial, hashes y log. En la actualizada desaparece el retirado intacto y se conservan el retirado editado, las preferencias y el archivo propio. Aparece `nuevo.txt` en ambas.
3. En otra instancia v1, haz que el blob nuevo no esté disponible en el almacenamiento de **pruebas** y que la caché esté vacía. Captura fase y marcador al fallar, restablece el blob y reintenta. Comprueba que el marcador alcanza v2 al finalizar y que se conservan los archivos propios.
4. Ejecuta la misma acción del renderer en navegador y en Tauri. En Tauri registra la versión de Windows y WebView2, el perfil aislado, la API, los identificadores y la fase IPC. Usa un entorno de pruebas autorizado para el acceso a Minecraft. El renderer simulado aporta diagnóstico de interfaz.

La muestra usa Minecraft vanilla y texto propio. Los opcionales, mundos jugables, loaders y restricciones de acceso requieren casos específicos de la matriz.

También pasaron 32 pruebas de la API en `packs.service.spec.ts` y `packs-downloads.service.spec.ts`. Vite sirvió la entrada del renderer y el módulo de runtime en loopback (HTTP 200). Falta completar la comparación interactiva con Tauri.
