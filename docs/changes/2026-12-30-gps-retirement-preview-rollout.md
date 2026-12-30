# GPS retirado — despliegue y cierre Preview

Proyecto mujwsfhkocsuuahlrssn verificado ACTIVE_HEALTHY, rama preview. Preflight correcto: pgcrypto disponible, revisión de ingesta 29ceeab3f8c07a6a8f369491299a5ee8, nueve guards de privacidad, cero orgs 3B/lifecycle habilitadas. Migración f4df321766ac8a69ac24b7848b7f2ef84d899dc475dc6acd3d317e641b03abd8 instalada sin retirar datos.

Verificación posterior: ocho guards de inserción/actualización, uno de recibos y dos de DELETE, tablas privadas con ACL/RLS correctas, cero marcas/decisiones. Comprobación HTTP real de la RPC mediante servicio y runtime existente: 200, gps_withdrawal_check, withdrawn:false, sin recibo de persistencia. No se generaron sesiones ni tokens runtime ni se expusieron hashes de sesión o claves. Los borrados directos de posición/recibo fueron rechazados en una transacción revertida.

Integridad previa: 32435 posiciones canónicas, 17 candidatas, 32418 conservadas con huella 332bb598972ee637896181f779700f19. Cinco legacy con huella 8d15eece77e3d61ca91ad9400618651c; marcador de febrero 860679bc55a948567f11d5964a33fcff. Cero eventos y 17 recibos. No se repitieron las auditorías de clasificación histórica: se utiliza el manifiesto exacto ya acreditado.

Gate HTTP GEOFIELD_GPS_RETIREMENT_ENABLED=true configurado solo para target preview/gitBranch preview. 3B permanece apagada. Código se publica después de instalar su dependencia SQL; no se activa retención ni archivo.

Estado al preparar este commit: retirada aún no ejecutada; quedan verificación Ready/SHA y ejecución del lote aprobado. El cierre posterior registrará resultados reales, sin anticiparlos.

Registro remoto de instalación: 20261230111845. El archivo SQL local conserva su versión de preparación 20261229220104.
