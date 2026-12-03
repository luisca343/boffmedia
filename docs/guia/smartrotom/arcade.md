# Arcade

Elige un minijuego y consulta racha o colección. Cada juego tiene navegación interna. [Catálogo SmartRotom](../smartrotom.md).

- Ruta canónica `/smartrotom/arcade`. App para jugadores según asignación y permisos. [Entrada](../../../apps/web/src/app/smartrotom/arcade/page.tsx).
- GameLibrary enlaza las pantallas y useArcadeStreak consulta el progreso. Contrasta el módulo Arcade antes de cambiar su registro. Símbolo de entrada o consulta `ArcadePage`. [Módulo API](../../../apps/api/src/api/smartrotom/arcade).

Implementación en `648220a9a`. Consulta el [flujo de asignaciones](../smartrotom.md) para investigar disponibilidad y el [dossier](../wingull.md) para contexto de Wingull.

## Comportamiento y mantenimiento

El catálogo se monta con GameLibrary. La racha y el inventario se piden por UUID mediante claves distintas, mientras el banner de recompensas tiene una consulta común. Si se añade una recompensa, distingue anuncio, racha e inventario y revisa cuál se invalida. Si los juegos aparecen y la racha no, mira el UUID y useArcadeStreak.

[Fuente del recorrido](../../../apps/web/src/app/smartrotom/arcade/_hooks/queries.ts) · [Ficha en Ohara](obsidian://open?vault=Ohara&file=01%20-%20Proyectos%2FBoffMedia%2FPixelmon%20Wingull%2FApps%20de%20SmartRotom%2FSmartRotom%20%C2%B7%20Arcade.md).
