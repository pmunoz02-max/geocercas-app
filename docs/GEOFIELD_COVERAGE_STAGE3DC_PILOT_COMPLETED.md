# 3D-C: publicación y piloto de lectura completados

11 de diciembre de 2026, exclusivamente Preview `mujwsfhkocsuuahlrssn`.

SQL exacto autorizado aplicado como migración `20261211142309`, SHA256 `91ebbda351ce3222d2e8320f2e98ce8a2b035735486cc14183414922330a456c`. Commit `c6507609de7ff038e52c6b36ef66638e358bdbe5` publicado en preview; despliegue `dpl_3V2ZpdGjeTiozzcWY1aqTwtG7RDq` READY. Interfaz comprobada en `https://preview.tugeocercas.com/cobertura-gps?lang=es`.

## Piloto autenticado

Sesión propietaria existente en Test Limite Org. Catálogo A/B cargado desde el historial. Geocerca B consultada al 11/12/2026 09:00 America/Guayaquil: versión 1 disponible, observada el 10/12/2026 23:17:17, con mapa. Consulta anterior al inicio, 10/12/2026 12:00: mensaje de geometría desconocida y sin polígono sustituto. Se restableció la consulta conocida y se dejó abierta para revisión.

No se crearon, editaron o borraron geocercas ni versiones de prueba. No se solicitaron ubicación, cámara o datos del dispositivo. Baja y parada se verificaron previamente con datos sintéticos locales; no se fingieron como escenarios de este piloto real, que cuenta solo con versiones iniciales.

## Verificación remota

RPC STABLE, SECURITY DEFINER, search_path vacío y zona UTC. Solo service_role ejecuta; anon/authenticated rechazados y actor sin membresía rechazado. Todas las tablas históricas mantienen acceso directo cerrado. Consulta SQL conocida/desconocida verificada sin escrituras. Asesores de seguridad mantienen sus conteos.

Final: 15 versiones con huella `3332a2084a95f9d228152dbc6982d54d`, 15 geocercas con huella `5a83b127cdfa8de24ab3471120e61b5e` y 30.411 posiciones GPS: mismos valores que antes de aplicar/publicar. No se ejecutó reversión ni se tocó Producción.

Evidencia privada local: `outputs/GEOFIELD_COVERAGE_STAGE3DC_PILOT_COMPLETED.json`. Permanecen documentadas las 79 pruebas HTTP/UI/SDK/regresión, 35 comprobaciones SQL y build de 2.707 módulos previos.

La entrega consulta geometrías observadas, no reconstruye asignaciones históricas ni reclasifica los puntos GPS. Esas limitaciones siguen explícitas en pantalla y en la revisión.
