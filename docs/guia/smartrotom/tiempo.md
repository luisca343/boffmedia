# Tiempo

Consulta clima y hora de Minecraft. [Catálogo SmartRotom](../smartrotom.md).

- Ruta canónica `/smartrotom/tiempo`. App para jugadores según asignación y permisos. [Entrada](../../../apps/web/src/app/smartrotom/tiempo/page.tsx).
- WingullService.getWeather obtiene el estado y el hook avanza el reloj local. Si la pantalla difiere del juego, comprueba primero el dato de red. Símbolo de entrada o consulta `useGetWeather`. [Módulo API](../../../apps/api/src/api/smartrotom/wingull).

Implementación en `648220a9a`. Consulta el [flujo de asignaciones](../smartrotom.md) para investigar disponibilidad y el [dossier](../wingull.md) para contexto de Wingull.

## Comportamiento y mantenimiento

useGetWeather lee WingullService.getWeather y avanza localmente el reloj entre lecturas. Un error conserva el valor anterior. Ante diferencia, comprueba la respuesta y la fase del reloj local. Para cambiar la forma de refrescar, conserva la distinción entre fecha recibida y avance de pantalla.

[Fuente del recorrido](../../../apps/web/src/app/smartrotom/tiempo/_hooks/useGetWeather.ts) · [Ficha en Ohara](obsidian://open?vault=Ohara&file=01%20-%20Proyectos%2FBoffMedia%2FPixelmon%20Wingull%2FApps%20de%20SmartRotom%2FSmartRotom%20%C2%B7%20Tiempo.md).
