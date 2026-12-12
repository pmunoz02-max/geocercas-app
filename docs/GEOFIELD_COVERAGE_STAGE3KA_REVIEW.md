# 3K-A: base cerrada de historia observada de pertenencias a cuadrillas

Preparada el11 de diciembre de2026, America/Guayaquil, tras cerrar3J-C. Próximo pendiente del documento maestro: agrupación histórica por equipo. Esta primera entrega prepara la conservación de pertenencias/identidades antes de conectar lectores GPS. Solo SQL local de revisión para Preview mujwsfhkocsuuahlrssn; no aplicado, activado ni publicado. SHA256 del archivo exacto: 7b7dba4d3394356eb03dbf16a85a3267294bbde42cb69a4d64062824dfe7d2b1.

## Modelo y alcance

Nueva tabla operation_crew_membership_versions y esquema privado operation_crew_history_private. Cadena por org_id/membership_id con UUID, versión secuencial, predecesor, clase observed/deleted, hora de observación de servidor, razón y hash SHA256 canónico. Conserva crew_id/personal_id, vínculo personal_user_id, nombre/estado/versión de origen de cuadrilla, joined_at/left_at y creador original como valor, más actor de observación opcional. Identificadores de fuentes no tienen FK viva a cuadrillas/personas/pertenencias: retienen su valor si estas desaparecen. FK restrictivas solo a organización/actor de auditoría y a la propia cadena. Valores desconocidos permanecen nulos.

La primera observación NO hereda antigüedad de joined_at: observar hoy una pertenencia declarada desde noviembre no certifica cómo estaba registrada entonces. Hora declarada del GPS y observación/recepción del servidor seguirán siendo ejes distintos. No se usan membresías actuales para reclasificar puntos anteriores al inicio observado. El lector futuro deberá resolver versión observada a la hora declarada y verificar período, identidad y geometría; no basta una unión por pertenencia actual.

Se permiten varias pertenencias/cuadrillas para la misma persona/usuario. No selecciona ganadora ni colapsa casos ambiguos. No hereda automáticamente la atribución congelada al publicar una orden: work_participant_crews y sus CSV permanecen intactos; su nombre histórico fijado no se renombra. Este historial observa contexto de pertenencia, no trabajo ejecutado, horas, asistencia, flota/velocidad certificada ni superficie.

## Cierre y controles

RLS activa sin políticas; privilegios revocados para PUBLIC/anon/authenticated/service_role en tabla, esquema y funciones. No RPC nueva, ninguna lectura/escritura directa de clientes. Funciones de trigger SECURITY INVOKER, search_path vacío, UTC y formato ISO para hash estable. Actor no nulo exige dos membresías administrativas vigentes y organización no suspendida; actor nulo queda reservado a observación interna futura, sin interfaz accesible que permita elegirlo.

Insert genera versión/predecesor/observed_at/hash, ignorando esos metadatos si los proporciona el escritor interno. Serialización por bloqueo advisory transaccional de identidad; contenido idéntico y reloj no creciente producen conflicto. El hash incluye datos de fuentes/clase, no razón/actor/hora. Cambio de razón/actor solamente no inventa una versión. Primera fila deleted rechazada; bajas y reaparición conservan la cadena. Update/delete/truncate de historia se rechazan. Períodos finitos y cierre no anterior al inicio; sin coerción de datos desconocidos. Versión fuente de cuadrilla es bigint conservado por PostgreSQL: el futuro contrato JSON debe tratarla sin pérdida, no asumir número seguro JavaScript.

Esta etapa NO instala hooks en fuentes, no hace baseline, no crea activación, no rellena historia, no cambia API/UI ni recalcula GPS. El índice de usuario es apoyo al lector futuro, no una garantía de rendimiento. Rollback separado bloquea y elimina solo fundación vacía; con historia presente se niega para no borrarla. Requiere autorización independiente si se ejecuta remotamente.

## Evidencia

77 controles PostgreSQL17.5 WASM aprobados: instalación vacía/reversión/reaplicación, tres campos generados y hash/fecha de servidor, hash estable entre zonas/DateStyle, duplicados de contenido, renombrado/estado/versión de cuadrilla, cambio/nulidad de usuario, cierre/baja/reaparición, valores desconocidos, múltiples cuadrillas, constraints, doble autorización,21 denegaciones directas de tres roles, RLS/esquema, cadena íntegra, transacción revertida y conservación de fuentes/nombre fijado en orden. Evidencia privada outputs/GEOFIELD_COVERAGE_STAGE3KA_LOCAL.json; reproducción con node supabase/verification/coverage_crew_membership_history_stage3ka_local.mjs ../../outputs/coverage3gc-pg17 desde checkout de trabajo.

Docker Desktop no pudo arrancar. Prueba WASM de conexión única: NO acredita carreras nativas entre escritores, espera/timeout de bloqueos o integración con todos los triggers reales. Quedan pendientes antes de activar captura. No build web nuevo porque no cambia código de interfaz/servidor. Sin dependencias nuevas.

Preflight Preview de solo lectura:2 cuadrillas/2 pertenencias/1 vínculo de orden;0 pertenencias sin vínculo usuario en personal,0 períodos incompatibles,0 cuadrillas incompatibles, tabla/esquema nuevos ausentes.47 versiones de asignación/15 geometrías/15 referencias conservadas. Huellas de fuentes en outputs/GEOFIELD_COVERAGE_STAGE3KA_PREFLIGHT.json. No fuentes ni filas temporales cambiadas remotamente.

## Próximas entregas y puerta

El documento maestro exige autorización del SQL exacto antes de migrar. Tras aplicar exclusivamente la fundación3K-A en Preview, verificar tabla vacía, grants/funciones y fuentes intactas.3K-B deberá preparar captura transaccional y activación observada: baseline sin retroactividad, cambios de pertenencias/cuadrillas y personal.user_id, bajas y parada conservadora, semántica de concurrencia/aislamiento y pruebas nativas antes de habilitarla. Nombre/estado deben capturarse también al renombrar/desactivar cuadrillas, y los cambios de identidad deben propagarse a las pertenencias afectadas, incluidas cerradas. No habrá atribución por equipo disponible por aplicar solo3K-A.

Después lectura/composición histórica con estados desconocidos/ambiguos y agrupación por equipo acotada, API e interfaz; no unir a cuadrilla actual ni sumar un punto dos veces sin política explícita. La muestra GPS real posterior al inicio de historia sigue pendiente. Sin main/Producción, cambios económicos, APK o rastreo nuevo.
