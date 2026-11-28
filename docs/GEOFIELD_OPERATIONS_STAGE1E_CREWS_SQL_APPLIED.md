# SQL de cuadrillas 1E-B aplicado en Preview

Proyecto: mujwsfhkocsuuahlrssn. Autorización expresa del usuario recibida para el archivo exacto.
Migración: operations_crews_stage1e_preview, versión 20261128131619.
SHA256 aprobado: 368FBDB33F8E7CC2C90D4CD689DB8440994BB6FF0B242E507CF7BA5CB7B79D06.

Aplicación satisfactoria y transaccional. Tres tablas con RLS habilitada; cero GRANT directos de anon/authenticated/service_role. Dos RPC nuevas con search_path vacío y EXECUTE solo para service_role. Lectura administrativa devuelve lista vacía; lectura y escritura del tracker rechazadas. Catálogo, membresías y atribuciones vacíos. Se mantienen cuatro órdenes, tres participantes, cuatro avances y una organización habilitada; no se crearon fixtures remotos ni se modificaron órdenes del piloto.

Asesores de seguridad: 46 avisos INFO RLS sin políticas, frente a 43 anteriores; los tres nuevos corresponden a tablas cerradas por diseño, sin acceso directo. Las categorías WARN mantienen los mismos conteos (85 search_path, 3 extensiones públicas, 286 definer anon, 293 definer authenticated y 1 protección de contraseñas). Son avisos preexistentes; esta migración no los corrige ni aumenta sus conteos. Referencia: [RLS sin políticas](https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy).

Las 39 pruebas funcionales locales y la reversión ensayada no sustituyen pruebas HTTP remotas. Próxima entrega: integrar API/UI de cuadrillas e informe con atribución histórica, probar fixtures sintéticos aislados y validación del usuario. La etapa completa aún no está terminada. No requiere otra APK. Producción, main y facturación permanecen fuera del alcance.
