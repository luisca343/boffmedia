# Wigglypop

Filtra anuncios y consulta objetos. Los recorridos de compra, venta, carrito y seguimiento usan secciones distintas. [Catálogo SmartRotom](../smartrotom.md).

- Ruta canónica `/smartrotom/wigglypop`. App para jugadores según asignación y permisos. [Entrada](../../../apps/web/src/app/smartrotom/wigglypop/page.tsx).
- El catálogo y estado de los anuncios pertenecen al módulo Wigglypop. Reutiliza el flujo de anuncio y contrasta permisos de comprador y vendedor. Símbolo de entrada o consulta `WigglypopPage`. [Módulo API](../../../apps/api/src/api/smartrotom/wigglypop).

Implementación en `648220a9a`. Consulta el [flujo de asignaciones](../smartrotom.md) para investigar disponibilidad y el [dossier](../wingull.md) para contexto de Wingull.

## Comportamiento y mantenimiento

cartStore guarda la intención en localStorage y las consultas manejan el estado del mercado. Si se añade una opción de carrito, conserva la lectura del estado anterior y evita confundirlo con pago. Si persiste un artículo en el carrito pero no figura en Compras, distingue selección local y respuesta de la operación.

[Fuente del recorrido](../../../apps/web/src/app/smartrotom/wigglypop/_stores/cartStore.ts) · [Ficha en Ohara](obsidian://open?vault=Ohara&file=01%20-%20Proyectos%2FBoffMedia%2FPixelmon%20Wingull%2FApps%20de%20SmartRotom%2FSmartRotom%20%C2%B7%20Wigglypop.md).
