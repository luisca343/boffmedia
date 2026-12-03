# Biblioteca de manga

¿Cómo llega un operador a esta utilidad? Desde la gestión de manga en la administración web, selecciona la tarea de consulta y gestión de la biblioteca. [Catálogo](../herramientas.md).

- Identidad editorial `web.manga-library`. La ruta histórica `/otros/manga-library` redirige a `/admin?section=manga-library`. El acceso usa el control del panel web. [Redirección](<../../../apps/web/src/app/(boffmedia)/(herramientas)/otros/manga-library/page.tsx>).
- La pantalla `MangaLibrary` usa el módulo manga. Reutiliza la navegación de secciones admin para cambios de entrada. Si cambia el contrato, revisa tanto descarga como biblioteca. [Pantalla](<../../../apps/web/src/app/(boffmedia)/admin/_sections/manga-admin/MangaLibrary.tsx>) · [API](../../../apps/api/src/api/boffmedia/herramientas/manga).

Implementación contrastada en `648220a9a`. Capacidad exclusiva del host web en esa referencia.

## Diagnóstico y cambio

MangaLibrary distingue biblioteca, páginas por slug de capítulo y exclusiones de esa selección, con estado compartido en useMangaStore. Si falta una página, inspecciona la lista cargada y las exclusiones del capítulo antes de revisar la serie. Conserva las claves al cambiar selección.

[Fuente del recorrido](<../../../apps/web/src/app/(boffmedia)/admin/_sections/manga-admin/MangaLibrary.tsx>) · [Ficha en Ohara](obsidian://open?vault=Ohara&file=01%20-%20Proyectos%2FBoffMedia%2FDominios%2FFichas%20de%20herramientas%2FBiblioteca%20de%20manga.md).
