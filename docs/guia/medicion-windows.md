# Dos objetivos del 99 % para Windows

[Entrada](README.md) · [Piloto de packs](revision-piloto.md)

Acuerdo de Luisca del 26-11-2026. Tauri se eligió por velocidad y bajo consumo. Los resultados se publicarán por objetivo cuando exista evidencia de ejecución.

El [cierre del piloto](revision-piloto.md#cierre-comunicado-por-luis) acredita la confirmación general del propietario sobre las funcionalidades publicadas. Ambos porcentajes quedan sin medición acreditada. Las filas conservan el estado histórico de la muestra.

## Compatibilidad entre versiones de packs

Una fila representa **app soportada × entorno Windows × pareja de versiones de pack × caso aplicable**. Empieza en Windows 11 x64 con WebView2. Añade Windows 10 x64 cuando figure como soportado. Usa una versión anterior publicada y la candidata para las que se disponga de binario y evidencia de canal. Registra la versión de Minecraft, loader y Java con el manifiesto. El [workflow de escritorio](../../.github/workflows/desktop-release.yml) permite identificar el destino Windows x64.

| Caso mínimo | Resultado esperado | Ejecución en app instalada |
|---|---|---|
| V1 y v2 en limpio | Marcador y archivos corresponden a la versión instalada. | Pendiente |
| V1 → v2 | V2 activa. Se retiran solo los gestionados intactos que salen del pack. | Pendiente |
| Actualización con datos del jugador | Persisten archivos propios, opciones, mundos y archivos gestionados que el jugador cambió. | Pendiente |
| Opcionales y cambio de loader | Persiste la elección cuando aplica. Los requisitos se resuelven según el manifiesto. | Pendiente |
| Manifiesto anterior y campo nuevo | Cada app interpreta versiones comprensibles según el contrato y muestra error reconocible cuando aplica. | Pendiente |
| Fallo de red, disco o permisos, seguido de reintento | La fase explica el fallo. El resultado final e historial corresponden al estado efectivo. | Pendiente |
| Arrancar el pack | El juego inicia con la versión, loader y ámbito de archivos esperados. | Pendiente |

Las plataformas ajenas a Windows quedan fuera por alcance. El renderer simulado y el binario de desarrollo se registran como diagnóstico. Un loader o tipo de pack excluido requiere criterio de soporte y justificación por fila.

## Paridad funcional web y escritorio

Una fila representa **herramienta compartida × flujo funcional × condición de acceso o red aplicable × entorno Windows**. Registra SHA web, versión de escritorio, navegador, WebView2 e insumos de prueba. Mide el resultado observable de la misma acción en ambos clientes. Se localizaron 24 entradas mediante `registerTools`, los manifiestos y sus rutas web en `648220a9a`. Todas quedan pendientes de ejecución comparada.

| Dominio | Entradas verificadas en código | Ejemplos de flujos a medir |
|---|---|---|
| Hytale | `hytale.seeds` | Abrir semilla, mover mapa, cancelar cálculo y recuperar carga del motor. |
| Minecraft | `minecraft.schematic-compat`, `minecraft.schematic-viewer`, `minecraft.seeds` | Importar, visualizar, convertir, buscar y guardar si corresponde. |
| MH Wilds | `mhwilds.planner`, `mhwilds.tree`, `mhwilds.bestiary`, `mhwilds.armor`, `mhwilds.wishlist` | Buscar, filtrar, editar y recuperar datos locales tras reinicio. |
| Pokémon | `pokemon.pmdsky`, `pokemon.tcgpocket`, `pokemon.vgc-calc`, `pokemon.vgc-speed`, `pokemon.vgc-meta`, `pokemon.vgc-tracker` | Búsqueda, cálculo, registro, consulta API y recuperación de sesión según el flujo. |
| Ficus Simulator | `pokemon.battlesim`, `pokemon.teambuilder` | Equipo, combate y reproducción según disponibilidad común. El relay de Showdown se habilita solo en el [adaptador web](<../../apps/web/src/app/(boffmedia)/(herramientas)/pokemon/battlesim/_components/BsimRouted.tsx>), por lo que ese flujo sale del denominador común. |
| Mewgenics | `misc.mewgenics-codex`, `misc.mewgenics-builder` | Consulta, configuración, guardado y enlaces. |
| Otras | `misc.sorteos`, `misc.keys`, `misc.steamfree`, `misc.biblioteca`, `misc.myrient` | Sorteo y exportación, acceso BOFF_ADMIN para claves, enlaces y descargas con los permisos previstos. |

El diálogo nativo al guardar y la descarga del navegador se evalúan por los bytes obtenidos y el resultado de cancelar. En flujos con API, verifica sesión anónima, sesión con acceso y recuperación de errores cuando apliquen. En flujos locales, verifica funcionamiento sin conexión una vez disponibles las dependencias locales. Lee el [registro desktop](../../apps/desktop/src/tool-host.ts) para localizar capacidades de cada herramienta.

## Cómputo y evidencia

Cada fila aplicable vale uno. Resultado = aprobadas / aplicables × 100. Cobertura = (aprobadas + fallidas) / aplicables × 100. Fallidas, bloqueadas y pendientes permanecen en ambos denominadores. Cada exclusión documenta motivo, fecha y criterio de soporte. Conserva una fila por caso con enlaces a los reintentos. Captura versión, resultado esperado y observado, fecha y evidencia depurada. El porcentaje alcanzado queda pendiente en ambos objetivos.
