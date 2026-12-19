# Trackers con asignación activa en el consumo informativo

Entrega local posterior a 8C. Facturación puede comparar el contador vigente de trackers con los cuatro cupos propuestos, sin alterar el plan contratado ni aplicar nuevos bloqueos. No añade servicios, tablas, SQL o trabajos.

Fuente: `public.v_billing_panel.trackers_used`, cuya definición técnica autorizada usa `count_active_trackers(org_id)`: identidades tracker distintas con alguna asignación `active=true`. No es número de dispositivos conectados, personas que enviaron GPS recientemente o colaboradores con avances; varias asignaciones de una identidad cuentan una vez. La vista y su permiso service_role ya existen según el inventario estructural autorizado. No se consultaron sus filas remotas en esta entrega.

La API sigue autenticando al administrador y verificando doble membresía mediante la función 8C antes de leer capacidad. Selecciona exclusivamente org_id y trackers_used, filtra por la organización autenticada y rechaza cualquier fila de otra organización o contador inválido. Sin fila, con valor nulo o con fuente no disponible conserva Sin medición. Un cero auténtico se conserva como cero.

Compatibilidad: la medición adicional requiere `include=trackers` explícito. El cliente nuevo lo envía; solicitudes antiguas mantienen la respuesta 8C anterior, evitando romper su validación estricta. La versión de la base y su función no se modifican. El panel muestra la definición del contador en ES/EN/FR; el resto de métricas pendientes sigue sin medición.

Controles imprescindibles: identidad/organización, diferencia entre cero y desconocido, datos corruptos, acceso denegado antes de leer la vista y compatibilidad de solicitudes antiguas. Compilación aprobada. Sin piloto remoto, datos nuevos, consultas de consumo a Preview, instalación SQL o publicación.

No mide todavía GPS, almacenamiento, transferencias o generación automática de informes. No activa retención, admisión Gratis, bloqueos, cobros, suscripciones o trabajador permanente. Para mostrarlo en Preview solo falta publicar el commit de esta entrega, con autorización del usuario.
