# Fase 7I-C — Interfaz de programaciones y piloto autenticado

2026-12-01. Exclusivamente Preview `mujwsfhkocsuuahlrssn`. Usa la API y las RPC 7I-B ya autorizadas y aplicadas; no requiere SQL adicional.

Productividad incorpora un panel ES/EN/FR para gestores web. Carga explícita de plantillas y programaciones, paginación keyset hasta 1000 elementos, detalle y auditoría. No inicia peticiones ni escrituras al montar. Se conserva el aislamiento lazy/Suspense/límite de errores de Productividad.

Crear usa una solicitud existente como plantilla inmutable. Introducir fechas locales, revisar la conversión a UTC y confirmar son pasos separados. La ventana es de uno a 1440 minutos; el despacho debe estar entre un minuto y 90 días en el futuro. Horas locales inexistentes o ambiguas por cambios horarios se rechazan. Se muestra zona y desplazamiento local en las fechas; el servidor conserva la autoridad temporal y revalida las fuentes.

Cancelar, despachar y marcar expirada requieren revisión y confirmación explícitas. Se envía la versión textual observada. Los botones de despacho/expiración respetan la ventana local, actualizada cada 15 segundos sin tráfico; el servidor decide finalmente. Despachar crea una solicitud sin ejecutar: no llama al trabajador, genera archivos ni sube objetos. El historial anterior permite ejecutar por separado.

Antes de cada escritura se conserva un UUID y el comando exacto en sessionStorage, separados por organización/usuario. Un resultado incierto bloquea otras escrituras y ofrece consulta del recibo o reintento de la misma operación. Recargar la pestaña restaura la operación. El recibo histórico se distingue del estado actual. Confirmación o rechazo definitivo de escritura permite preparar otra operación. No hay reintentos automáticos. Cerrar la pestaña puede eliminar este registro de sesión; el historial confirmado permanece en el servidor. No es una función offline.

Lecturas y escrituras no-store, contexto de usuario y organización validado, cancelación de peticiones al desmontar/cambiar de organización y limpieza de datos visibles ante denegación. Los validadores portables estrictos de comando/recibo/detalle son compartidos por API y navegador sin dependencias Node. La API conserva los cursores opacos y las verificaciones de permisos 7I-B.

Verificación inicial: 93 pruebas aprobadas en seis archivos (UI nueva, cliente, RPC/API 7I-B, historial, página e aislamiento de ruta). Incluye UUID/comando retenidos tras error y recarga, recuperación sin escritura, almacenamiento fallido/corrupto, separación de organizaciones, respuesta tardía, denegaciones, fechas y contratos con fixtures PostgreSQL. Build Vite: 2637 módulos; advertencias conocidas de tamaño y Browserslist. Evidencia `outputs/GEOFIELD_AUTOMATION_STAGE7IC_TESTS.json`.

Piloto autenticado pendiente de publicación de esta interfaz. Línea base remota: cero programaciones, cuatro solicitudes, tres artefactos y tres objetos privados. Se prevé crear y cancelar una programación, crear/despachar otra dentro de ventana y verificar auditoría/recuperación sin ejecutar el trabajador. Sin cron, cambios en Producción, APK/GPS ni cobros.
