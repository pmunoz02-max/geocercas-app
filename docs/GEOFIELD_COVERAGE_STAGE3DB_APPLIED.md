# 3D-B aplicada: captura de versiones en Preview

Archivo exacto autorizado aplicado únicamente en Supabase Preview `mujwsfhkocsuuahlrssn`, migración `20261211041716`. SHA256 `db296ec3cff42ca03f683ce736043f145e3c90df93f7316cb7a08a46200c4324`.

Activación: 10 de diciembre de 2026, 23:17:16 America/Guayaquil (UTC `2026-12-11T04:17:16.981241+00:00`). No se atribuye geometría anterior a la primera observación.

Se guardaron 15 versiones iniciales, todas coincidentes con geometría, nombre y estado de las 15 geocercas. Captura y protección contra TRUNCATE habilitadas. Los tres helpers antiguos tienen referencias PostGIS cualificadas y search_path vacío. La captura privada conserva permisos cerrados; 12 intentos efectivos de acceso directo fueron rechazados.

Piloto SQL real en Test Limite Org, con rol service_role y transacción revertida: modificación de nombre, reconversión de geometría, nueva versión, actor desconocido y correspondencia con la fuente comprobados. Tras ROLLBACK permanecen exactamente 15 versiones. No sustituye una prueba web de sesión administrativa.

La huella de las geocercas permanece `5a83b127cdfa8de24ab3471120e61b5e`; las 30.411 posiciones GPS se conservaron. Advertencias search_path mutable 85→83; las demás categorías WARN mantienen sus conteos. INFO RLS sin políticas 107→108 por la nueva tabla privada cerrada de activación.

Evidencia privada: `outputs/GEOFIELD_COVERAGE_STAGE3DB_APPLIED.json`. Las 57 comprobaciones locales previas siguen documentadas en la revisión. No se ejecutó parada, se publicó frontend ni se modificó Producción. La integración de lectura/mapa histórico continúa pendiente.
