# FIX-02G.4C.1 — regresiones locales ADV-01 / ADV-02

Ámbito: propuesta SQL aún no aplicada, exclusivamente destinada a Preview mujwsfhkocsuuahlrssn. Sin conexiones remotas, API, UI o IndexedDB real.

## Ejecución

Desde la raíz del repositorio, con Python y Docker locales:

```text
python supabase/verification/operations_reconciliation_fix02g4a/run-local.py supabase/verification/operations_reconciliation_fix02g4c1/original-127-results.json
python supabase/verification/operations_reconciliation_fix02g4c1/run-regressions.py
```

El segundo ejecutor carga mediante AST las funciones y las 70 aserciones originales de 4B sin modificarlas. No ejecuta su envoltorio de lanzamiento, que está vinculado por SHA al artefacto 4A anterior y sobrescribiría sus resultados históricos. El adaptador aporta únicamente el contenedor nuevo y la selección del artefacto corregido. Conserva el SHA de ambos archivos de pruebas originales en original-test-checksums.json. Los fallos de las 70 aserciones se registran explícitamente en original-70-results.json; no se convierten en aprobaciones. El código de salida del adaptador corresponde a sus regresiones nuevas, no al dictamen global 4B, que sigue en el JSON.

Cada ejecución utiliza un contenedor PostgreSQL 17 cacheado, network none, sin puertos ni montajes, recursos limitados y datos inventados. finally elimina únicamente el contenedor creado por esa ejecución.

## Evidencias

- original-127-results.json: suite 4A original contra la propuesta corregida.
- original-70-results.json: 70 aserciones adversariales originales, incluidos hallazgos aún pendientes.
- regression-results.json: respuestas completas, metadatos, autorización del contexto padre, identidad UUID en las 17 ramas, preservación del hash y evidencia persistida.
- original-test-checksums.json: identidad de los ejecutores originales, comprobada antes y después.

La comparación entre objetivos ausentes y no visibles elimina únicamente observed_at y los identificadores de entrada que el propio solicitante ya conoce. No elimina errores, recibos, fechas de recepción, fuentes, prerrequisitos, advertencias ni datos de entidades. No se afirma indistinguibilidad temporal o de planes físicos de ejecución.

La igualdad semántica UUID se utiliza únicamente al comparar identidades y construir la ruta canónica de una foto, igual que el escritor. No se modifica el JSON de entrada ni el texto JSONB de los cinco contratos C/W/E/D/P. Un cambio de mayúsculas del payload histórico sigue produciendo payload_mismatch.

Rollback y validación de instalación permanecen en la carpeta 4A: las cuatro firmas y sus permisos no cambian. No se corrigieron ADV-03 a ADV-09. El informe de docs contiene el dictamen de aplicación.
