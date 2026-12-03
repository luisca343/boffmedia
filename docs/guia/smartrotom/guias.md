# Guías

La ruta conserva un encabezado de biblioteca de guías. [Catálogo SmartRotom](../smartrotom.md).

- Ruta canónica `/smartrotom/guias`. Entrada conservada en código para mantenimiento. [Entrada](../../../apps/web/src/app/smartrotom/guias/page.tsx).
- Stub archivado y oculto por defecto. El contenido editorial sigue en sus fuentes por dominio. Símbolo de entrada o consulta `Guias`. [Regla de visibilidad](../../../apps/web/src/app/smartrotom/_config/hidden-apps.ts).

Implementación en `648220a9a`. Consulta el [flujo de asignaciones](../smartrotom.md) para investigar disponibilidad y el [dossier](../wingull.md) para contexto de Wingull.

## Alcance y mantenimiento

Guias devuelve al inicio cuando isAppHidden lo indica. Fuera de ese caso monta un encabezado traducido. Antes de habilitar una lista real decide qué contenido y permisos le corresponden, sin mover los originales editoriales.

[Fuente](<../../../apps/web/src/app/smartrotom/_config/hidden-apps.ts>) · [Ficha en Ohara](obsidian://open?vault=Ohara&file=01%20-%20Proyectos%2FBoffMedia%2FPixelmon%20Wingull%2FApps%20de%20SmartRotom%2FSmartRotom%20%C2%B7%20Gu%C3%ADas.md).
