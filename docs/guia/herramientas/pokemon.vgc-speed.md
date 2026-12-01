# Niveles de velocidad VGC

Compara velocidades para un reglamento de Champions. La API decide qué opciones se ofrecen y el paquete calcula o compara cifras en ambos hosts. [Catálogo](../herramientas.md) · [Ficha de uso en Ohara](obsidian://open?vault=Ohara&file=01%20-%20Proyectos%2FBoffMedia%2FDominios%2FFichas%20de%20herramientas%2FNiveles%20de%20velocidad%20VGC.md).

- Identidad `pokemon.vgc-speed`. Entrada web `/pokemon/vgc/speed`. En el escritorio se abre desde Herramientas por el mismo ID. [Ruta web](<../../../apps/web/src/app/(boffmedia)/(herramientas)/pokemon/vgc/speed/page.tsx>) · [Registro de escritorio](../../../apps/desktop/src/tool-host.ts).
- El manifiesto declara API. Conserva especie, forma y formato al consumir los datos.
- Para cambiar la pantalla, empieza en `SpeedTiersView` y conserva el contrato de montaje, navegación y capacidades en ambos hosts. [Componente](../../../packages/tools/pokemon/src/vgc/speed/_components/SpeedTiersView.tsx) · [Manifiesto](../../../packages/tools/pokemon/src/tools.ts) · [Patrón compartido](../herramientas.md#añadir-o-cambiar-una-herramienta).

Implementación contrastada en `648220a9a`. Consulta [publicaciones](../despliegues.md) para la versión ofrecida en cada host.

## Del reglamento a las dos vistas

`SpeedPageContent` solicita reglamentos y vuelve a pedir `getChampionsSpeedTiers` al cambiar la selección. El controlador resuelve el ID corto a `formatId`, devuelve 404 si no existe y delega la lista legal y los valores de referencia en `VgcService.getSpeedTiers`. `VgcRouted` proporciona navegación de URL en web y `VgcRoot` presta navegación en memoria en escritorio. La pestaña se conserva en `tab`. El reglamento y el rival elegido viven en estado de pantalla. [Pantalla](../../../packages/tools/pokemon/src/vgc/speed/_components/SpeedTiersView.tsx) · [Cliente API](../../../packages/tools/pokemon/src/vgc/service.ts) · [Controlador](../../../apps/api/src/api/boffmedia/herramientas/pokemon/vgc/vgc.controller.ts) · [Navegación](../../../packages/tools/pokemon/src/vgc/routing.tsx).

En **niveles**, `SpeedTiersTab` busca por nombre, ordena columnas e indica quién queda por encima, igual o por debajo de una referencia de especie o una velocidad manual. Recalcula a nivel 50, 31 IV y los cuatro escenarios de 0/252 EV con naturaleza neutra o favorable. La comparación usa modificadores en orden etapa → Pañuelo Elegido → Viento Afín → parálisis, con truncamiento en cada paso. Bloquea la columna de Pañuelo cuando la forma tiene objeto obligatorio. En **comparación**, `SpeedMatchupTab` preselecciona la velocidad máxima del rival de la API, admite una cifra manual y compara con hasta seis miembros. `compareSpeed` ordena por magnitud y no aplica inversión de orden de Espacio Raro. [Tabla](../../../packages/tools/pokemon/src/vgc/speed/_components/SpeedTiersTab.tsx) · [Comparación](../../../packages/tools/pokemon/src/vgc/speed/_components/SpeedMatchupTab.tsx) · [Cálculo](../../../packages/tools/pokemon/src/vgc/speedCalc.ts).

## Cambiar una regla o investigar una diferencia

Para añadir un modificador, amplía `Modifiers`, conecta el control en `SpdModifiers` y conserva la semántica de velocidad base frente a efectiva. Comprueba los consumidores `computeSpeeds` y `calcEffective`. La tabla conoce el objeto obligatorio y la vía de cifra manual no lo deduce por especie. Si cambia la legalidad o el máximo precalculado, modifica la fuente del servidor y el DTO antes de tocar el cálculo de pantalla. [Controles](../../../packages/tools/pokemon/src/vgc/speed/_components/SpdKit.tsx).

| Observa | Distingue y abre |
|---|---|
| Falta una especie en ambos hosts | Compara reglamento, `formatId` y lista de `getChampionsSpeedTiers`. Una regla de cálculo no añade especies a la lista servida. |
| Una comparación manual da empate | Confirma si los dos valores efectivos coinciden tras aplicar `applyMods`. Por ejemplo, 100 con Viento Afín da 200 frente a 200 sin modificar. |
| Una pestaña cambia al abrir la herramienta desde otro host | Separa el estado de navegación de `VgcRoot` de la selección de reglamento y del estado local en `SpeedPageContent`. |
