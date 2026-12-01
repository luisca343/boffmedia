# Notas

Organiza notas y carpetas, edita contenido y consulta el historial disponible. [Catálogo SmartRotom](../smartrotom.md).

- Ruta canónica `/smartrotom/notas`. App para jugadores según asignación y permisos. [Entrada](../../../apps/web/src/app/smartrotom/notas/page.tsx).
- DocumentsService y el módulo Documents controlan datos y acceso. Reutiliza la separación entre árbol de notas y contenido de la nota seleccionada. Símbolo de entrada o consulta `NotesPage`. [Módulo API](../../../apps/api/src/api/smartrotom/documents).

Implementación en `648220a9a`. Consulta el [flujo de asignaciones](../smartrotom.md) para investigar disponibilidad y el [dossier](../wingull.md) para contexto de Wingull.

## Comportamiento y mantenimiento

NotesPage separa datos de colección en useNotesData y contenido en useNoteContents. Si el árbol carga pero el editor no, parte de la selección y la lectura del documento. Para cambiar carpetas conserva las referencias a la nota elegida y revisa DocumentsService antes de modificar el editor.

[Fuente del recorrido](../../../apps/web/src/app/smartrotom/notas/_hooks/useNotesData.ts) · [Ficha en Ohara](obsidian://open?vault=Ohara&file=01%20-%20Proyectos%2FBoffMedia%2FPixelmon%20Wingull%2FApps%20de%20SmartRotom%2FSmartRotom%20%C2%B7%20Notas.md).
