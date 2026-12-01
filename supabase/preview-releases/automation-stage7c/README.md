# Preview 7C — Revisión pendiente

SQL NO aplicado. Leer docs/GEOFIELD_AUTOMATION_STAGE7C_REVIEW.md. Requiere autorización exacta exclusivamente para mujwsfhkocsuuahlrssn.

Migración20261201112049_automation_stage7c_preview.sql y proposed.sql:
SHA256225c659d21021e8216416d9fbb94485097316227e44c72fb8520c1b609539797.

## Reproducir localmente

Crear contenedor desechable PostgreSQL17 llamado geofield-stage7c-local con --network none, sin puertos publicados y contraseña sintética. Ejecutar Python local-test.py con un directorio de salida como primer argumento. El script comprueba el aislamiento y reconstruye solo el esquema sintético de ese contenedor. Aplica las migraciones7A/7B/7C locales, prueba reservas y carreras, y emite JSON. Requiere Docker; no utiliza Supabase ni credenciales remotas. Detener el contenedor al terminar.

rollback-empty.sql se prueba tanto vacío como con historial; en el segundo caso se niega y preserva todo. Los comandos de avance de fechas del test solo sirven en fixtures sintéticas; nunca ejecutarlos sobre Preview.

No existe trabajador, cron, finalización exitosa ni Storage. La única integración HTTP nueva es consultar el estado sin revelar el token de reserva. Un recibo de claim repetido no demuestra que la reserva siga vigente.
