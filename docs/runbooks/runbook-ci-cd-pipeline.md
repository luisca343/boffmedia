# Desplegar Boffmedia con GitHub Actions y GitLab

Los dos pipelines compilan desde el SHA del job, lo guardan en la etiqueta OCI
`org.opencontainers.image.revision` y despliegan con
`/opt/scripts/deploy.sh`. GitHub etiqueta sus imágenes
`github-<run_number>-<run_attempt>` y GitLab usa `gitlab-<job_id>`.

## Preparar el host

1. Instala la versión candidata de `scripts/deploy/deploy.sh` en la ruta
   `/opt/scripts/deploy.sh` del host con permiso de ejecución.
2. Confirma los montajes `/mnt/public` y `/mnt/laboon`, el archivo privado
   `/etc/boffmedia/api.env` y el de web `/docker/config/boffmedia/web.env`.
   API usa el montaje de recursos del contenedor activo o el que indique
   `API_PUBLIC_DIR`; si no hay ninguno, usa `/mnt/public`.
   Comprueba que el proxy de Socket.IO apunta al puerto publicado por el
   script. Su valor por defecto es 34304 y se deriva de `SOCKET_PORT` en la
   configuración de la API. El host puede indicar `API_SOCKET_HOST_PORT`.
3. Conserva los digests activos y verifica una copia restaurable de las bases.
   Para el primer arranque de 0.10.0, sigue la inicialización de producción
   que se describe a continuación. En despliegues posteriores, compara el
   esquema y `__drizzle_migrations` con el journal del candidato y ensaya las
   migraciones pendientes sobre una copia antes de aplicarlas.
4. Si Discord corre en un contenedor separado, confirma
   `DISCORD_BOT_ENABLED=false` en la API y el token del bot en su entorno.
   El script comprueba la configuración de la API antes de iniciar otro bot.

## Inicializar la base de producción de 0.10.0

1. Desde el checkout del SHA de publicación, instala las dependencias con
   `pnpm install --frozen-lockfile`. Carga el entorno completo de producción y
   confirma que `DATABASE_URL` y `DB_HOST`/`DB_PORT`/`DB_NAME` apuntan a la misma
   base vacía. Con la conexión de `DATABASE_URL`, comprueba el destino y verifica
   que la segunda consulta devuelve cero, incluyendo
   cualquier tabla `__drizzle_migrations` que pudiera quedar de un arranque previo.

   ```sql
   SELECT DATABASE(), @@hostname;
   SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = DATABASE();
   ```

2. Ejecuta `pnpm --filter api migrate`. Drizzle aplica
   [`0000_baseline_0_10_0.sql`](../../apps/api/drizzle/migrations/0000_baseline_0_10_0.sql)
   y registra su huella en `__drizzle_migrations`. Comprueba que hay una sola fila
   `SELECT id, hash, created_at FROM __drizzle_migrations;`.
3. Prepara una copia privada de
   [`seed-all.sql`](../../apps/api/drizzle/seed/seed-all.sql), configura el correo
   del administrador y su hash bcrypt como indica el archivo, y ejecútala con el
   cliente SQL en `utf8mb4`. Importa después los datos que hayas reservado,
   usando listas de columnas, respetando las claves foráneas y conciliando
   cualquier fila que coincida con el seed. Conserva el registro que Drizzle
   acaba de crear al importar.
   Ejecuta después
   [`changelog-boffmedia-app-0.10.0.sql`](../../apps/api/drizzle/seed/changelog-boffmedia-app-0.10.0.sql)
   en la misma base y con `utf8mb4`. Crea el borrador bilingüe de la primera
   versión oficial y conserva las entradas que hayas importado.
4. Continúa con el despliegue de la API y las comprobaciones en el orden de
   publicación de este runbook.

Las bases con el historial anterior, incluida `bofftest`, requieren comprobar
su esquema y reconciliar su historial antes de ejecutar `migrate` desde esta
revisión. El SQL de backfill se reserva para bases con el esquema completo ya
aplicado y el historial vacío.

Si aplicas el esquema desde un cliente SQL, quita los separadores de Drizzle
de una copia con `sed 's/--> statement-breakpoint//g'`. Después de comprobar
que el esquema entero se ha aplicado, registra la migración con
[`backfill-drizzle-migrations.sql`](../../apps/api/drizzle/backfill-drizzle-migrations.sql)
y verifica que `__drizzle_migrations` contiene una sola fila. Continúa con el
seed y la importación del paso 3.

## Configuración de los pipelines

| Destino | Valores |
|---|---|
| Registro de imágenes en ambos sistemas | `DOCKERHUB_USERNAME`, `DOCKERHUB_TOKEN`. Los jobs de build los usan para publicar las imágenes. |
| Acceso SSH a producción | `DEPLOY_HOST`, `SSH_PRIVATE_KEY` en base64 y `DEPLOY_KNOWN_HOSTS`. Se usan al desplegar. |
| Compilación web | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `NEXTAUTH_SECRET`, `NEXTAUTH_URL`, `NEXT_PUBLIC_API`, `NEXT_PUBLIC_SOCKET_URL`, `NEXT_PUBLIC_URL`, `NEXT_PUBLIC_MC_WORLD`. Para Twitch, `NEXT_PUBLIC_TWITCH_CLIENT_ID` y `TWITCH_CLIENT_SECRET`. El nombre antiguo `NEXT_PUBLIC_TWITCH_CLIENT_SECRET` sigue admitido como origen del secreto de servidor. |
| Configuración pública | `NEXT_PUBLIC_ENV` y `NEXT_PUBLIC_STATIC_URL` son opcionales. En GitHub pueden ser variables del repositorio. Usa las URL del entorno correspondiente. |
| GitHub Actions para escritorio | `TAURI_SIGNING_PRIVATE_KEY` con el contenido de la clave y `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` si la clave tiene contraseña. El operador necesita acceso al panel de releases y 2FA configurado. |
| GitHub Actions para Playwright con cuentas | `TEST_USERNAME`, `TEST_PASSWORD`, `TEST_ADMIN_USERNAME` y `TEST_ADMIN_PASSWORD`, de cuentas del entorno de desarrollo. Solo los usa **E2E with accounts**. Consulta [Pruebas de navegador](#pruebas-de-navegador). |
| Runtime | Consulta las plantillas de [API](../../apps/api/.env.example) y [web](../../apps/web/.env.example). La clave TOTP `SECRET_ENCRYPTION_KEY`, los secretos de sesión y las credenciales de las bases existentes deben corresponder al entorno. |

El archivo de configuración que se usa al compilar web entra como secreto de
BuildKit. El servidor obtiene sus secretos de ejecución del archivo
`web.env` montado. Los valores `NEXT_PUBLIC_*` quedan compilados en el
cliente.

## Arranque de la API

Las pruebas unitarias montan cada pieza por separado, así que ninguna detecta un
módulo que olvida importar otro. La 0.13.0 las pasó todas y no arrancó en
producción por ese motivo.

[`check-api-boot.sh`](../../scripts/deploy/check-api-boot.sh) arranca la API
compilada con `NODE_ENV=production`, contra un MySQL vacío con todas las
migraciones aplicadas, y exige lo mismo que `deploy.sh`: `/health` con estado
`ok` y el catálogo de descargas. Después arranca el bot de Discord y espera a su
segundo intento de conexión: sin Discord, el proceso debe seguir vivo y
reintentar. Los contenedores están en una red de Docker sin salida, y el JAR de
Pixelmon es uno mínimo creado para la prueba.

- **Validate** lo ejecuta en cada solicitud, en el trabajo **API boots**, y por
  tanto antes de los dos despliegues.
- **Deploy API** lo repite con la imagen recién construida. Si no arranca, la
  imagen no se publica.

No comprueba la configuración real del host ni los datos de producción.

## Pruebas de navegador

| Trabajo | Cuándo corre | Qué comprueba |
|---|---|---|
| **E2E (web, public pages)**, en `Tests` | En cada solicitud y en cada push a `master`. | Arranca la web en el propio runner y recorre las páginas públicas, el Arcade y el Pasaporte. Cada prueba simula las respuestas de la API que necesita. |
| **E2E (battlesim, local AI path)**, en `Tests` | Igual. | Un combate local completo contra la IA. |
| **E2E with accounts** | Solo a mano. | Las specs `.auth` o `.admin`, con una cuenta real en el entorno de desarrollo. Escriben datos. |

El primer trabajo no usa secretos ni sale del runner. `NEXT_PUBLIC_API` apunta a
un puerto local sin servicio y el navegador no resuelve ningún otro host, así
que una petición sin simular hace fallar su prueba. No le pases el secreto
`NEXT_PUBLIC_API` del repositorio: es el de producción, porque lo usa la
compilación de la web.

Para repetirlo en un equipo de desarrollo, ejecuta `pnpm --filter web test:public`.
Playwright arranca `pnpm dev` si no hay una web en `http://localhost:3000`.

Las capturas de la guía de estilo se omiten en GitHub, porque sus referencias
son de Windows y cada sistema dibuja las fuentes de forma distinta.

Para lanzar las specs con cuentas, guarda antes sus secretos y ejecuta:

```bash
gh workflow run e2e-accounts.yml -f project=chromium:auth -f mc_world=<uuid>
```

El flujo rechaza `boffmedia.es` y falla al principio si falta un secreto.
`chromium:admin` no puede terminar todavía: las cuentas de administración piden
el segundo factor y la preparación de la prueba no puede calcular el código.

## Activar el despliegue automático

1. Prepara el host como se indica arriba. Para la primera publicación, aplica
   también la inicialización de la base. Los jobs despliegan contenedores y las
   migraciones de MySQL se ejecutan en su propio paso de operación.
2. Usa una clave OpenSSH dedicada al despliegue. Autoriza su parte pública en
   `~root/.ssh/authorized_keys` del servidor. El pipeline conecta como `root`
   por el puerto SSH 22 y usa `BatchMode=yes`, por lo que la clave debe poder
   usarse sin pedir contraseña ni passphrase. `DEPLOY_HOST` lleva solo el
   nombre o la IP del servidor.
3. Usa en `DEPLOY_KNOWN_HOSTS` la entrada verificada de `known_hosts` para ese
   mismo host. Consúltala con `ssh-keygen -F <host>`. Para preparar la entrada
   desde la consola del servidor, toma el tipo y la clave de su archivo
   público SSH, por ejemplo `/etc/ssh/ssh_host_ed25519_key.pub`, y antepone el
   valor de `DEPLOY_HOST`. Comprueba la huella por un canal de confianza.
4. Guarda los tres valores SSH junto con los del registro y del build web.
   En GitHub van en **Settings → Secrets and variables → Actions → Secrets**.
   Este comando de PowerShell guarda la clave privada en el formato que
   espera el workflow.

   ```powershell
   $deployKey = 'C:\ruta\boffmedia-deploy'
   [Convert]::ToBase64String([IO.File]::ReadAllBytes($deployKey)) |
     gh secret set SSH_PRIVATE_KEY --repo luisca343/boffmedia
   ```

   En GitLab, usa **Settings → CI/CD → Variables**. Guarda la clave en base64
   como variable de texto. Si proteges las credenciales, protege también las
   etiquetas de release que deben poder usarlas. Las variables del build
   deben estar disponibles para los jobs de build. Estos jobs necesitan un
   runner etiquetado `docker` con acceso al socket de Docker.
5. Prueba primero un despliegue manual para comprobar que la clave puede
   autenticar, el host puede descargar las imágenes y la API y web sirven el
   SHA esperado. Sigue el orden de publicación descrito abajo.
6. Configura `BOFFMEDIA_AUTO_DEPLOY=true` en el sistema que vaya a desplegar en
   producción. Usa un solo sistema para automatizar el despliegue en ese host.

| Sistema | Dónde activar | Qué dispara el despliegue |
|---|---|---|
| GitHub Actions | **Settings → Secrets and variables → Actions → Variables** del repositorio. | Un push a `master` que coincida con los filtros de **Deploy API** o **Deploy Web**. Cada workflow se ejecuta por separado. API despliega primero el servidor y luego Discord. |
| GitLab | **Settings → CI/CD → Variables**, con ámbito `*` para que las reglas puedan leerla. | Una etiqueta estable como `v0.10.0` o `0.10.0`. `deploy-production` espera ambos builds y aplica API, Discord y web en ese orden. |

Con la variable ausente o en `false`, GitHub valida, construye y publica las
imágenes de los pushes que correspondan y omite el paso SSH. **Run workflow**
sigue disponible para desplegar de forma explícita. En GitLab el job de
producción queda como acción manual opcional en las etiquetas. Comprueba el
resultado de ese job si lo inicias manualmente.

## Orden de publicación

1. Confirma `Validate` y `Tests` de GitHub sobre el SHA de publicación,
   incluida la integración MySQL y los dos trabajos E2E. Los jobs de GitLab
   también ejecutan lint, tipos y pruebas unitarias antes de construir.
2. Para publicar de forma manual, deja `BOFFMEDIA_AUTO_DEPLOY` desactivada en
   ambos sistemas. Pueden construir desde el mismo SHA.
3. En **GitHub**, lanza **Deploy API**, confirma el SHA, la salud de MySQL,
   descargas y Discord, y después lanza **Deploy Web** sobre el mismo SHA.
   En **GitLab**, la etiqueta construye ambas imágenes. El job manual
   `deploy-production` aplica API, Discord cuando corresponde, y web en ese
   orden. Lanza una sola de esas vías para aplicar un candidato en el host.
4. Comprueba los digest en ejecución, el socket, la web y el catálogo de
   escritorio desde fuera del host. Registra el resultado en
   [Evidencia de despliegue](../guia/despliegues.md).
5. Para publicar el instalador Windows, sigue
   [Publicar Boffmedia App](../../apps/desktop/docs/RELEASING.md). Una vez
   disponible en `/app`, publica su anuncio en **Administración → Novedades**.
   Comprueba que aparece en `/changelog` y en **Novedades** del launcher de producción.

### Migración 0053: nombres `WINGULL2_*`

1. Despliega la API y comprueba su salud. Funciona con los nombres antiguos y
   con los nuevos, tanto en la base como en las sesiones abiertas.
2. Ejecuta `pnpm --filter api migrate`. Antes de la nueva API no: la anterior
   no conoce los nombres nuevos y dejaría sin acceso a administradores y
   oficiales.
3. La web puede salir antes o después. Mientras la API sea la anterior, la web
   nueva no puede nombrar ni destituir oficiales; el acceso no cambia.
4. Para volver a una API anterior, ejecuta primero
   [`0053_wingull2_role_names.down.sql`](../../apps/api/drizzle/rollback/0053_wingull2_role_names.down.sql).
5. Los nombres antiguos se dejan de aceptar a partir del 1 de marzo de 2027:
   quita `LEGACY_ROLE_NAMES` de `roles.constants.ts` y de
   `packages/shared/src/roles.ts`, y lo que lo usa.

## Recuperar un despliegue

El script conserva el contenedor previo con sus montajes y entorno hasta que
el candidato esté listo. Si el arranque o la comprobación fallan, recupera ese
contenedor y devuelve un error al pipeline. En la API revisa el contenido de
`/health` y el catálogo de descargas, además del healthcheck de Docker.

Si hay que recuperar una revisión tras un despliegue completado, verifica
primero la compatibilidad con el esquema activo y usa
`/opt/scripts/deploy.sh <servicio> <etiqueta-anterior>`. Comprueba qué imagen
quedó en ejecución y registra su digest. La recuperación de una release de
escritorio se realiza desde el panel.
