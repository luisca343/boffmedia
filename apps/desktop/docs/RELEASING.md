# Publicar una versión de Boffmedia App

Cómo se firma, se sube y se distribuye una actualización. Handoff §9
("Launcher self-update + code signing").

---

## 1. Las dos firmas, que no son la misma

Se confunden constantemente y resuelven problemas distintos:

| | **Firma del updater** (minisign) | **Code signing del SO** |
|---|---|---|
| Qué protege | Que el bundle que descarga el launcher lo hayas emitido tú | Que Windows/macOS no traten el `.exe` como malware |
| Quién la comprueba | El plugin updater de Tauri, dentro del launcher | SmartScreen, Gatekeeper, antivirus |
| Coste | 0 € | Certificado Windows + Apple Developer 99 $/año |
| Estado | **hecha** | **pendiente** — sin ella, SmartScreen avisa en la primera instalación |

Lo de abajo es todo la primera. La segunda se compra cuando toque y se
conecta en `bundle.windows.certificateThumbprint` / la config de macOS.

**La firma minisign no sustituye al code signing.** Solo la comprueba un
launcher *ya instalado*, al aplicarse una actualización; Windows no la mira
nunca, así que no hace nada por la primera instalación. Mientras no haya
certificado, lo que cubre ese hueco es el **SHA-512 publicado** en la página
de descargas (§4.4.1): no evita el aviso de SmartScreen, pero permite a
cualquiera verificar que el archivo que tiene es el que publicamos.

---

## 2. La clave privada del updater

Generada una sola vez. Está en:

```
~/.boff-launcher/boff-launcher-updater.key       # PRIVADA, chmod 600
~/.boff-launcher/boff-launcher-updater.key.pub   # pública
```

La pública ya está commiteada en `src-tauri/tauri.conf.json`
(`plugins.updater.pubkey`) — es la que el launcher lleva dentro para
verificar lo que descarga.

**Si pierdes la privada, no puedes volver a actualizar a nadie que ya tenga
el launcher instalado.** El pubkey está compilado dentro de su binario: una
clave nueva no valida las firmas viejas, y la única salida es que cada
usuario reinstale a mano. Haz una copia fuera de esta máquina (gestor de
contraseñas o un secret del CI). No la metas nunca en el repo.

Tiene contraseña, así que `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` lleva el
valor real. Guárdala **junto a la clave**: una clave que no puedes
desbloquear está tan muerta como una perdida.

---

## 3. Entornos y variables

### 3.1 Los dos entornos, elegidos por el comando

| | dev / pre-producción | producción |
|---|---|---|
| API del instalador | `https://api.ficuslab.es` | `https://api.boffmedia.es` |
| Arrancar | `pnpm --filter desktop dev` | `pnpm --filter desktop dev:prod` |
| Construir | `pnpm --filter desktop build` | `pnpm --filter desktop build:prod` |
| Config | `src-tauri/tauri.dev.conf.json` (overlay) | `src-tauri/tauri.conf.json` |
| Identificador | `es.boffmedia.app.dev` | `es.boffmedia.app` |

El entorno lo elige **el comando**, no una variable suelta del shell, y el
perfil mueve las **dos** mitades a la vez: el endpoint del updater vive en
`tauri.conf.json`, pero el host de packs/auth va compilado en Rust
(`api.rs`, `option_env!("BOFF_API_URL")`). Un build con esas dos en
desacuerdo buscaría actualizaciones en un servidor y descargaría los packs
de otro.

`dev` arranca el renderer contra la API local. `build` prepara el instalador
de Ficuslab y `build:prod` prepara el de producción.

Los identificadores distintos hacen que un build de dev y uno de
producción no compartan ni instancias ni credenciales guardadas, así que se
pueden tener los dos instalados a la vez sin que se pisen.

`build.rs` declara `cargo:rerun-if-env-changed=BOFF_API_URL`: sin esa
línea, cambiar de perfil reutiliza el binario anterior y se publica
silenciosamente con el host equivocado dentro.

Si hace falta un tercer entorno puntual, un `BOFF_API_URL` explícito en el
shell gana sobre el perfil.

### 3.2 Almacenamiento y firma

API guarda los instaladores y los blobs de packs en `laboon`. Monta el
volumen persistente en `/app/laboon` para el contenedor y configura
`DESKTOP_UPDATE_BASE_URL` con el origen HTTPS de esa API. Comprueba que cada
entorno aplica el journal de Drizzle antes de probar el catálogo y el feed.

Para compilar localmente, `scripts/profile.mjs` lee `apps/desktop/.env`.
Puedes cargar `TAURI_SIGNING_PRIVATE_KEY` y su contraseña en un shell
privado. Una variable `BOFF_API_URL` exportada en ese shell prevalece sobre
el perfil del comando.

### 3.3 Cuenta del operador

El panel requiere el rol `BOFF_ADMIN` o `BOFF_ADMIN_RELEASE` y una
confirmación reciente de 2FA al subir, publicar o retirar una release.
Conserva `SECRET_ENCRYPTION_KEY` de la API para que funcionen las cuentas
que ya tienen TOTP configurado.

### 3.4 GitHub Actions

El workflow **Desktop App Release** verifica la versión y sus notas,
construye el instalador Windows x64, lo firma para el updater y devuelve
el `.exe` y el `.sig` como artefacto de Actions. Selecciona `dev` para
Ficuslab o `prod` para Boffmedia. Descarga el resultado y sigue el paso 4.3.

En GitHub prepara `TAURI_SIGNING_PRIVATE_KEY`, con el contenido de la
clave, y `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` si tiene contraseña.

## 4. El proceso, de principio a fin

### 4.1 Subir la versión

Usa el mismo semver en `package.json`, `src-tauri/tauri.conf.json` y
`src-tauri/Cargo.toml`, actualiza `Cargo.lock` y añade las notas al changelog.
Comprueba `node scripts/release-notes.mjs --check-versions` y
`node scripts/release-notes.mjs --check <versión>`.

### 4.2 Construir en Windows

El build instalable 0.10.0 incluye el launcher. En Windows, usa
`pnpm --filter desktop build:prod --bundles nsis`.

La 0.10.0 usa la firma del updater de Tauri. Windows puede mostrar
«editor desconocido» en la primera instalación. Distribuye el instalador
desde `/app` con su SHA-512.

WebView2 es lo que ejecutan los usuarios; WSL da WebKitGTK, que es el
camino frágil.

```powershell
$env:TAURI_SIGNING_PRIVATE_KEY = Get-Content ~/.boff-launcher/boff-launcher-updater.key -Raw
$env:TAURI_SIGNING_PRIVATE_KEY_PASSWORD = "<la contraseña>"
pnpm --filter desktop build:prod --bundles nsis
```

`bundle.createUpdaterArtifacts` ya está en `true`, así que salen en
`src-tauri/target/release/bundle/`:

- `nsis/Boffmedia App_<v>_x64-setup.exe` + `.exe.sig`

**Ya no se genera `.msi`.** `bundle.targets` excluye `msi` a propósito: WiX no
deja personalizar los diálogos sin reescribir su UI entera, y su plantilla
arranca la app como **proceso hijo de `msiexec`** desde el botón *Finish*
(`<CustomAction Id="LaunchApplication" … Return="asyncNoWait">`), que es lo que
ataba el cierre del launcher a un diálogo «Setup was interrupted». NSIS lanza el
binario con `nsis_tauri_utils::RunAsUser`, fuera de la sesión del instalador.

Con `createUpdaterArtifacts: true`, Tauri 2 usa el formato nativo: se sube el
`.exe` y la firma es el contenido del `.sig` que lo acompaña. La extensión es
significativa: el updater elige cómo instalar a partir de ella. Los `.zip` solo
se generan si se configura `createUpdaterArtifacts` como `v1Compatible`.

Si alguna vez vuelve a hacer falta el `.msi`, basta con añadir `"msi"` a
`bundle.targets`; la personalización de `bundle.windows.wix` habría que
rehacerla (se retiró en su momento).

### 4.2.1 Personalizar el instalador

Todo vive en `src-tauri/installer/` y se cablea desde
`bundle.windows.nsis` en `tauri.conf.json`.

| Fichero | Qué controla |
|---|---|
| `nsis-header.bmp` · `nsis-sidebar.bmp` | Imágenes del asistente y del desinstalador |
| `hooks.nsh` | Estructura y comportamiento del asistente (`!define MUI_*`) |
| `lang/Spanish.nsh` · `lang/English.nsh` | **Todos** los textos |

**Imágenes.** Se generan a partir de `src-tauri/icons/icon.png`:

```bash
pnpm --filter desktop gen:installer-art
```

BMP de 24 bits con tamaños exactos (150×57 la cabecera, 164×314 el sidebar); si
no cuadran, NSIS los ignora sin avisar. Si cambias el logo, regenéralos y
**commitea los `.bmp`**: el build de Windows no ejecuta el script. La cabecera
lleva texto negro encima, por eso la banda oscura solo cubre su tercio derecho.

**Estructura (`hooks.nsh`).** Tauri hace `!include` de este fichero justo
después de `MUI2.nsh` y **antes** de insertar las páginas, así que un `!define
MUI_*` aquí llega a tiempo y se personaliza el asistente entero sin forkear la
plantilla con `nsis.template` (que habría que rebasar en cada actualización de
Tauri). La regla: solo se puede definir lo que la plantilla no define ya — un
`!define` repetido es un **error de compilación**. Lo que la plantilla ya fija
(iconos, imágenes, `MUI_FINISHPAGE_RUN`, `MUI_FINISHPAGE_SHOWREADME`) se toca
desde `tauri.conf.json`, no desde aquí.

**Textos (`lang/*.nsh`).** Un fichero en `customLanguageFiles` **reemplaza** por
completo al de Tauri, no lo extiende: si falta una de las 27 LangStrings que
`installer.nsi` referencia, NSIS no compila. Como se incluyen *después* de
`!insertmacro MUI_LANGUAGE`, redefinir aquí una `MUI_TEXT_*`/`MUI_UNTEXT_*` gana
sobre la traducción de MUI — es la única forma de tocar las páginas estándar.
Usa `${PRODUCTNAME}`/`${VERSION}`, nunca `{{...}}`: estos ficheros se copian tal
cual, sin pasar por el motor de plantillas.

Con dos idiomas y `displayLanguageSelector: false`, NSIS elige por el idioma del
sistema y cae al primero de la lista (español).

NSIS se instala en modo `currentUser` (`%LOCALAPPDATA%`), así que no pide UAC ni
al instalar ni al actualizar. La casilla de «abrir al terminar» sale
**desmarcada** (`MUI_FINISHPAGE_RUN_NOTCHECKED`).

### 4.2.2 Versión portable (sin instalador)

```powershell
pnpm --filter desktop build:portable
```

Deja `src-tauri/target/portable/BoffmediaApp_<v>_portable_x64.zip` con el `.exe`
suelto. El binario ya es autocontenido (el frontend va incrustado); lo único
externo es el runtime de WebView2, presente de serie desde Windows 10 1803.

Se compila con `BOFF_PORTABLE=1`, que **desactiva la auto-actualización**: el
updater solo sabe entregar un instalador `.exe` a Windows, así que instalaría una
copia paralela y reiniciaría en ella dejando la portable huérfana. La portable
se actualiza volviendo a descargar el zip, y **no se sube al feed de releases**.

Ojo: "portable" es solo el ejecutable. Las instancias, la caché y las
credenciales siguen en las rutas de usuario de siempre, no junto al `.exe`.

### 4.3 Subir el artefacto

#### Desde el portal de administración

La forma normal para una publicación manual es `Boffmedia → Administración →
Launcher → Releases`. La pantalla usa la sesión del administrador que ya está
iniciada: no hay que copiar ni generar ningún bearer token, ni crear una cuenta
de servicio.

Selecciona el `-setup.exe` generado por Tauri, su `.sig`, la versión y la plataforma.
Pega en **Notas** la salida de `node scripts/release-notes.mjs --notes <versión>`
para que el aviso de actualización muestre el texto del repositorio.
**Subir borrador** guarda el artefacto sin ofrecerlo todavía a los
launchers. Cuando hayas revisado la fila, pulsa **Publicar**. El botón
**Despublicar** lo saca del feed sin borrar el artefacto.

La API sigue comprobando `BOFF_ADMIN` y registra el usuario de la sesión como
`uploaded_by`; el portal solo evita gestionar el JWT manualmente.

#### Integraciones con la API

Los clientes del endpoint `POST /desktop/admin/releases` envían el
instalador como `application/octet-stream`, con su nombre y firma en las
cabeceras `X-Artifact-Filename` y `X-Updater-Signature`. La sesión web
autorizada y su confirmación reciente en `x-step-up-token` también son
obligatorias. El servidor calcula el SHA-512 durante la subida.
### 4.4 Publicar

Revisa el borrador y confirma **Publicar** en la consola con 2FA. La
publicación pone el instalador disponible en `/app`. El porcentaje de
rollout controla qué instalaciones lo reciben en el updater. Para un
ensayo privado, usa preproducción.

Para el lanzamiento inicial de 0.10.0, revisa y publica «Primera versión oficial
de Boffmedia App» en **Administración → Novedades** cuando la descarga funcione.
El [procedimiento de inicialización](../../../docs/runbooks/runbook-ci-cd-pipeline.md#inicializar-la-base-de-producción-de-0100)
prepara ese borrador para web y escritorio en español e inglés.

### 4.4.1 El hash publicado

Al publicar, la versión aparece automáticamente en la **página pública de
descargas** (`/app` en la web) con su tamaño y su **SHA-512**.

Ese hash **no hay que calcularlo a mano ni pegarlo en ningún sitio**: lo
calcula `LauncherUpdatesService.publishArtifact` sobre los bytes según
entran, se guarda en `desktop_releases.artifact_sha512` y es el mismo valor
que sirven el panel de admin y la web. No hay ninguna ruta por la que el
cliente pueda proponerlo, que es justo lo que hace que valga como
verificación.

Por qué importa mientras no haya code signing (§1): al no ir firmado con
Authenticode, Windows dice «editor desconocido» y no hay nada en el archivo
que identifique quién lo hizo. El hash publicado es lo único que permite a
alguien comprobar que el `.exe` que se ha bajado es el que publicamos —
sobre todo si le llega reenviado por Discord en vez de desde la web.

**Comprobarlo tú antes de anunciar la versión** (en la máquina de build, con
el artefacto que acabas de subir):

```powershell
Get-FileHash -Algorithm SHA512 .\BoffmediaApp_0.0.2_x64-setup.exe
```

```bash
sha512sum BoffmediaApp_0.0.2_x64-setup.exe   # Linux / macOS
```

Si no coincide con el que muestra `/app`, la subida se corrompió: hay
que despublicar (§4.5) y volver a subir el artefacto, **no** editar el hash.

En el panel de admin el hash se copia entero pulsándolo; la tabla solo
enseña los 12 primeros caracteres para que quepa.

La versión **portable** (§4.2.2) no pasa por aquí: no se sube al feed, así
que si la distribuyes, publica su hash a mano junto al enlace.

### 4.5 Si sale mal

Usa **Despublicar** en la consola y confirma con 2FA para retirar la
descarga y la oferta del feed. Conserva el artefacto y su SHA-512 para el
diagnóstico. Una instalación que ya se actualizó requiere recuperar la
versión anterior localmente o instalar una versión corregida superior.
La recuperación del manifiesto de un pack es una operación propia.
## 5. Qué hace el launcher

1. Al arrancar, `UpdateBanner` lanza una comprobación en segundo plano. No
   bloquea el sign-in.
2. La comprobación vive en Rust (`src-tauri/src/updates.rs`) y no en JS,
   porque el `check()` de JS no puede sobrescribir los endpoints y el host
   tiene que salir de `BOFF_API_URL` en tiempo de ejecución.
3. Pide `GET /desktop/updates/{{target}}-{{arch}}/{{current_version}}`.
   **El `-{{arch}}` es imprescindible**: Tauri sustituye `{{target}}` sólo
   por el SO (`windows`), pero el feed está indexado por la plataforma
   completa (`windows-x86_64`). Sin el sufijo, ninguna búsqueda acierta
   nunca y el launcher parece que "no tiene actualizaciones".
4. Si estás al día, el servidor responde **204** y no aparece nada.
5. Si hay versión nueva, sale un banner descartable con las notas y un
   botón que descarga, verifica la firma minisign contra el pubkey
   compilado, instala y reinicia. El progreso llega por `update://progress`.
6. Sin conexión, el banner **no** aparece ni da error: un jugador offline no
   tiene que ver un fallo que no puede arreglar. La comprobación manual de
   Ajustes → Actualizaciones sí muestra el motivo.

En modo navegador (`pnpm --filter desktop dev:renderer`) todo esto es un
no-op limpio.

---

## 6. Validación con el instalador

Usa el mismo `.exe` que se va a publicar en un Windows x64 limpio.
Verifica arranque, cuentas, packs, reintentos, actualización del ejecutable
desde un build previo del mismo entorno y conservación de los datos de las
instancias. Comprueba el SHA-512, el canal y las versiones ofrecidas desde
fuera de la red de despliegue. Registra el resultado en
[Evidencia de despliegue](../../../docs/guia/despliegues.md).
