# Descargador de manga

¿Cómo llega un operador a esta utilidad? Desde la gestión de manga en la administración web, selecciona la tarea de descarga de contenidos. [Catálogo](../herramientas.md).

- Identidad editorial `web.manga`. La ruta histórica `/otros/manga` redirige a `/admin?section=manga-downloader`. El acceso usa el control del panel web. [Redirección](<../../../apps/web/src/app/(boffmedia)/(herramientas)/otros/manga/page.tsx>).
- La pantalla `MangaDownloader` usa el módulo manga. Reutiliza la navegación de secciones admin para cambios de entrada. Si cambia el contrato, revisa tanto descarga como biblioteca. [Pantalla](<../../../apps/web/src/app/(boffmedia)/admin/_sections/manga-admin/MangaDownloader.tsx>) · [API](../../../apps/api/src/api/boffmedia/herramientas/manga).

Implementación contrastada en `648220a9a`. Capacidad exclusiva del host web en esa referencia.

## Diagnóstico y cambio

MangaDownloader distingue resultados, serie seleccionada, capítulos y biblioteca, y comparte metadatos mediante useMangaStore. Un cambio al seleccionar capítulos debe conservar la serie a la que pertenecen. Cuando falta un resultado distingue búsqueda, catálogo local y descarga.

[Fuente del recorrido](<../../../apps/web/src/app/(boffmedia)/admin/_sections/manga-admin/MangaDownloader.tsx>) · [Ficha en Ohara](obsidian://open?vault=Ohara&file=01%20-%20Proyectos%2FBoffMedia%2FDominios%2FFichas%20de%20herramientas%2FDescargador%20de%20manga.md).
