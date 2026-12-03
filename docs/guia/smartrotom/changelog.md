# Novedades de SmartRotom

Abre el changelog para consultar cambios del producto. [Catálogo SmartRotom](../smartrotom.md).

- Ruta canónica `/smartrotom/changelog`. Entrada de sistema. [Entrada](../../../apps/web/src/app/smartrotom/changelog/page.tsx).
- Superficie de sistema con ruta propia. Su componente consume el dominio de changelog de Boffmedia. Símbolo de entrada o consulta `SmartRotomChangelogPage`.

Implementación en `648220a9a`. Consulta el [flujo de asignaciones](../smartrotom.md) para investigar disponibilidad y el [dossier](../wingull.md) para contexto de Wingull.

## Comportamiento y mantenimiento

La ruta envuelve SmartRotomChangelog. Para cambiar la presentación conserva la procedencia del feed y la separación de las novedades de otras superficies. Una nota visible no demuestra qué compilación ejecuta el teléfono; para esa hipótesis usa evidencia de despliegue.

[Fuente del recorrido](../../../apps/web/src/app/smartrotom/changelog/_components/SmartRotomChangelog.tsx) · [Ficha en Ohara](obsidian://open?vault=Ohara&file=01%20-%20Proyectos%2FBoffMedia%2FPixelmon%20Wingull%2FApps%20de%20SmartRotom%2FSmartRotom%20%C2%B7%20Novedades%20de%20SmartRotom.md).
