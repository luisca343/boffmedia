# Furret Today

Explora portadas, secciones y artículos. Las rutas editar y leer separan redacción y consulta. [Catálogo SmartRotom](../smartrotom.md).

- Ruta canónica `/smartrotom/furrettoday`. App para jugadores según asignación y permisos. [Entrada](../../../apps/web/src/app/smartrotom/furrettoday/page.tsx).
- useNewsroom alimenta la portada. Cambiar el resumen o el estado editorial afecta lista y página de lectura. Consulta los permisos al editar. Símbolo de entrada o consulta `FurretTodayHome`.

Implementación en `648220a9a`. Consulta el [flujo de asignaciones](../smartrotom.md) para investigar disponibilidad y el [dossier](../wingull.md) para contexto de Wingull.

## Comportamiento y mantenimiento

useNewsroom consume /documents/news y useNewsroomEditor consulta /documents/news/all con autenticación y clave de caché separada. Al cambiar visibilidad conserva ambas consultas y la lectura por ID de useArticle. Ante un texto visible solo al editar, distingue un borrador de un fallo en la portada.

[Fuente del recorrido](../../../apps/web/src/app/smartrotom/furrettoday/_hooks/queries.ts) · [Ficha en Ohara](obsidian://open?vault=Ohara&file=01%20-%20Proyectos%2FBoffMedia%2FPixelmon%20Wingull%2FApps%20de%20SmartRotom%2FSmartRotom%20%C2%B7%20Furret%20Today.md).
