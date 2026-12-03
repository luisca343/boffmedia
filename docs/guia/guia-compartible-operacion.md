# Identificar una publicación en servicio

¿Qué versión atiende al usuario que reporta un problema? Borrador para operación del 26-11-2026. Original editable en Git `docs/guia/guia-compartible-operacion.md`. Referencia de implementación `648220a9a`.

1. Identifica la superficie, entorno, fecha del informe y versión que vio el usuario. Si informa desde la app, registra también el canal y si el aviso era del ejecutable o del pack.
2. Pide al responsable de esa superficie la evidencia aplicada. En web y API, usa ejecución de despliegue y digest. En app, compara el feed con la versión instalada. En packs, abre el manifiesto ofrecido. En Wingull, consulta el registro de temporada.
3. Anota el estado con fecha y enlace a la evidencia. Si solo tienes un SHA integrado o un binario construido, deja explícita la fase que has verificado.

Responsables por función: publicación web/API, publicación de app, autoría de packs y operación de Wingull. Los costes agregados quedan pendientes hasta contar con un periodo y un alcance documentados. Los detalles del entorno se mantienen en el registro de operación. [Registro](despliegues.md).
