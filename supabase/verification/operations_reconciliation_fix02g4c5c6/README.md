# Laboratorio HTTP real — FIX-02G.4C.5C.6

Solo recursos locales y datos inventados. No recibe DSN, token, organización, bucket ni URL externos. No descarga imágenes. Necesita las imágenes ya cacheadas postgres:17-alpine (server_version debe ser 17.11) y public.ecr.aws/supabase/postgrest:v14.1, Docker y las dependencias Node del checkout.

## Reproducir

Desde la raíz del checkout, con Python y Node disponibles:

```powershell
./supabase/verification/operations_reconciliation_fix02g4c5c6/run-unit-tests.ps1
python supabase/verification/operations_reconciliation_fix02g4c5c6/run-original-sql.py
python supabase/verification/operations_reconciliation_fix02g4c5c6/run-http-lab.py
python supabase/verification/operations_reconciliation_fix02g4c5c6/summarize.py
```

El primer comando ejecuta los tres ejecutores originales sin editar fuentes ni expectativas. Redirige solamente las escrituras de JSON de resultados a sql-results; no sobreescribe evidencias históricas. El ejecutor de las 56 regresiones ADV-08/09 conserva exit 1 por sus dos limitaciones de protocolo. El recolector ejecuta también las cinco pruebas prepared y registra los exit codes; no convierte aquel 1 en una prueba verde. Las ocho salidas suman 598 aserciones únicas, no se cuentan repeticiones de bootstrap.

La ejecución Vitest de las 1337 pruebas existentes está registrada en vitest-1337.json. Usa exactamente las quince suites enumeradas en el README de 5C.5, cambiando solo la ruta del reporte de salida a esta carpeta.

## Aislamiento y servicios reales

run-http-lab crea una red Docker interna y dos contenedores exclusivos, sin montajes de datos del usuario ni puertos Docker publicados. PostgreSQL usa tmpfs, 512 MiB/una CPU; PostgREST usa 256 MiB/una CPU, filesystem de solo lectura, sin capabilities. Se verifica 17.11 antes de preparar datos. Los únicos listeners del host son HTTP Node en 127.0.0.1 y puertos efímeros.

El Docker de este equipo no publica un puerto en una red exclusivamente interna. Para mantener el aislamiento, un túnel de bytes docker exec/nc conecta al TCP interno de PostgREST. El parser HTTP nativo de Node procesa las respuestas reales, incluidos sus encabezados y framing. No se simula la respuesta de las 17 acciones. El túnel no tiene acceso a Supabase remoto ni realiza transformaciones JSON.

El endpoint conserva el guard exacto Preview. Su inyección de transporte de pruebas redirige exclusivamente el destino lógico Preview/read_operations_reconciliation a la pasarela loopback del laboratorio. El guard global de fetch rechaza cualquier destino que no sea loopback; la red Docker es internal. Nunca se resuelve ni conecta el dominio remoto de Preview.

La autoridad de Auth es una fixture HTTP JWT local que verifica firma/caducidad con claves sintéticas. No se usa ni se certifica GoTrue real. El SDK de Supabase, la consulta de membresías, los filtros y revocaciones por PostgREST/PostgreSQL son reales. Se distingue esa simulación de autoridad de las consultas reales de autorización y de la RPC real. No es una prueba del adaptador cloud Vercel ni de sus proxies.

## Escrituras y fotografías

Los escritores originales se usan exclusivamente en bootstrap para crear recibos sintéticos, incluidos hashes y cantidades precisas. Las pruebas de fallo/revocación modifican solo fixtures locales fuera de la petición pública y restauran su estado. Cada petición mide un fingerprint de todas las filas public/auth/storage antes y después. Las conexiones de PostgREST se configuran read-only. El gateway admite únicamente GET de cuatro tablas de identidad y POST a read_operations_reconciliation; cualquier destino distinto falla y se contabiliza.

Cero escrituras por el endpoint y cero llamadas Storage API/helpers: no se arranca Storage API, no hay URLs firmadas ni subida/descarga/borrado de objetos. El lector SQL existente sí puede consultar por SELECT el catálogo storage.objects sintético para distinguir disponibilidad de evidencia. Ese SELECT de catálogo no se presenta como una operación de objeto ni como verificación de bytes.

## Evidencias

- wire-fixtures.json: solicitudes históricas inventadas con data_raw, no tokens.
- lab-environment.json y cleanup.json: versiones/aislamiento y eliminación de los recursos propios.
- http-results.json: aserciones HTTP y recursos observados; completed debe ser true y failed cero para una ejecución completa.
- request-log.json: métodos/rutas, sin credenciales.
- raw-local-errors.json: errores privilegiados exclusivamente sintéticos, retenidos para contrastar lo que no llega al cliente público.
- sql-results/, original-sql.log y sql-exit-codes.json: las 598 comprobaciones intactas con sus fallos visibles.
- before-sha256.json, integrity-results.json y summary.json: conservación de fuentes y agregación sin contar dos veces.

Las pruebas controladas de respuesta corrupta/desconexión/timeout son fault injection explícito del gateway o de una dependencia; las excepciones SQL se inyectan en un helper solo dentro del laboratorio, restaurando su definición. Se separan de las respuestas válidas de la RPC original.
