# ChatApp

Abre una conversación personal o de grupo y envía mensajes. [Catálogo SmartRotom](../smartrotom.md).

- Ruta canónica `/smartrotom/chatapp`. App para jugadores según asignación y permisos. [Entrada](../../../apps/web/src/app/smartrotom/chatapp/page.tsx).
- ChatAppService y el módulo ChatApp atienden consultas y escrituras. El cliente usa socket para recibir cambios. Comprueba sesión, conversación y entrega en tiempo real. Símbolo de entrada o consulta `ChatAppPage`. [Módulo API](../../../apps/api/src/api/smartrotom/chatapp).

Implementación en `648220a9a`. Consulta el [flujo de asignaciones](../smartrotom.md) para investigar disponibilidad y el [dossier](../wingull.md) para contexto de Wingull.

## Recorrido de mantenimiento

ChatappController deriva el autor del UUID de sesión en createMessage. MessageService guarda en el repositorio y ChatappFacadeService.emitMessageToChat publica después chat:message para los miembros conectados. Para ampliar un tipo de contenido conserva el contrato de almacenamiento y lectura y revisa la adaptación de mensajes en cliente. Si el historial contiene un mensaje que no apareció en vivo, sigue la emisión y el listener de ChatAppPage; si no lo contiene, empieza por la respuesta HTTP y la pertenencia.

[Entrada del cambio](../../../apps/api/src/api/smartrotom/chatapp/chatapp.controller.ts) · [Contrato o consumidor](../../../apps/api/src/api/smartrotom/chatapp/services/message.service.ts) · [Fuente complementaria](../../../apps/web/src/app/smartrotom/chatapp/page.tsx) · [Ficha en Ohara](obsidian://open?vault=Ohara&file=01%20-%20Proyectos%2FBoffMedia%2FPixelmon%20Wingull%2FApps%20de%20SmartRotom%2FSmartRotom%20%C2%B7%20ChatApp.md).
