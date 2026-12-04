# Fase 8A: uso de Operations

Preparado localmente el 4 de diciembre de 2026. Pendientes: autorización del SQL exacto, aplicación exclusivamente en Supabase Preview `mujwsfhkocsuuahlrssn`, publicación en rama preview y piloto autenticado. No acredita preparación de Producción ni completa toda la Fase 8.

## Entregable

Panel de consulta manual en Productividad para propietarios y administradores, en ES/EN/FR, con períodos móviles de 7, 30 o 90 días. API GET autenticada y función SQL de lectura; sin procesos periódicos. Conserva separación Preview/Producción.

Cuenta órdenes creadas, avances por estado actual de revisión, respuestas de formularios, incidencias, referencias de fotos de avances y cuentas que registraron capturas. No suma cantidades de unidades distintas. Los contribuyentes se deduplican entre avances, formularios e incidencias; no representan todos los usuarios de la organización.

Intervalo UTC semiabierto [desde, hasta), calculado por el servidor; presentación en hora local. Los cambios posteriores de revisión afectan el desglose actual. No incluye pendientes locales. Fotos: solo referencias recibidas de avances y bytes declarados; no equivalen a almacenamiento o transferencia facturados y no incluyen todas las fotos del producto.

Costo y moneda permanecen null, con estado not_measured. No cambia Paddle, planes, precios, suscripciones ni facturación. La medición económica y las decisiones comerciales quedan pendientes.

## Permisos y límites

Reutiliza require_recurrence_reader: organización activa, pertenencia vigente y propietario/administrador. Solo service_role ejecuta la función; actor derivado del token en la API, nunca del cuerpo. Sin acceso directo de anon/authenticated. Consulta agregados, sin nombres, notas ni enlaces privados. Cache deshabilitada; resultados borrados al cambiar organización, período o perder conexión.

No agrega índices ni tablas; fuentes grandes pueden alcanzar el timeout y devolver error sin resultado parcial. No se ha medido rendimiento con volumen de Producción.

## Validación

19 controles PostgreSQL en base desechable, aislada sin red, con esquemas mínimos y datos sintéticos: permisos, aislamiento, períodos, deduplicación, lecturas y reversión/reaplicación. No sustituye piloto con el esquema completo de Preview.

51 pruebas de API/interfaz y regresión de Productividad aprobadas. Compilación Vite aprobada, con avisos existentes de tamaño de paquetes y Browserslist. Inspección visual local en español aprobada con fixture sintético, explícitamente rotulado; ES/EN/FR comprobados en pruebas automatizadas.

El piloto remoto debe consultar un período como owner/admin, comprobar denegación a tracker y contrastar los agregados. No necesita móvil conectado. La automatización permanente sigue fuera de alcance.

## Reversión

Retirar el panel/API y ejecutar el DROP de la función nueva. No borra registros operativos. No aplicar la reversión mientras el panel siga publicado.
