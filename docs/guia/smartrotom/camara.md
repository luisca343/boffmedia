# Cámara

Captura imágenes en Minecraft, revisa la previsualización y abre la galería. [Catálogo SmartRotom](../smartrotom.md).

- Ruta canónica `/smartrotom/camara`. App para jugadores según asignación y permisos. [Entrada](../../../apps/web/src/app/smartrotom/camara/page.tsx).
- InGameOnly limita el flujo de captura. takeScreenshot usa MCEF y useCameraGalleryStore mantiene la galería. Álbum es una sección con encabezado en esta referencia. Símbolo de entrada o consulta `CameraApp`.

Implementación en `648220a9a`. Consulta el [flujo de asignaciones](../smartrotom.md) para investigar disponibilidad y el [dossier](../wingull.md) para contexto de Wingull.

## Comportamiento y mantenimiento

CameraApp llama a takeScreenshot mediante MCEF y mantiene la galería a través de useCameraGalleryStore. Si la cámara está bloqueada en web, parte de InGameOnly. Si aparece la vista pero falla la captura, separa el resultado del puente del guardado en la galería. Una ampliación de Álbum necesita su propio contrato de datos.

[Fuente del recorrido](../../../apps/web/src/app/smartrotom/camara/page.tsx) · [Ficha en Ohara](obsidian://open?vault=Ohara&file=01%20-%20Proyectos%2FBoffMedia%2FPixelmon%20Wingull%2FApps%20de%20SmartRotom%2FSmartRotom%20%C2%B7%20C%C3%A1mara.md).
