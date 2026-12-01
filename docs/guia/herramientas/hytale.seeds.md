# Visor de semillas de Hytale

Introduce semilla, versión y posición para explorar el mapa. Ficha para jugadores y colaboradores. [Catálogo](../herramientas.md).

- Identidad `hytale.seeds`. Entrada web `/hytale/seeds`. En el escritorio se abre desde Herramientas por el mismo ID. [Ruta web](<../../../apps/web/src/app/(boffmedia)/(herramientas)/hytale/seeds/page.tsx>) · [Registro de escritorio](../../../apps/desktop/src/tool-host.ts).
- El pool de Web Workers del cliente ejecuta la generación. El adaptador Java es una referencia para desarrollo y contraste. Revisa el pool al cambiar cancelación o trabajo en paralelo.
- Para cambiar la pantalla, empieza en `HytaleSeedViewer` y conserva el contrato de montaje, navegación y capacidades en ambos hosts. [Componente](../../../packages/tools/hytale/src/seeds/HytaleSeedViewer.tsx) · [Manifiesto](../../../packages/tools/hytale/src/tools.ts) · [Patrón compartido](../herramientas.md#añadir-o-cambiar-una-herramienta).

Implementación contrastada en `648220a9a`. Consulta [publicaciones](../despliegues.md) para la versión ofrecida en cada host.

[Pool](../../../packages/tools/hytale/src/seeds/pool.ts) · [Adaptador Java](../../../services/hytale-seed-worker/README.md).

## Recorrido de mantenimiento

HytalePool encola trabajos por motor y centro, ejecuta el cálculo en módulos Worker y cancela trabajos en cola o activos por señal. El adaptador Java se usa para contrastar el generador; no interviene en ese flujo del cliente. Si se añade otro motor, conserva el identificador de motor por trabajo, el descarte de resultados cancelados y el reparto de zonas. Si falla al cargar la primera zona, sigue el worker y el motor. Si falla después de desplazar, observa la región pedida y las cancelaciones. pool.test.ts especifica cancelación y reutilización.

[Entrada del cambio](../../../packages/tools/hytale/src/seeds/pool.ts) · [Contrato o consumidor](../../../packages/tools/hytale/src/seeds/worker.ts) · [Fuente complementaria](../../../packages/tools/hytale/src/seeds/pool.test.ts) · [Ficha en Ohara](obsidian://open?vault=Ohara&file=01%20-%20Proyectos%2FBoffMedia%2FDominios%2FFichas%20de%20herramientas%2FVisor%20de%20semillas%20de%20Hytale.md).
