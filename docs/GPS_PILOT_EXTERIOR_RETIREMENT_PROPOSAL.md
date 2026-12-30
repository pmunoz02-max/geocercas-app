> Sustituido el diseño de custodia por instrucción expresa posterior: contrato implementado localmente sin coordenadas, cuerpos ni copia de reversión. [SQL definitivo y recuperación](GPS_RETIREMENT_INSTALL_ROLLBACK.md). No se ejecutó la retirada. El texto inferior es antecedente, no autorización ni contrato vigente.

> Actualización 2026-12-29: inventario exacto READ ONLY completado. Los 17 pares son exteriores según geometría/asignación históricas verificadas. [Resultado y SQL bloqueado](changes/2026-12-29-phase4-pilot-retirement-review.md). Este documento conserva el diseño inicial; no se ejecutó retirada.

# Propuesta de retirada de posiciones exteriores del piloto3B

## Estado y autorización
**Solo propuesta. No se retira, oculta, archiva, copia ni elimina ningún dato en esta tarea.** La implementación del guard actúa sobre nuevas escrituras y conserva originales/recibos/historial existentes. En la propuesta inicial no se autorizaba lectura remota. La solicitud posterior de preparar el cierre autorizó la identificación READ ONLY que se documenta en la actualización enlazada; no autoriza borrados.

Ámbito candidato:org pruebatugeo ea4f7ebc-651a-48b9-9ac3-b0bdbee1db9a,actor49715346-0f7b-4f81-9286-c27000263c0b,recibos3B creados durante el piloto2026-12-29T15:56:59Z–16:03:21Z. El cierre acreditó17 posiciones/17 recibos; **no basta ese número o intervalo para autorizar retirar todas**. Un punto legítimo dentro de otra zona asignada debe quedar fuera del conjunto de retirada.

## Identificación exacta antes de aprobar
1. Obtener un manifiesto READ ONLY por UUID de posición y recibo,UUID de cliente,org/actor,fuente,tiempos,huella de fila/payload y referencias causales. Consulta preparada en supabase/verification/gps_pilot_retirement_inventory_readonly.sql,no ejecutada.
2. Comparar cada candidato con las evidencias de geocercas/asignaciones del piloto. Evaluar únicamente la geometría actual de QuitoA no prueba por sí solo la elegibilidad histórica ni la ausencia de otra zona válida. Si falta contexto verificable,marcar inconcluso y conservar.
3. Dos puntos tienen evidencia exterior explícita en los informes:primera posición2480d8a6-b837-44b3-8114-6f02de236de8,recibo99133a78-f901-4bfd-b48c-9b1af586bc8d;y última49b4c1a3-bc6b-497f-9442-33250239c8cb,recibo efdb42f3-7543-489c-aac1-ee8003bd019c. El resto requiere clasificación exacta,no inferencia por proximidad,nombre o ventana temporal.
4. Enumerar únicamente dependencias demostradas:recibos cuyo position_id apunta al candidato,eventos con gps_position_id/gps_receipt_id,cursor/fence_state del mismo actor y las proyecciones que referencien inequívocamente el punto. Las vistas se corrigen al cambiar su fuente,no se borran como si fueran tablas.

## Retirada recomendada en dos decisiones
**Primera decisión:cuarentena lógica reversible.** Aprobar el manifiesto exacto de UUID/huellas y un registro privado de retirada por privacidad con decisión,actor,fecha,motivo y revisión. El lector debe excluir solo esos UUID,conservar acceso de mantenimiento limitado y mostrar posición anterior legítima o Sin posición disponible. No cambiar datos de otros trackers ni ocultar toda la historia exterior por un filtro genérico. No está implementado ni activado aquí;requiere su SQL/lectores y autorización específica.

Esto retira la presentación operacional,no borra físicamente las coordenadas de las tablas originales;no presentarlo como eliminación definitiva. Una consulta directa autorizada que no aplique la retirada seguiría viendo esas filas,hasta que se adapten todos los consumidores/RLS pertinentes.

**Segunda decisión:si se aprueba eliminación física.** Preparar otra migración/operación transaccional únicamente después de acordar el tratamiento de recibos,idempotencia y evidencias. Actualmente receipts.position_id tiene FK y el payload del recibo también contiene coordenadas. Eliminar solo tracker_positions falla o deja información exterior en otros lugares.

Antes de retirar el paquete original,guardar un tombstone mínimo por org/actor/request_key/UUID y huella sin coordenadas,con la decisión de retirada. El reintento debe devolver un estado explícito de retirada/no almacenado,no stored:true ni una nueva posición. Esto exige un contrato de recibo/retirada compatible;el guard implementado no finge que ya exista. No fabricar confirmaciones ni reutilizar el UUID original para una nueva captura.

No incluir tokens,hashes de acceso,otras organizaciones o archivos de trabajo legítimos en la operación. No generar una copia en un proveedor externo. El tratamiento de respaldos deberá quedar explícito si se exige desaparición física completa;no prometerlo mediante un DELETE de la tabla visible.

## Proyecciones y estado derivado
- **Mapa actual:** el marcador de11:02:17 se obtiene del histórico conservado. Al retirar un UUID no se sustituye por coordenadas inventadas o por el centro de la geocerca.
- **tracker_latest/tracker_logs/positions/tracker_locations:** tocar únicamente filas con causalidad exacta demostrada. Si no existe position_id y solo coinciden hora/coordenadas,no asumir identidad:mantener y revisar. El marcador antiguo de febrero2026 y otros actores no pertenecen automáticamente al piloto.
- **cursor_state/fence_state:** comprobar si dependen exclusivamente de muestras retiradas o si ya incorporaron posiciones legítimas posteriores. No borrarlos indiscriminadamente. Si procede reconstrucción,usar última evidencia legítima y establecer baseline desconocido cuando falte,**sin generar ENTER/EXIT retrospectivos**.
- **Eventos:** el piloto acreditó0 eventos. Verificar el manifiesto causal antes de cualquier operación futura:no convertir ese cero histórico en permiso de borrar eventos nuevos.
- **Recibos:** preservar la decisión y la identidad de la solicitud,sin dejar un recibo público que afirme una persistencia actual retirada. No eliminar referencias hasta que exista el contrato de tombstone.

## Condiciones de ejecución y recuperación
3B OFF durante todo el procedimiento. Comparar huellas esperadas en la misma transacción;abortar si cambió una fila,aparecieron dependencias no previstas o faltan permisos. Registrar conteos antes/después por UUID,confirmando que los puntos legítimos y sus huellas quedan intactos. Sin DELETE por org+fecha,sin CASCADE,sin reinicios de estado global ni limpieza de colas móviles.

La cuarentena permite revertir la decisión de visibilidad si se aprobó restaurarla;la eliminación física no se trata como reversible sin una fuente de recuperación autorizada. La parada del guard no restaura permisos de escritura débiles. No ejecutar ninguna etapa hasta una aprobación concreta del manifiesto y del contrato elegido.
