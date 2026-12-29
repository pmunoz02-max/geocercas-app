# Preview — «Sesión de seguimiento no disponible»: diagnóstico operativo

Diagnóstico de código y evidencia UI ya observada, sin nuevas consultas o cambios remotos. No se modifica la obtención de tokens ni se generan credenciales operativas. La autorización posterior permite continuar solo el bloque local 3B; 3A no queda certificado por ello.

## Causa exacta del mensaje
TrackerGpsPage.jsx exige un triplete completo runtimeToken + trackerUserId + orgId. Primero elige una fuente completa de URL o almacenamiento; nunca mezcla una credencial con identidad de otra fuente. Si durante 12 segundos no aparece una sesión completa, activa sessionUnavailable y presenta el mensaje. No equivale a una respuesta de rechazo de PostgreSQL, ni demuestra por sí solo una caducidad.

readStoredRuntimeSession() consulta tracker_runtime_token/tracker_access_token, tracker_user_id y tracker_org_id/org_id; rechaza organizaciones contradictorias. LocalStorage/sessionStorage están separados entre ventanas normales/incógnitas y entre navegador/WebView. Iniciar sesión web, cambiar de organización o abrir /tracker-gps no emite un token runtime. En la ventana observada faltaba el token y tracker_org_id; la selección visible correspondía a otra organización. Es suficiente para explicar el mensaje sin una regresión funcional demostrada de 3A.

## Tres condiciones diferentes
| Objetivo | Requisito |
|---|---|
| Obtener token GPS | Aceptación válida de invitación de tracker, o cuenta Preview autenticada + canje de código de emparejamiento válido asociado a su persona/organización. |
| Mostrar listo en /tracker-gps | Triplete completo y coherente obtenido por el flujo anterior. El servidor comprueba vigencia después; presencia local no certifica validez. |
| Capturar automáticamente | Android GeoField Preview y puente nativo disponible/iniciado, permisos GPS y configuración del servicio. JS tracking está deshabilitado en esta pantalla; Chrome de escritorio no inicia el servicio nativo. |
| Guardar una posición en 3A | Token runtime activo/no revocado/no caducado, membresía tracker vigente de su org; asignación vigente hacia geofence activa y punto dentro de ella. El JWT web no sustituye el token GPS. |

El canje de código no contiene una comprobación directa de asignación en la RPC local leída: requiere código activo, no caducado/revocado/agotado, persona no eliminada/coherente y correo/actor correctos. Pero la interfaz administrativa Invitar tracker solo lista personas con asignaciones vigentes. La asignación es, por tanto, requisito práctico del flujo administrativo y condición de persistencia actual, no el mecanismo que crea el token.

La invitación verifica proyecto, organización, identidad, estado/vigencia, límites de trackers y membresía. La renovación exige refresh válido o credencial existente; no recupera una credencial que nunca se aceptó ni sustituye una invitación revocada.

## Pasos exactos para activar seguimiento (no ejecutados)
1. Administrador: abrir https://preview.tugeocercas.com/invitar-tracker, seleccionar **pruebatugeo** (ea4f7ebc-651a-48b9-9ac3-b0bdbee1db9a). Verificar persona pmunoz02@gmail.com, cupo y asignación vigente a geocerca activa. Si no aparece, resolver primero su asignación por el flujo administrativo normal; no copiar UUID ni reactivar registros automáticamente.
2. Elegir una vía normal: usar una invitación vigente existente, o generar un código mediante **Generar codigo** para esa persona. Generar/canjear son acciones operativas de datos; este diagnóstico no las ha realizado. No reutilizar el código histórico del chat ni asumir que siga vigente.
3. En el dispositivo que realizará el seguimiento, iniciar sesión con **la cuenta tracker de Preview**, no la administradora. Abrir la invitación vigente, o https://preview.tugeocercas.com/tracker-invite e introducir el código en **Codigo de emparejamiento** → **Activar tracking con codigo**. Revisar y aceptar el consentimiento del flujo de invitación. Un Magic Link autentica la cuenta; por sí solo no canjea el código GPS.
4. Conservar el mismo contexto hasta completar el flujo: este persiste token+usuario+org y redirige a /tracker-gps. No cambiar a una ventana incógnita vacía ni a otro perfil después del canje. No copiar credenciales manualmente ni enviarlas al chat.
5. Abrir/continuar en **GeoField Preview Android**, asociado a preview.tugeocercas.com (no la app de Producción). Conceder ubicación, preferentemente precisa y en segundo plano según el permiso del sistema; revisar batería sin restricción/autoinicio/datos si se requiere continuidad. Si la página muestra ayuda para abrir la app, falta el puente nativo, no necesariamente el token.
6. Ver **Seguimiento activo**, pero confirmar además una posición recibida: el badge indica que se invocó el puente, no que el servidor guardó el punto. Para el piloto 3A se necesitan asignación vigente y captura dentro de la geocerca. Desde escritorio puede comprobarse una petición con runtime ya emitido, pero no se simula ese token ni se inicia el servicio Android allí.

## Archivos contrastados
src/pages/TrackerGpsPage.jsx; src/lib/runtimeSessionSelection.js; src/pages/TrackerInviteStart.jsx; src/lib/claimTrackerPairing.js; src/pages/InvitarTracker.jsx; api/invite-tracker.js; api/accept-tracker-invite.js; api/send-position.js; api/tracker-session-renew.js; supabase/functions/accept-tracker-invite/index.ts; supabase/migrations/20260603_tracker_pairing_codes_rpcs.sql; server/api-lib/assignment-eligibility.js.

## Decisión
Bloqueo operativo por sesión incompleta; no se ha acreditado token válido rechazado ni duplicación. No corregir auth/UI a ciegas. **Certificación 3A pendiente**. Por autorización expresa del usuario, continuar 3B solo local, sin SQL remoto ni publicación; no confundir sus fixtures con credenciales operativas.
