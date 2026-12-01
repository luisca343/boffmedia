# Bidkea

Elige un objeto decorativo y visualízalo en 3D. [Catálogo SmartRotom](../smartrotom.md).

- Ruta canónica `/smartrotom/bidkea`. App para jugadores según asignación y permisos. [Entrada](../../../apps/web/src/app/smartrotom/bidkea/page.tsx).
- Usa Canvas de React Three Fiber y recursos OBJ/MTL. Para ampliar el catálogo, conserva el vínculo entre modelo, materiales y rutas estáticas. Símbolo de entrada o consulta `BidkeaMenu`.

Implementación en `648220a9a`. Consulta el [flujo de asignaciones](../smartrotom.md) para investigar disponibilidad y el [dossier](../wingull.md) para contexto de Wingull.

## Comportamiento y mantenimiento

BidkeaMenu selecciona la pieza y ArmourerModel carga sus recursos 3D. Para añadir un objeto conserva la relación entre los nombres del modelo, material y textura que resuelve el host de assets. Si un solo objeto queda en blanco, separa el catálogo de selección de la carga OBJ/MTL.

[Fuente del recorrido](../../../apps/web/src/app/smartrotom/bidkea/page.tsx) · [Ficha en Ohara](obsidian://open?vault=Ohara&file=01%20-%20Proyectos%2FBoffMedia%2FPixelmon%20Wingull%2FApps%20de%20SmartRotom%2FSmartRotom%20%C2%B7%20Bidkea.md).
