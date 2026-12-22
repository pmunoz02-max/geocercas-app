# FIX-02G.4C.3 — recibos completos y eventos contradictorios

Solo PostgreSQL 17 local, contenedor temporal sin red, puertos o montajes y con límites de recursos. No se aceptan DSN ni credenciales remotas. finally elimina únicamente el contenedor creado.

```text
python supabase/verification/operations_reconciliation_fix02g4a/run-local.py supabase/verification/operations_reconciliation_fix02g4c3/original-127-results.json
python supabase/verification/operations_reconciliation_fix02g4c3/run-regressions.py
# Repetición independiente de las 70 aserciones con artefacto estable durante toda la ejecución:
python supabase/verification/operations_reconciliation_fix02g4c3/run-adversarial-only.py
```

Se ejecutan las 292 comprobaciones anteriores sin editar sus archivos o expectativas: 127 originales, 70 adversariales, 39 de 4C.1 y 56 de 4C.2. El adaptador carga por AST el ejecutor anterior, configura contenedor/salida y añade la llamada nueva antes de su finally. Conserva todos los resultados históricos en sus carpetas originales. Los fallos pendientes siguen siendo fallos en original-70-results.json, aunque el exit code del adaptador evalúa sus suites de regresión; consultar siempre el informe global.

Evidencias en esta carpeta:

- existing-test-checksums.json: los cuatro archivos originales, verificados antes y después.
- original-127-results.json, original-70-results.json, regression-results.json y new-regression-results.json: suites anteriores.
- receipt-event-results.json: casos nuevos, con cobertura de las 17 acciones y C/W/E/D/P.
- prior-installation.sha256: identidad de la propuesta antes de esta corrección.

Las nuevas pruebas comparan recibos válidos con campos ausentes, tipos corruptos, organización ajena, versiones/datos incompatibles, eventos con acción/entidad/after_data contradictorios, eventos ausentes y duplicados contradictorios. Incluyen before-images con versiones falsas, vínculos inmutables falsos, cantidades imposibles, versiones fraccionarias, corrupción coordinada de ledger/evento sin cambiar hashes, equivalencia de UUID por tipo y aislamiento frente a eventos de otro ámbito. La corrupción se inyecta exclusivamente como postgres en datos inventados y se restaura; no demuestra que un actor de aplicación tenga permisos de escritura sobre esas tablas.

ADV-05 valida las formas completas originales y sus invariantes. Los campos futuros/desconocidos no se eliminan; los campos originales ausentes no se rellenan. UUID se compara con uuid, números como JSON number enteros cuando corresponde y fechas persistidas como timestamps con offset explícito, sin reinterpretar el payload. No se exige que versiones/estados actuales igualen los históricos. Las relaciones inmutables que se contrastan no cambian por las transiciones normales.

ADV-07 recorre todos los eventos de org/actor/operation exactos. Con hash coincidente valida acción, clase/UUID de entidad, after-image y transición de before-image. Normaliza UUID solo en copias temporales para comparar; no toca recibos, eventos ni preimágenes de hash. Cualquier contradicción material impide confirmed y produce advertencias audit_event_*; no se permite que un evento correcto oculte otro contradictorio.

Un evento ausente se marca audit_event_missing y no se inventa: un recibo válido puede seguir confirmado por su ledger y, cuando corresponde, la doble evidencia de dispositivo. Ausencia no equivale a contradicción. Un evento fuera del ámbito autorizado no cuenta como evidencia ni como contradicción y no se expone.

No es una firma criptográfica del ledger frente a un administrador capaz de falsificar coherentemente todas las fuentes. Se detectan tipos, relaciones e invariantes demostrables y discrepancias entre evidencias; no se reconstruyen datos históricos faltantes ni se repara nada. ADV-06, ADV-08 y ADV-09 siguen pendientes.

El ejecutor adversarial independiente conserva el exit code 1 mientras existan las tres aserciones pendientes de ADV-06/08/09; registra explícitamente su NO-GO. Repeticiones de una suite no se suman como comprobaciones diferentes.
