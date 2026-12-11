# 3G-A: base cerrada de versiones de asignaciones

Preparada el 11 de diciembre de 2026. SQL no aplicado; no publicado. Destino propuesto exclusivamente Supabase Preview mujwsfhkocsuuahlrssn.

## Pendiente del plan maestro

3E/3F consultan y exportan la actividad actualmente registrada en las asignaciones. Para avanzar con atribución histórica sin cambiar retroactivamente resultados, se prepara una fuente de observaciones de asignación. Esta primera entrega es únicamente su base cerrada: una tabla vacía, dos helpers invoker y tres triggers sobre la propia tabla de versiones. No hay baseline, hooks en tablas de origen, RPC, UI, permisos de lectura nuevos ni cambios a la ruta GPS.

No se reconstruye actividad anterior a la primera observación. La hora observada es del servidor, no la hora efectiva de una tarea, ni el instante de commit. El período declarado y la hora de observación son dimensiones distintas. Esto no acredita trabajo, asistencia, horas laborales ni clasificación física de vehículos/personas; tampoco resuelve cuadrillas históricas.

## Datos conservados

Cada versión conserva org_id/assignment_id, evento observado o baja física, referencias personal_id, user_id directo y personal_user_id observado por separado, org_people_id, actividad/etiqueta/estado observado, geofence_id y geocerca_id separados, fechas, rango y horas declaradas, ambos estados legacy, baja lógica y su fecha. Campos nulos permanecen desconocidos. No copia tarifas, datos de contacto, documentos de identidad ni posiciones GPS.

Las referencias de actividad/persona/geocerca se guardan como valores sin FK a las filas vivas, para conservar bajas y cambios sin reescribir historia. La futura captura deberá derivarlas y validar su organización desde los orígenes; esta fundación no ofrece un escritor público ni certifica que un UUID observado exista hoy. Solo org_id y actor_id tienen FK RESTRICT a organización/auth.users, respectivamente: cuando haya historia, esas referencias impedirán eliminar dichas organizaciones o actores sin un procedimiento conservador.

No normaliza silenciosamente referencias legacy ni descarta horarios contradictorios: conserva lo observado. Rechaza fechas infinitas en campos fecha/hora, tamaños excesivos y eventos inválidos. Los rangos pueden ser abiertos; no son garantía de vigencia ni permiso para atribuir puntos. El usuario directo y el vínculo por personal no se fusionan: la fuente actual admite ambos.

## Integridad y permisos

Cadena por organización/asignación, versión y predecesor compuestos. Inserción bloquea por esa identidad, obtiene la última versión, sustituye versión/predecesor/hora/hash y rechaza contenido idéntico. SHA256 del contenido normalizado en UTC/DateStyle ISO; es una huella de comparación, no firma de seguridad ni prueba de autoría. Si el reloj del servidor no avanza respecto del predecesor, devuelve conflicto sin inventar otra hora. Bajas físicas requieren una observación previa; recreación continúa la cadena.

UPDATE/DELETE/TRUNCATE del historial rechazados. RLS sin políticas y sin grants para PUBLIC/anon/authenticated/service_role; esquema privado sin acceso y funciones SECURITY INVOKER con search_path vacío. Actor conocido requiere ambas membresías administrativas vigentes; actor nulo queda desconocido. El futuro hook derivará actor de la sesión, no de campos editables. La organización debe estar activa/no suspendida al insertar; no se instala aún ningún hook que cambie el comportamiento de escrituras de origen.

## Validación

66 comprobaciones aprobadas en PostgreSQL 17.6, base desechable de contenedor Docker con red none. Fixture sintético con organizaciones y membresías mínimas, sin copia de filas de clientes. Compilación/aplicación local, reversión vacía/reaplicación, valores desconocidos, separación de referencias, fechas/estados, duplicados, relojes del servidor, huella estable ante cambio de zona/DateStyle, bajas/recreación, revocación/organización suspendida, 21 denegaciones efectivas de roles, inmutabilidad y dos carreras concurrentes. Verificación de rollback transaccional y fuentes GPS/asignaciones intactas. No se ejecutó una prueba end-to-end de captura histórica: todavía no hay hooks ni lector.

Preflight remoto de solo lectura:47 asignaciones,0 sin organización,15 versiones de geocerca y30.411 posiciones. La tabla nueva no existe. Huella asignaciones3e97729a61c1ee7eefab902348c9c573 y actividades76baf3c810ad37ad6e261a45697b014e. No se modificó Supabase. No hace falta compilar web ni instalar APK para este SQL.

Archivo exacto: outputs/GEOFIELD_COVERAGE_STAGE3GA_REVIEW.sql
SHA256: 735b82c65c8caac07685fef8a9e9a8879af7a0810f1a2fe943f82578eed05bbe
Prueba: supabase/verification/coverage_assignment_history_stage3ga_local.py
Evidencia privada: outputs/GEOFIELD_COVERAGE_STAGE3GA_LOCAL.json

La reversión independiente exige tabla vacía, sin CASCADE, y aborta si existe historia o dependencias nuevas. Su ejecución remota necesita autorización independiente. No borra asignaciones ni versiones de geocerca.

## Siguiente integración

3G-B deberá capturar baseline no retroactivo y cambios transaccionales de asignaciones, etiquetas/estados de actividad y vínculo personal–usuario; registrar activación/parada y desconocidos, validar referencias del mismo org y resolver correctamente bajas/recreación. El puente geocerca–geofence y su identidad histórica también requieren evaluación antes de un análisis retrospectivo. Después podrá prepararse lectura histórica independiente, con pruebas de consistencia y sin sustituir asignaciones anteriores por las actuales. Esta base no cambia 3E/3F ni promete cobertura histórica completa.

Referencias revisadas: https://supabase.com/changelog.md y https://supabase.com/docs/guides/database/postgres/row-level-security .
