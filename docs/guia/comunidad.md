# Plataforma, comunidad y torneos

¿Dónde participa un miembro y dónde trabaja quien organiza? Guía para jugadores, moderación y desarrollo. Referencia `648220a9a`. [Entrada](README.md) · [Herramientas](herramientas.md) · [Wingull](wingull.md).

| Recorrido | Entrada y dueño |
|---|---|
| Visitar y elegir actividad | `/`, `/juegos`, `/calendario`, `/eventos`, `/torneos`. Los juegos enlazan fichas y actividad. Las estadísticas y la temporada publicadas se comprueban con el operador. |
| Cuenta y perfiles | `/entrar`, `/perfil`, `/u/[handle]`. Sesión y recuperación en Auth. Visibilidad en perfil público, según permisos de cada ruta. |
| Comunidad y foro | `/community` y `/foro`. Temas y mensajes pasan por foro. Moderación cuenta con módulo propio. [API de foro](../../apps/api/src/api/boffmedia/forum) · [Moderación](../../apps/api/src/api/boffmedia/moderation). |
| Eventos y logros | `/eventos/[id]`, invitaciones, participantes y equipos, `/logros`. El módulo de eventos gestiona catálogo de juegos y progreso de objetivos. |
| Torneos | `/torneos/[slug]`, `/torneos/[slug]/partida/[mid]` y `/clasificacion` son entradas distintas. El torneo posee inscripción, cuadros, fases y resultados. |
| Sorteos, claves y premios | La [herramienta de sorteo](herramientas/misc.sorteos.md) realiza el sorteo. El [catálogo de claves](herramientas/misc.keys.md) tiene permisos propios. La entrega de premios de eventos requiere su registro organizativo. |
| Administración y contenidos | `/admin` agrupa tareas de gestión. Changelog, contacto y políticas forman parte de la navegación de plataforma. [Árbol web](<../../apps/web/src/app/(boffmedia)>). |
| Notificaciones e integración | Las notificaciones de cuenta, Discord y la [automatización](../../apps/api/src/automation) tienen entradas propias. Los [webhooks](../../apps/api/src/api/webhooks) son integraciones entrantes con controles propios. |

## Cambiar el estado de un evento

Desde la gestión de eventos, sigue `POST /events/event/:id/status` hasta `EventsController.setEventStatus`, la fachada y `EventsService.setStatus`. Un evento puede estar `upcoming`, `active` o `completed`. La transición aplica reglas de avance y reapertura antes de persistir. Gestionar invitaciones, inscribirse o actualizar progreso usa rutas independientes del mismo controlador. Separa visibilidad pública, selección por ID e identidad del participante al investigar discrepancias. [Controlador](../../apps/api/src/api/boffmedia/events/events.controller.ts) · [Servicio](../../apps/api/src/api/boffmedia/events/services/events.service.ts) · [Pantalla pública](<../../apps/web/src/app/(boffmedia)/(eventos)/eventos/[id]/page.tsx>).

## De inscripción a clasificación de un torneo

La ficha pública usa el slug y la API escribe por ID del torneo. `TournamentsController.register` pasa por la fachada a `RegistrationService.register`. Una vez generadas las partidas, los participantes pueden proponer o confirmar resultado y el organizador puede reportarlo por la ruta de gestión. `MatchesService.report` resuelve el resultado oficial. Al avanzar la fase, [`AdvancementService`](../../apps/api/src/api/boffmedia/tournaments/services/advancement.service.ts) calcula posiciones sobre los participantes y la cadena de arrastre y aplica la regla de avance. Para un fallo, identifica fase, partida, estado y tipo de marcador antes de buscar notificaciones. [Controlador](../../apps/api/src/api/boffmedia/tournaments/tournaments.controller.ts) · [Servicios](../../apps/api/src/api/boffmedia/tournaments/services).

Los avisos de torneo se gestionan en `tournament-notifications.service.ts`. El proceso de Discord tiene su propia [entrada](../../apps/api/src/discord-main.ts). Para investigar un aviso, comprueba el hecho persistido, el productor del aviso y el transportista correspondiente.

## Decisiones que cambian el resultado

Un evento privado puede existir sin ser visible públicamente. La validación separa existencia y visibilidad efectiva para administradores o participantes. Para reabrir un evento hay que pedir la transición hacia atrás de forma explícita. Si el evento tiene una configuración de Randomizer que dejó de ser borrador, `EventsService.setStatus` bloquea la reapertura para conservar la regla de verificación de semillas al cierre. Si cambia el itinerario de estados, conserva esa restricción y el historial de auditoría.

En un torneo ligado a un evento, el jugador se incorpora primero al evento y después se inscribe en el torneo. El cierre por fecha, pertenencia, duplicado y aforo se diagnostican por separado. El aforo y el alta se protegen juntos bajo bloqueo de la fila del torneo. Para cambiar reglas de entrada, conserva esa frontera en `RegistrationService.register`. Un marcador ya cerrado solo entra por el camino de corrección explícita de `MatchesService.report`. Una incomparecencia requiere elegir al ganador y usa una regla distinta a un resultado jugado. [Inscripción](../../apps/api/src/api/boffmedia/tournaments/services/registration.service.ts) · [Resultados](../../apps/api/src/api/boffmedia/tournaments/services/matches.service.ts).
