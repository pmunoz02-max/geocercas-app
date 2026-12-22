# FIX-02G.4C.2 — ejecución local y evidencias

Solo propuesta Preview `mujwsfhkocsuuahlrssn`; sin conexiones remotas ni credenciales. PostgreSQL 17 en Docker, imagen cacheada, sin red, puertos ni montajes, con recursos limitados y datos sintéticos. Cada contenedor se elimina en finally.

```text
python supabase/verification/operations_reconciliation_fix02g4a/run-local.py supabase/verification/operations_reconciliation_fix02g4c2/original-127-results.json
python supabase/verification/operations_reconciliation_fix02g4c2/run-regressions.py
```

El primer comando ejecuta las 127 aserciones originales sin modificación. El segundo usa el ejecutor 4C.1 mediante AST para ejecutar sus 39 aserciones y las 70 adversariales originales sin cambiar sus cuerpos o expectativas. Se configura únicamente el nombre del contenedor y el destino de salida, y se añade la llamada a las regresiones 4C.2 al final, antes de su limpieza. Las funciones originales 4B se cargan con el adaptador 4C.1 existente; no se modifica el guard de SHA histórico en su archivo ni se sobreescriben resultados antiguos.

`existing-test-checksums.json` registra los tres archivos originales, comprobados antes y después. Resultados:

- `original-127-results.json`: 127 aserciones originales 4A.
- `original-70-results.json`: 70 aserciones 4B; los fallos pendientes siguen visibles.
- `regression-results.json`: 39 aserciones originales 4C.1.
- `new-regression-results.json`: nuevas aserciones 4C.2.

El exit code del adaptador corresponde a regresiones 4C.1/4C.2, no convierte la suite adversarial en verde: su dictamen global NO-GO queda en original-70-results.json y en DOCS. No se silencian las seis aserciones de ADV-05 a ADV-09 todavía fuera del alcance.

Cobertura nueva: siete zonas horarias (incluidos offsets fraccionales y ambos lados de la línea de fecha), DateStyle SQL/DMY, now/yesterday, texto sin zona escrito en Guayaquil, captura original de 28 días, otra organización/rol, foto con fecha relativa original, ausencia/contradicción de evidencia, hash de cuerpo temporal distinto y variantes con/sin captura. Un caso envejece explícitamente dos fechas persistidas 20 años dentro del laboratorio para simular historia acumulada; no afirma que el escritor admita hoy capturas de veinte años ni modifica el reloj de la máquina. La comparación de instantes usa UTC; se conservan las fechas timestamptz y los valores JSON originales, sin imponer el formato de la zona actual del lector.

Bajas/desvinculaciones: persona no vigente/eliminada, cuadrilla inactiva, participante inactivo, pertenencia abierta/cerrada, alta que no puede usar exenciones de baja, referencias ausentes/ajenas e intención ausente marcada unknown. Las decisiones se contrastan con los escritores originales en transacciones locales revertidas. Ningún dato real de kg/tm, usuario, cola o IndexedDB interviene.

La nueva propiedad request.temporal_evidence tiene status known/unknown/not_applicable. known significa evidencia histórica persistida, vinculada por los hashes y las relaciones ya validadas; nunca certifica el reloj del dispositivo (`clock_verified:false`). Falta de evidencia mantiene request.status=evidence_incomplete (o payload_mismatch según el caso), recibo nulo y tiempo unknown. No se sintetizan fechas desde el payload ni desde observed_at.
