Estado actualizado: piloto físico v29 ejecutado con GO. Salud HTTP 200, cuatro UUID confirmados y únicos en servidor, 2.651 históricos intactos y GPS pausado. [Evidencias del cierre](2026-12-31-evolution-phase6b-v29-physical-close.md). El contenido de preparación siguiente conserva la secuencia acreditada.

# Reconexión revisada de Preview v29

Estado: preparado, no ejecutado. Avisar al usuario antes de instalar o abrir el móvil. No abrir el seguimiento normal durante esta prueba.

## Precondiciones

- Proyecto `mujwsfhkocsuuahlrssn`, paquete `com.fenice.geofieldgps.preview`, misma firma de v28. No desinstalar, borrar datos ni hacer downgrade.
- Mismo actor pmunoz02 en pruebatugeo. Verificar mediante metadatos, sin extraer credenciales.
- Comparar los 2.651 históricos por huellas y los cuatro nuevos por UUID y revisión. Detenerse si existe un cambio no explicado.
- Web Preview corregida en Ready y APK v29 verificado. El servidor conserva autenticación, aislamiento y privacidad territorial. No se requiere SQL remoto.

## Instalación controlada, después de avisar

1. Registrar los ajustes de red originales y desconectar Wi-Fi/datos. Verificar `Active default network: none`. La instalación puede emitir MY_PACKAGE_REPLACED y arrancar componentes; hacerla sin red evita envíos por ese efecto.
2. Instalar v29 con actualización conservadora, sin borrar datos. Verificar paquete, firma, versión y firstInstallTime. Pausar Preview con force-stop inmediatamente después, antes de restaurar la red.
3. Abrir exclusivamente `com.fenice.geofieldgps.preview/com.fenice.geofieldgps.GpsReviewActivity`. No abrir WebViewActivity. La pantalla de revisión no inicia GPS y establece una pausa manual que bloquea captura y dispatcher. Comprobar que el servicio siga ausente.
4. Restaurar los ajustes de red originales. Pulsar «Consultar salud (sin iniciar GPS)». Exigir HTTP 200 con ámbito propio y metadatos válidos. Una consulta de salud no acredita servicio activo ni sincronización completa. Ante 401, 403 o 503, conservar los datos y detener el piloto.

## Lote cerrado

Pulsar «Revisar pendientes nuevos». El diálogo debe mostrar exactamente estos cuatro UUID:

- `6fa3d4d6-0708-467b-9351-5fefb484011b`
- `4a1d93a9-19b3-4c89-8513-0b029425f16c`
- `6afb405c-1c59-4e42-a362-a3172ca651ac`
- `da853fa2-301b-4c31-b7a4-8e64801f271d`

Solo entonces confirmar «Sincronizar este lote» una vez. La selección conserva UUID, cuerpo, fechas y revisión; no incluye llegadas posteriores ni los seis registros ya confirmados. No fuerza next_retry ni sustituye una fila cambiada por otra.

El servidor revalida identidad, sesión, privacidad, asignación, vigencia y retiros. Si la autorización actual ya no permite la captura, no ampliarla para obtener un pase. Una respuesta incierta o rechazada detiene el lote, sin reintento automático. Los 2.651 históricos quedan excluidos.

## Verificación de cierre

- Por UUID: registrar HTTP, revisión y recibo explícito. HTTP 200 solo no basta; exigir `stored:true` válido, nunca un `ok` legacy o `stored:false`.
- Mediante la API existente de Preview, consultar únicamente metadatos del servidor filtrados por organización, actor y los cuatro UUID. Seleccionar `id,client_position_id,org_id,user_id,recorded_at,created_at`; debe existir una fila por UUID. No consultar coordenadas ni ejecutar SQL remoto.
- Si los cuatro son aceptados, la cola debe mostrar cuatro confirmaciones adicionales y cero pendientes elegibles. Los seis anteriores y todos los históricos deben conservarse. Si alguna operación falla, no declarar éxito ni repetirla automáticamente.
- Comparar de nuevo las huellas y contadores de los 2.651 históricos, sin abrir sus payloads.
- Mantener GPS pausado durante todo el lote. Guardar las evidencias y actualizar DOCS.
- «Reanudar seguimiento» es una acción separada. No pulsarla hasta verificar los recibos y avisar al usuario. No es un efecto de consultar salud ni de terminar el lote.

## Parada segura

Cancelar ante cambios de identidad, selección, revisión o integridad, y ante 403, 410, 422, respuestas inconclusas o fallos temporales. No usar fallback, renovación manual, limpiezas o reparaciones. Mantener la pausa y preservar todas las filas. Restaurar la red original con la app segura. No desinstalar ni volver a v27. Mantener 3B, retención y archivo apagados.
