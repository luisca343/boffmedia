# Calculadora de daño VGC

Configura atacante, defensor, movimiento y condiciones para consultar el rango de daño. Ficha para jugadores y colaboradores. [Catálogo](../herramientas.md).

- Identidad `pokemon.vgc-calc`. Entrada web `/pokemon/vgc/damage-calculator`. En el escritorio se abre desde Herramientas por el mismo ID. [Ruta web](<../../../apps/web/src/app/(boffmedia)/(herramientas)/pokemon/vgc/damage-calculator/page.tsx>) · [Registro de escritorio](../../../apps/desktop/src/tool-host.ts).
- La API aporta legalidad y datos. El cálculo es local y puede funcionar con el reglamento en caché. Cambiar parámetros afecta los conjuntos de datos de Pokémon y la representación de cálculos compartibles.
- Para cambiar la pantalla, empieza en `DamageCalculatorView` y conserva el contrato de montaje, navegación y capacidades en ambos hosts. [Componente](../../../packages/tools/pokemon/src/vgc/damage-calculator/_components/DamageCalculatorView.tsx) · [Manifiesto](../../../packages/tools/pokemon/src/tools.ts) · [Patrón compartido](../herramientas.md#añadir-o-cambiar-una-herramienta).

Implementación contrastada en `648220a9a`. Consulta [publicaciones](../despliegues.md) para la versión ofrecida en cada host.

## Diagnóstico y cambio

DamageCalculatorView usa un store propio y sincroniza la URL con useCalcUrlSync. calcDamage adapta el cálculo de reglas y campo. Para añadir una condición conserva qué representa en store, URL y adaptador. Si el enlace abre otra configuración, separa hidratación de URL y cálculo final.

[Fuente del recorrido](<../../../packages/tools/pokemon/src/vgc/damage-calculator/_lib/smogonAdapter.ts>) · [Ficha en Ohara](obsidian://open?vault=Ohara&file=01%20-%20Proyectos%2FBoffMedia%2FDominios%2FFichas%20de%20herramientas%2FCalculadora%20de%20da%C3%B1o%20VGC.md).
