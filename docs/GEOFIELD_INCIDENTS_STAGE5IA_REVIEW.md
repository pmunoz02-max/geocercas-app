# 5I-A: base cerrada de formularios por tipo de incidencia

Propuesta del 30 de noviembre de 2026. Destino exclusivo: Supabase Preview `mujwsfhkocsuuahlrssn`. SQL preparado, NO aplicado. Requiere autorización del archivo exacto. Producción sin cambios.

Una tabla nueva, `incident_form_bindings`, vincula una categoría o subcategoría con un formulario y una versión existente. Reutiliza `dynamic_forms` y `dynamic_form_versions`: no duplica definiciones, preguntas ni el motor de validación de respuestas. La identidad, versión, hash y creador de cada vínculo quedan inmutables; se desactiva un vínculo y se crea otro para cambiar la versión. La revisión debe aumentar exactamente uno. No se permite eliminar historial.

Las claves y comprobaciones impiden mezclar organizaciones, vincular una subcategoría a otro padre o falsear el hash. Solo se insertan vínculos a versiones publicadas. Una configuración activa exige formulario, categoría y subcategoría activos. Índices únicos permiten un vínculo activo por ámbito: categoría raíz y cada subcategoría son ámbitos separados. El contrato previsto para la API será preferir el vínculo exacto de subcategoría sobre el de categoría; esta entrega todavía no ejecuta selección ni captura.

Retirar una versión o desactivar un catálogo no reescribe vínculos históricos. Por eso una fila marcada activa no basta para aceptar respuestas: la futura API deberá volver a comprobar elegibilidad, bloquear las filas correspondientes, congelar la versión seleccionada y validar respuestas. Esta base no garantiza por sí sola publicación o captura concurrente con cambios del catálogo.

RLS habilitado, cero políticas y todos los privilegios directos revocados para PUBLIC, anon, authenticated y service_role. El trigger es invoker, con search_path vacío y ejecución revocada; no se incorpora SECURITY DEFINER ni RPC pública. Las cuentas de la aplicación todavía no pueden leer o escribir esta configuración.

Fuera de alcance: asignación a incidencias, respuestas, fotos, offline, API, interfaz, permisos de gestores, auditoría de operaciones e idempotencia de comandos. Todo ello corresponde a etapas posteriores. No se añaden filas, semillas ni reclasificación de incidencias anteriores. Los formularios de órdenes de trabajo permanecen intactos.

Validación: script `scripts/test-incident-forms-stage5ia.py` sobre PostgreSQL17 aislado con `--network none`, datos sintéticos y los SQL reales de formularios2A y catálogos5A. Incluye privilegios incluso con defaults amplios, integridad entre organizaciones y padres, versiones/hash, ámbitos únicos, revisión, historial y rollback. El resultado y SHA256 exacto constan en `GEOFIELD_INCIDENTS_STAGE5IA_TEST_RESULT.json`.

Consulta remota exclusivamente de lectura: tabla propuesta ausente; 2 incidencias y 8 respuestas existentes. Hash de incidencias `da67fe7a4f2f554ff6b0ab9696777a7a`; hash de respuestas `310c4eab207d372e7b68e4fbe6337482`, iguales antes/después de preparar la propuesta.

El rollback revisable bloquea la tabla y se niega si contiene cualquier fila. No se ejecutará automáticamente ni se descartará historial. El SQL de propuesta está fuera de `supabase/migrations`, en `supabase/preview-releases/incidents-stage5ia`, para evitar aplicación automática.

2026-11-30 - SQL5I-A exacto autorizado y aplicado exclusivamente en Preview mujwsfhkocsuuahlrssn, migracion20261130184353. SHA256 809cbd83539a0c9e0e43370d4209aee8f41351362750b855beae3be71a2371c0. Tabla nueva vacia con RLS/cero politicas, siete indices y trigger invoker privado; cero privilegios directos o acceso al esquema/funcion para anon/authenticated/service_role. Dos incidencias y ocho respuestas conservadas por hash, funciones publicas sin cambios. Asesores: seis grupos antes/despues, cero WARN/ERROR nuevos; INFO esperado RLS sin politicas para tabla cerrada.54 pruebas SQL locales previas aprobadas. API/interfaz/captura pendientes5I-B; sin APK ni Produccion. Evidencia GEOFIELD_INCIDENTS_STAGE5IA_APPLIED.json.
