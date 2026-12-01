# Pasaporte

Abre el libro del jugador para consultar su perfil, progreso y logros. [Catálogo SmartRotom](../smartrotom.md).

- Ruta canónica `/smartrotom/pasaporte`. App para jugadores según asignación y permisos. [Entrada](../../../apps/web/src/app/smartrotom/pasaporte/page.tsx).
- Usa la identidad del jugador y el módulo Pasaporte. Reutiliza PassportBook para presentar datos que aparecen en más de una página del libro. Símbolo de entrada o consulta `PassportBook`. [Módulo API](../../../apps/api/src/api/smartrotom/pasaporte).

Implementación en `648220a9a`. Consulta el [flujo de asignaciones](../smartrotom.md) para investigar disponibilidad y el [dossier](../wingull.md) para contexto de Wingull.

## Comportamiento y mantenimiento

PassportBook consume consultas con UUID. usePassportProfile, usePlayerStats y usePlayerTeam consultan fuentes distintas. Al cambiar una sección conserva esa separación y la activación solo con UUID. Si falla el equipo pero aparece el perfil, sigue usePlayerTeam antes de atribuirlo a sesión.

[Fuente del recorrido](../../../apps/web/src/app/smartrotom/pasaporte/_hooks/queries.ts) · [Ficha en Ohara](obsidian://open?vault=Ohara&file=01%20-%20Proyectos%2FBoffMedia%2FPixelmon%20Wingull%2FApps%20de%20SmartRotom%2FSmartRotom%20%C2%B7%20Pasaporte.md).
