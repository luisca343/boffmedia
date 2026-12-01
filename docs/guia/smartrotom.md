# Catálogo de SmartRotom

¿Qué aplicación cumple la tarea del jugador y dónde se mantiene? Entrada para jugadores, staff y desarrollo. Plataforma `/smartrotom` en web y cliente integrado de Minecraft. Referencia `648220a9a`. [Dossier Wingull](wingull.md) · [Guía](README.md).

El teléfono monta `AppList`, resuelve el UUID y solicita las apps asignadas. La API pasa por `getAppsForPlayer` y el repositorio de asignaciones. Una ruta del árbol acredita implementación. La asignación, los permisos y el entorno determinan disponibilidad para cada jugador. Los cuatro stubs ocultos se definen en `HIDDEN_APP_CONFIG`. [Teléfono](../../apps/web/src/components/smartrotom/apps/AppList.tsx) · [Asignaciones](../../apps/api/src/api/smartrotom/apps/apps.facade.service.ts) · [Modelo](../../apps/api/src/_db/schema/SmartRotom.ts) · [Configuración](../../apps/web/src/app/smartrotom/_config/hidden-apps.ts).

| Familia | App o superficie | Ruta canónica | Clasificación |
|---|---|---|---|
| Gobierno | [Gobierno de Teras](smartrotom/gobierno.md) | `/smartrotom/gobierno` | App de staff |
| Identidad | [Pasaporte](smartrotom/pasaporte.md) | `/smartrotom/pasaporte` | App |
| Identidad | [PC](smartrotom/pc.md) | `/smartrotom/pc` | App |
| Identidad | [Equipo](smartrotom/equipo.md) | `/smartrotom/equipo` | Stub oculto |
| Colección | [Pokédex](smartrotom/pokedex.md) | `/smartrotom/pokedex` | App |
| Colección | [Rooker](smartrotom/rooker.md) | `/smartrotom/rooker` | App |
| Competición | [Liga Pokémon](smartrotom/liga.md) | `/smartrotom/liga` | App |
| Progresión | [Misiones](smartrotom/misiones.md) | `/smartrotom/misiones` | App |
| Progresión | [Mina](smartrotom/mina.md) | `/smartrotom/mina` | App |
| Economía | [StarBank](smartrotom/starbank.md) | `/smartrotom/starbank` | App |
| Economía | [Wigglypop](smartrotom/wigglypop.md) | `/smartrotom/wigglypop` | App |
| Economía | [Taxi](smartrotom/taxi.md) | `/smartrotom/taxi` | App |
| Comunicaciones | [ChatApp](smartrotom/chatapp.md) | `/smartrotom/chatapp` | App |
| Comunicaciones | [Furret Today](smartrotom/furrettoday.md) | `/smartrotom/furrettoday` | App |
| Comunicaciones | [Notas](smartrotom/notas.md) | `/smartrotom/notas` | App |
| Ocio | [Arcade](smartrotom/arcade.md) | `/smartrotom/arcade` | App |
| Ocio | [Karts](smartrotom/karts.md) | `/smartrotom/karts` | Stub oculto |
| Ocio | [Cinder](smartrotom/cinder.md) | `/smartrotom/cinder` | Stub oculto |
| Contenidos | [Bidkea](smartrotom/bidkea.md) | `/smartrotom/bidkea` | App |
| Contenidos | [Cámara](smartrotom/camara.md) | `/smartrotom/camara` | App |
| Contenidos | [Guías](smartrotom/guias.md) | `/smartrotom/guias` | Stub oculto |
| Contenidos | [MewTube](smartrotom/mewtube.md) | `/smartrotom/mewtube` | App |
| Contenidos | [MewTwitch](smartrotom/mewtwitch.md) | `/smartrotom/mewtwitch` | App |
| Contenidos | [Tiempo](smartrotom/tiempo.md) | `/smartrotom/tiempo` | App |
| Sistema | [Novedades de SmartRotom](smartrotom/changelog.md) | `/smartrotom/changelog` | Superficie de sistema |
| Accesos | [Mapa Wingull](smartrotom/mapa.md) | `/smartrotom/mapa` | Acceso heredado o externo |
| Accesos | [Navegador](smartrotom/navegador.md) | `/smartrotom/navegador` | Acceso heredado o externo |
| Accesos | [Showdown](smartrotom/showdown.md) | `/smartrotom/showdown` | Acceso heredado o externo |
| Accesos | [PC antiguo](smartrotom/pcold.md) | `/smartrotom/pcold` | Acceso heredado o externo |

## Secciones internas y aliases

- `/smartrotom/admin` es el nombre anterior de Administración. La entrada vigente vive en Gobierno y su layout de administración. Urbanismo contiene Zonas y Parcelas. [Gobierno](smartrotom/gobierno.md) · [Layout admin](../../apps/web/src/app/smartrotom/gobierno/admin/layout.tsx).
- Álbum es una sección de Cámara, Vitrina pertenece a Rooker y Cámara Lucha pertenece a Liga. Los minijuegos y las pantallas de consulta y edición se enlazan desde sus apps.
- El escaparate `/smartrotom/styles/components`, el handler `cartel` y el inicio del teléfono son superficies de soporte. [Árbol](../../apps/web/src/app/smartrotom).
- Auditoría de cobertura sobre las rutas de primer nivel y el grupo `(redirects)`. Hay 24 apps con ficha, incluidas cuatro ocultas, una ficha de sistema y 4 fichas de accesos externos o históricos. Administración se resuelve en Gobierno. El estado de filas y asignaciones del entorno se confirma con el operador. [Auditoría anterior](../../apps/web/src/app/smartrotom/APPS.md).
