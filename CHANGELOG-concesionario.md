# Historial del concesionario de Wingull

## Integración con Vehicle Pack 0.4.0 y Teras 0.5.5 · 29 de diciembre de 2026

- SmartRotom actualiza el garaje y la cabecera al abrir el teléfono en MCEF. Se sincronizan el catálogo, los pedidos y la selección del destino en el GPS.
- Starbank registra cobros y devoluciones por operación y permite recuperar el recibo cuando se pierde la respuesta. Los movimientos del juego se concilian con el saldo vigente.
- Para habilitar ventas se necesitan las migraciones 0052 y 0058, servidor autorizado, cuenta de servicio y tarifas configuradas. En una reversión se deben conservar los recibos y compensar solo las entregas perdidas aún sin devolver.

La etiqueta identifica la integración de web y API. El lanzador de escritorio conserva su numeración. No se ha desplegado esta entrega.

## Integración local de Vehicle Pack 0.5.0-beta.1

- Gobierno incorpora los oficios de gruista y conductor de autobús. Starbank añade el registro de servicios, operaciones y justificantes.
- La rama de plataforma reserva 0055 a 0057 para VGC. En esta rama los recibos de vehículos usan 0058 y los servicios usan 0059. Antes de migrar una base procedente de otra rama, conciliar las tablas y sus recibos con el historial de Drizzle.
- Las miniaturas por acabado se sirven desde `public/smartrotom/garaje`, fuera de Git. Las vistas de referencia se importan desde `vial/_art`. Verificar los recursos públicos al preparar otra instalación.
- Para ensayar cobros hay que apuntar juego y API al mismo mundo de pruebas y configurar las cuentas de ensayo. No utilizar credenciales ni fondos de producción.
