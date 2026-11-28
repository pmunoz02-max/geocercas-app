# Fundación de formularios 2A aplicada en Preview

Proyecto: mujwsfhkocsuuahlrssn. Migración dynamic_forms_foundation_stage2a_preview, versión 20261128152834. Autorización expresa recibida para el archivo exacto, SHA256 9227E5ECEE1F59D35E1807562A59523573BECAF7815C55D2CC4739BBF1DF5C95.

Aplicación satisfactoria. dynamic_forms y dynamic_form_versions están vacías y con RLS habilitada. Cero GRANT directos de PUBLIC/anon/authenticated/service_role. Dos triggers habilitados; funciones SECURITY INVOKER con search_path vacío y sin EXECUTE de aplicación. No hay API/RPC pública de formularios ni pantalla de editor todavía.

Se preservan los conteos previos: 5 órdenes, 5 avances, 2 cuadrillas y 1 incidencia. No se crearon organizaciones, usuarios, formularios de negocio, respuestas, buckets o fixtures remotos. No se ejecutó rollback.

Asesores: INFO RLS sin políticas pasa de 46 a 48 por las dos tablas deliberadamente cerradas; privilegios directos y efectivos de aplicación verificados denegados. Los conteos WARN siguen iguales: 85 search_path, 3 extensiones públicas, 286 definer anon, 293 definer authenticated y 1 protección de contraseñas. Referencia: [RLS sin políticas](https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy).

Evidencia previa: 20 pruebas del contrato compartido, 29 SQL locales y reversión vacía aprobada; la reversión con historial fue rechazada. Estas pruebas no equivalen a captura HTTP/offline física de formularios. La instalación remota verificó esquema, triggers y permisos sin insertar datos de negocio.

Siguiente incremento 2B: API y editor/publicación administrativos, asignación a órdenes y respuestas referidas a la versión original. Su SQL concreto deberá revisarse y autorizarse antes de aplicarlo. 2C incorporará evidencias, cola y puente Android con prueba física. No requiere actualizar el teléfono por esta fundación. Fase 2 completa sigue en curso; Producción y facturación permanecen sin cambios.
