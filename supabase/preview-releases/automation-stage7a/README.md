# Prueba local7A

Solo usar un contenedor NUEVO llamado geofield-stage7a-local, imagen postgres:17-alpine, --network none, sin puertos publicados y --rm. local-test.py comprueba el aislamiento y reconstruye únicamente las tablas/roles sintéticos del contenedor. No ejecutarlo en un contenedor con datos reales.

Ejecutar python local-test.py DIRECTORIO_EVIDENCIA. Usa docker exec psql; no accede a Supabase ni a red. Detener el contenedor al terminar. Réplica mínima, no prueba remota. proposed.sql requiere aprobación exacta antes de aplicar en Preview; rollback-empty.sql requiere autorización separada y se niega si existen filas.