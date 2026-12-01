# Mapa Wingull

Abre el mapa de Wingull por WebExterna. La ruta declara el host del mapa. [Catálogo SmartRotom](../smartrotom.md).

Ruta `/smartrotom/mapa`, adaptador `MapaWingull`. Esta entrada delega en el destino asociado. Comprueba la entrada y la disponibilidad del destino por separado. [Ruta](<../../../apps/web/src/app/smartrotom/(redirects)/mapa/page.tsx>).

Implementación en `648220a9a`.

## Punto de integración y diagnóstico

La ruta canónica `/smartrotom/mapa` monta un iframe con carga diferida hacia `https://mapawingull.boffmedia.es`, mediante `WebExterna`. Boffmedia mantiene la entrada del teléfono y el contenedor. El origen del mapa sirve su contenido, controles y estado. La ruta no solicita un mapa a la API de SmartRotom ni transmite explícitamente el UUID en la URL. La disponibilidad y actualidad de las capas requiere confirmación del operador. [Componente compartido](../../../apps/web/src/components/smartrotom/WebExterna.tsx) · [Ficha en Ohara](obsidian://open?vault=Ohara&file=01%20-%20Proyectos%2FBoffMedia%2FPixelmon%20Wingull%2FApps%20de%20SmartRotom%2FSmartRotom%20%C2%B7%20Mapa%20Wingull.md).

- Si el icono falta, empieza por `AppList` y las asignaciones del jugador. Si se abre el teléfono y el área aparece vacía, separa carga del iframe, disponibilidad del destino y permiso de incrustación del sitio externo.
- Si cambia el sitio del mapa, modifica el destino de `MapaWingull` conservando la ruta del teléfono. Cambiar `WebExterna` afecta también a Navegador y Showdown. [Asignaciones](../smartrotom.md) · [Navegador](navegador.md) · [Showdown](showdown.md).
