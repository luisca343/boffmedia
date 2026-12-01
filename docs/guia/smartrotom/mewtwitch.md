# MewTwitch

Explora directos, canales, clips e historial. [Catálogo SmartRotom](../smartrotom.md).

- Ruta canónica `/smartrotom/mewtwitch`. App para jugadores según asignación y permisos. [Entrada](../../../apps/web/src/app/smartrotom/mewtwitch/page.tsx).
- twitchAPI y twitchChat separan consulta de contenido y chat. La disponibilidad depende de Twitch y de la red. Símbolo de entrada o consulta `MewtwitchPage`.

Implementación en `648220a9a`. Consulta el [flujo de asignaciones](../smartrotom.md) para investigar disponibilidad y el [dossier](../wingull.md) para contexto de Wingull.

## Comportamiento y mantenimiento

Home abre la experiencia. twitchAPI y twitchChat separan contenido y chat. historyService guarda historial en localStorage. Si solo falla el chat, investiga ese canal por separado. Si vas a cambiar cómo se guarda el historial, conserva el formato que ya existe en dispositivos.

[Fuente del recorrido](../../../apps/web/src/app/smartrotom/mewtwitch/_services/historyService.ts) · [Ficha en Ohara](obsidian://open?vault=Ohara&file=01%20-%20Proyectos%2FBoffMedia%2FPixelmon%20Wingull%2FApps%20de%20SmartRotom%2FSmartRotom%20%C2%B7%20MewTwitch.md).
