# 7M-B aplicada en Preview

2026-12-13. Autorización explícita para GEOFIELD_AUTOMATION_STAGE7MB_REVIEW.sql exclusivamente en mujwsfhkocsuuahlrssn. SHA256 5dfc16bd24b4881e4730716cc68d2729d6ef59ee39f31005dbfafb78cefbd400. apply_migration exitoso, versión remota 20261213153321.

Ambas RPC instaladas SECURITY DEFINER con search_path vacío, UTC, lock_timeout 2s y statement_timeout 15s. EXECUTE solo service_role; anon/authenticated denegados. Helper receipt SECURITY INVOKER, sin ejecución concedida a roles de aplicación. Tabla de procedencia vacía, RLS activo, cero políticas y privilegios cerrados.

Antes/después: nueve trabajos MD5 3919db8968cdcb964067bf7199d076b8; seis órdenes 93922c8f1f163bce621043652e507949; tres revisiones de plantilla 2b9512bad9ea8a118425afbd6ebc310d. Funciones previas MD5 094f4444d518250da0f7b4bbf400c90a. Todas las huellas iguales.

Recuperación administrativa con operación inexistente en transacción normal: P0002 not_found esperado, sin escritura. Prueba anon: 42501 permission denied en recuperación. La recuperación administrativa toma bloqueos FOR SHARE, por lo que requiere una transacción normal; BEGIN READ ONLY produce 25006 antes de la lectura y no es un modo soportado para esa RPC. No se crearon solicitudes ni informes durante esta instalación. El piloto autenticado positivo y la capa HTTP/interfaz siguen pendientes para 7M-C. Sin publicación, cron, ubicación, Android ni Producción.
