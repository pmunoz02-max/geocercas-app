# P5-TRACKER-01 - preflight Preview y FIX01 del detector

Proyecto mujwsfhkocsuuahlrssn verificado ACTIVE_HEALTHY. PostgreSQL 17.6 y PostGIS 3.3.7; columnas y FK compatibles con el SQL aprobado. Cinco vistas dependientes invoker, sin dependencias materializadas o DEMO. Namespace gps_read_private ausente. 3B y lifecycle apagados. Solo se consultaron metadatos; no coordenadas ajenas.

## Bloqueo confirmado

La politica real tp_select_org_members confirma el defecto de aislamiento previamente descrito. Sin embargo, el detector previo de la migracion identifica por error get_tracker_invite_claim(uuid): coincide diez veces con v_tracker_ dentro de la variable v_tracker_user_id. La funcion lee tracker_invites/personal/org_members/profiles, no las fuentes GPS. Su cuerpo tiene MD5 c50acd87093f7b83668fc5e9a324a4f4.

No se aplico la migracion ni se eludio su guard. No hay cambios remotos que revertir. La instruccion permite aplicar unicamente el archivo aprobado, por lo que la version corregida requiere autorizacion expresa antes de continuar.

## Version sustitutiva exacta

Original intacto: supabase/migrations/20261230131000_gps_read_isolation_preview.sql, SHA256 526a94daf9f29723cecf4f0bd0ea0b510ecef5c3376582d4fcc076537b1f5fb8.

FIX01: [20261230143000_gps_read_isolation_preview_fix01.sql](../../supabase/migrations/20261230143000_gps_read_isolation_preview_fix01.sql), SHA256 9885fb1bd4be03021014437675dc66e5ecbec28f45055171e37ea3af34ee644a.

Cambia solo una linea: los prefijos de vistas v_tracking_/v_tracker_ requieren una referencia FROM/JOIN, con esquema y comillas admitidos; una variable PL/pgSQL no cuenta como vista. Permanecen iguales la deteccion de lectores GPS reales, los roles, los permisos y las ocho barreras RLS. No se modifica la RPC de invitaciones.

Se instalaria solo FIX01, sustituyendo al original, nunca ambos consecutivamente.

## Regresiones nuevas y resultado

6/6 casos nuevos aprobados en PostgreSQL 17/PostGIS nativos: reproduccion del falso positivo original; ausencia de schema parcial tras abortar; rechazo de lector real de tabla; rechazo de lector de vista entre comillas; instalacion de las ocho barreras con la variable inocua presente; archivo original byte-identico. Cluster sintetico detenido correctamente.

No se repiten las 89 pruebas anteriores. [Resultados](../verification/GPS_READ_GUARD_FIX01_NATIVE_RESULTS.json), arnes supabase/verification/gps_read_guard_fix01_native.py.

GO local de FIX01. NO-GO para instalar la version original. Pendiente autorizar FIX01 y continuar el mismo piloto real, integridad, publicacion exclusiva preview y verificacion Vercel. Sin instalacion remota, commit, push, deploy o cierre del incidente en este paso.
