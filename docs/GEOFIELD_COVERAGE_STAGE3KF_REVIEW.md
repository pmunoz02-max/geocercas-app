# 3K-F: CSV del contexto histórico consultado

Preparado el 12 de diciembre de2026, America/Guayaquil, como continuación funcional del plan maestro. Extiende3K-E con descarga local del resultado mostrado, sin otra lectura API, SQL nuevo ni modificación de fuentes.

Botón ES/EN/FR únicamente cuando existe resultado validado vigente de persona/fecha, detalle de pertenencia o composición GPS. Exportación en dos columnas campo/valor con rutas estables a consulta y todos los datos originales del contrato: estados/reasons, candidatas, pertenencias, versiones, huellas, intervalos, contadores, diagnósticos GPS/cuadrilla, y snapshot. Arrays vacíos[] y nulos literalesnull explícitos;0/false se serializan sin coerción a vacío. Timestamps originales UTC conservados y columnas locales adicionales con zona IANA. No incluye coordenadas/rutas ni acredita trabajo/horas/asistencia/superficie.

Antes de exportar revalida contrato completo, identidad/consulta y huella GPS esperada si existe. Botón se retira al cambiar filtros/identidad/cerrar/leer de nuevo. Error rojo de exportación mantiene resultado y permite reintento sin red. Descarga geofield-crew-history.csv mediante Blob local; no envía datos a servicios externos.

CSV UTF8/BOM, comillas dobles y CRLF, cabeceras/notas ES/EN/FR, rutas técnicas estables. Rechaza controles no admitidos y celdas de más de32.767 caracteres; límite de entrada2.500.000 bytes y salida8.000.000. Neutraliza prefijos de fórmulas; versiones fuente decimales de16+ dígitos llevan apóstrofo para preservar texto en hojas de cálculo. No publica afirmaciones de costo comercial.

Validación:128 pruebas/6 archivos (26 nuevas de CSV/UI), todas aprobadas. Incluyen idiomas, unicode/comillas/fórmulas, bigint largo, nulos/arrays, composición sin coordenadas, pertenencia yunknown, rechazo por contrato/identidad/fecha/zona/huella, descarga sin RPC adicional, error/reintento y regresión de3K-E/cobertura. Build Preview2728 módulos aprobado; git diff --check correcto. Sin nueva revisión visual de pantalla completa por tratarse de botón/ayuda dentro del panel ya revisado; descarga real autenticada todavía pendiente. Evidencia outputs/GEOFIELD_COVERAGE_STAGE3KF_TESTS.json.

Pendiente autorización del commit de entrega para publicar en preview y comprobar descarga real de solo lectura en Test Limite Org, sin enviar ubicación. Sin SQL/API nueva, APK o Producción. Positivo GPS posterior a activación sigue pendiente por falta de muestra; piloto físico de clasificación y costos comerciales continúan diferidos por decisión del usuario.
