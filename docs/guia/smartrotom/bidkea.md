# Bidkea

Tienda de muebles: mira cada pieza en 3D, mete varias en la cesta, págalas de una vez con StarBank y recógelas dentro del juego. La ropa se fue a Pull&Bewear. [Catálogo SmartRotom](../smartrotom.md).

- Ruta canónica `/smartrotom/bidkea`. App para jugadores según asignación y permisos. [Catálogo](../../../apps/web/src/app/smartrotom/bidkea/page.tsx) · [marco común](../../../apps/web/src/app/smartrotom/bidkea/layout.tsx).
- Rutas: `/` (Catálogo) y `/recogida`. Una pieza se abre con `?pieza=<slug>` en cualquier sección y la búsqueda vive en `?q=`. Atrás cierra la pieza.
- La API vive en el módulo `smartrotom/bidkea` ([controlador](../../../apps/api/src/api/smartrotom/bidkea/bidkea.controller.ts)): `GET catalogue` es público; `POST checkout` y `GET orders` exigen sesión con jugador vinculado.

Rediseño «Tablero», 2026-12 (SL1: el ciclo de compra completo). Plan y pendientes en `.sdd/staging-bidkea/` (solo en el clon local).

## Qué ve el jugador

- **Catálogo**: rejilla de fotos fijas (nunca un 3D vivo) en el orden del archivo de catálogo, con medidas en bloques, nombre, descripción, precio y «+». Filtro por estancia (solo las que tienen piezas), orden y búsqueda sin tildes. Estados propios para cargando, fallo con «Reintentar», tienda vacía y sin resultados. Una nota punteada avisa de la mudanza a Pull&Bewear hasta que se pulsa «Entendido».
- **Pieza**: panel al lado de la rejilla (pantalla completa por debajo de 760 px). El modelo 3D carga solo sobre la foto; girar a pasos de 30°, «Girar solo», «Escala» (maniquí y suelo en bloques) y «Ver en grande». Medidas, cantidad y «Añadir a la cesta».
- **Cesta**: panel lateral (hoja inferior en estrecho). Precios siempre en vivo, total, saldo y «Te quedará». Sin saldo suficiente dice cuánto falta y ofrece «Abrir StarBank» sin enviar nada. «Pagar» es un solo cobro; al pagar sale el sello «Pagado» con el pedido y el nuevo saldo.
- **Recogida**: lo pagado espera por pedido y no caduca, con las 20 últimas entregas al lado. «Recoger todo» solo funciona dentro del juego. En el navegador se explica dónde recoger.

## Reglas

- **El servidor pone los precios**: el cliente envía slug y cantidad (1-99), nunca un precio ([checkout.service](../../../apps/api/src/api/smartrotom/bidkea/services/checkout.service.ts)).
- **Un cobro por intento**: cada pago lleva una clave que el navegador guarda hasta saber el resultado. Repetir con la misma clave devuelve el mismo pedido y no cobra dos veces; tras un rechazo se usa una clave nueva ([useCheckout](../../../apps/web/src/app/smartrotom/bidkea/_hooks/useCheckout.ts)).
- **Entrega**: `darCaja("bidkea")` pide al servidor lo que se debe y el mod lo entrega en dos fases. Solo se llama si el mod anuncia `cajaSkinDelivery`; un mod antiguo muestra «Actualiza el mod de Teras» y no reclama nada. Con el inventario lleno, el «Paquete» cae a los pies del jugador.
- **La cesta es local**: slug y cantidad en `localStorage` por jugador (`bidkea.cesta.<uuid>`). Al cargar el catálogo, las piezas retiradas salen de la cesta con un aviso.

## Mantenimiento

- **Añadir una pieza**: entrada en [catalogue.json](../../../apps/api/src/seed/bidkea/catalogue.json), exportación OBJ/MTL/PNG en `public/smartrotom/bidkea-src/<slug>/`, después `pnpm build:bidkea-assets` (GLB ≤ 600 KB, foto ≤ 60 KB) y `pnpm --filter api seed:bidkea`. Quitar una entrada la desactiva, nunca la borra.
- **Aspecto**: tokens `bk-*` y variantes `bkq-*` (consultas de contenedor sobre `.bk-app`) en `apps/web/tailwind.config.ts`. Archivo e IBM Plex Mono autoalojadas. Sistema de diseño SmartRotom: nada de `@boffmedia/ui`.
- **Textos**: espacio `bidkea` en `apps/web/locales/{es,en}/smartrotom/bidkea.json`. Los nombres y descripciones de las piezas solo en español.
- **Interruptor**: la fila `bidkea` de `rotom_apps` sigue con `active = 0` hasta que pase la prueba de entrega en dev.

[Ficha en Ohara](obsidian://open?vault=Ohara&file=01%20-%20Proyectos%2FBoffMedia%2FPixelmon%20Wingull%2FApps%20de%20SmartRotom%2FSmartRotom%20%C2%B7%20Bidkea.md).
