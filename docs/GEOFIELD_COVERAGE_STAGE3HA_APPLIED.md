# 3H-A aplicada: captura del vínculo de origen

11 de diciembre de 2026. SQL exacto GEOFIELD_COVERAGE_STAGE3HA_REVIEW.sql autorizado/aplicado exclusivamente en Supabase Preview mujwsfhkocsuuahlrssn. Migración20261211212046. SHA2563a4e82090744cf2f84ba9c17ac5ca204b25b9195966134c2455c28c393d1690a.

Captura activa desde2026-12-11T21:20:46.983204+00:00, equivalente a11/12/2026 16:20:46 America/Guayaquil.15 observaciones iniciales coinciden con las15 geofences:9 con vínculo de origen y6 nulas explícitas. source_created_at coincide con el timestamp de prioridad actual de cada fuente; no se utiliza para retrotraer la observación. Actor inicial desconocido. RLS/cero políticas y helpers sin ejecución directa verificados; no lector ni cambios al mapa.

Verificación nativa en Test Limite Org, completamente revertida: cambio de created_at y retorno al valor original producen dos versiones enlazadas; referencia cruzada rechazada sin dejar versión; tres guardias de inmutabilidad y21 operaciones de roles denegadas. Conteo final15. Test Limite Org tiene0 geocercas de origen, por lo que no se creó ninguna ni se afirmó una prueba positiva de relink allí. Esa operación tiene evidencia sintética local en los65 controles PostgreSQL17.5 WASM. No se probó una carrera nativa de escritores.

Huellas de geofences, geocercas, asignaciones, versiones de geometría/asignación y triggers anteriores idénticas antes/después. Se conservan15 geocercas de mapa y30.411 posiciones. Capturas3D/3G no se alteraron. Sin filas de prueba persistidas, ubicación nueva, publicación web, APK ni Producción.

Asesores: WARN sin cambios; INFO RLS sin políticas110→112 corresponde a las dos tablas nuevas deliberadamente cerradas. Referencia: https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy . No se conceden políticas para ocultar este aviso.

Evidencia privada: outputs/GEOFIELD_COVERAGE_STAGE3HA_APPLIED.json y GEOFIELD_COVERAGE_STAGE3HA_REMOTE_VERIFY.sql. La parada conservadora no se ejecutó y requiere autorización independiente. Antes de la primera observación o después de una futura parada, el vínculo histórico permanece desconocido. Siguiente3H-B: lectura autenticada del puente y composición con los historiales existentes, sin sustituir referencias actuales ni afirmar todavía recálculo GPS histórico.
