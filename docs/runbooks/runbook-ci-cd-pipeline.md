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
   Compara el esquema y `__drizzle_migrations` con el journal del candidato.
   Ensaya las migraciones pendientes sobre la copia y aplícalas en la ventana
   de release. El SQL de backfill solo registra migraciones ya aplicadas.
4. Si Discord corre en un contenedor separado, confirma
   `DISCORD_BOT_ENABLED=false` en la API y el token del bot en su entorno.
   El script comprueba la configuración de la API antes de iniciar otro bot.

## Configuración de los pipelines

| Destino | Valores |
|---|---|
| Secretos de despliegue en ambos sistemas | `DOCKERHUB_USERNAME`, `DOCKERHUB_TOKEN`, `DEPLOY_HOST`, `SSH_PRIVATE_KEY` en base64, `DEPLOY_KNOWN_HOSTS` con la clave pública SSH del host verificada por otro canal. |
| Compilación web | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `NEXTAUTH_SECRET`, `NEXTAUTH_URL`, `NEXT_PUBLIC_API`, `NEXT_PUBLIC_SOCKET_URL`, `NEXT_PUBLIC_URL`, `NEXT_PUBLIC_MC_WORLD`. Para Twitch, `NEXT_PUBLIC_TWITCH_CLIENT_ID` y `TWITCH_CLIENT_SECRET`. El nombre antiguo `NEXT_PUBLIC_TWITCH_CLIENT_SECRET` sigue admitido como origen del secreto de servidor. |
| Configuración pública | `NEXT_PUBLIC_ENV` y `NEXT_PUBLIC_STATIC_URL` son opcionales. En GitHub pueden ser variables del repositorio. Usa las URL del entorno correspondiente. |
| GitHub Actions para escritorio | `TAURI_SIGNING_PRIVATE_KEY` con el contenido de la clave y `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` si la clave tiene contraseña. El operador necesita acceso al panel de releases y 2FA configurado. |
| GitHub Actions para Playwright | `BASE_URL` del entorno de pruebas, `NEXT_PUBLIC_API`, `NEXT_PUBLIC_MC_WORLD`, `TEST_USERNAME`, `TEST_PASSWORD`, `TEST_ADMIN_USERNAME` y `TEST_ADMIN_PASSWORD`. Los recorridos autenticados escriben en el entorno indicado. |
| Runtime | Consulta las plantillas de [API](../../apps/api/.env.example) y [web](../../apps/web/.env.example). La clave TOTP `SECRET_ENCRYPTION_KEY`, los secretos de sesión y las credenciales de las bases existentes deben corresponder al entorno. |

El archivo de configuración que se usa al compilar web entra como secreto de
BuildKit. El servidor obtiene sus secretos de ejecución del archivo
`web.env` montado. Los valores `NEXT_PUBLIC_*` quedan compilados en el
cliente.

## Orden de publicación

1. Confirma `Validate` y `Tests` de GitHub sobre el SHA de publicación,
   incluida la integración MySQL, y revisa Playwright. Los jobs de GitLab
   también ejecutan lint, tipos y pruebas unitarias antes de construir.
2. Si se va a publicar en un orden controlado, configura
   `BOFFMEDIA_AUTO_DEPLOY=false` en GitHub antes de integrar en `master`.
   Es una variable del repositorio, y conserva disponibles los despachos
   manuales. Los dos sistemas pueden construir desde el mismo SHA.
3. En **GitHub**, lanza **Deploy API**, confirma el SHA, la salud de MySQL,
   descargas y Discord, y después lanza **Deploy Web** sobre el mismo SHA.
   En **GitLab**, la etiqueta construye ambas imágenes. El job manual
   `deploy-production` aplica API, Discord cuando corresponde, y web en ese
   orden. Lanza una sola de esas vías para aplicar un candidato en el host.
4. Comprueba los digest en ejecución, el socket, la web y el catálogo de
   escritorio desde fuera del host. Registra el resultado en
   [Evidencia de despliegue](../guia/despliegues.md).
5. Para publicar el instalador Windows, sigue
   [Publicar Boffmedia App](../../apps/desktop/docs/RELEASING.md).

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
