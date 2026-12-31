# Fase 6B FIX02 - piloto interior detenido por contexto nativo

## Hallazgo real

El usuario informa estar dentro de geocerca asignada en pruebatugeo. La lectura inicial del telefono v28 muestra dos confirmaciones nuevas y cache territorial presente; antes de certificar se compara la identidad nativa con la linea base.

Mismo usuario, otra organizacion. Consulta exclusiva de metadatos en Supabase Preview mujwsfhkocsuuahlrssn identifica la huella de organizacion actual como Test Limite Org (5500b0ab-fa37-4232-89ae-31d70ccc56a9). La organizacion solicitada pruebatugeo es ea4f7ebc-651a-48b9-9ac3-b0bdbee1db9a. Las confirmaciones iniciales y las cinco observadas posteriormente pertenecen al contexto nativo Test Limite Org; NO acreditan el piloto de pruebatugeo ni se convierten en evidencia de persistencia remota de esa organizacion.

No se consulta contenido GPS de Test Limite Org ni se extraen coordenadas o credenciales. La lectura de SQL se limita a UUID/nombre/estado de organizaciones. No se modifica ningun dato remoto, cuenta, asignacion, geometria ni token.

## Contencion e integridad

La desconexion breve iniciada con la cache observada se interrumpe al verificar el contexto; Wi-Fi/datos se restauran, red predeterminada activa216. Se pausa Preview mediante force-stop para no continuar el piloto en otra organizacion. No se desinstala ni se borra almacenamiento. Todas las bases historicas/WAL conservan exactamente las huellas de la linea base previa a instalar v28: los2651 pendientes originales siguen preservados, aunque el contador POR SCOPE de otra organizacion muestre otros grupos.

El usuario confirma haber seleccionado pruebatugeo y reanudado; se vuelve a comprobar ANTES de continuar. La sesion nativa sigue vinculada a Test Limite Org. No se repiten cambios de selector ni se inyectan credenciales para forzar el resultado.

## Mecanismo existente revisado

TrackerGpsPage.jsx obtiene la sesion runtime de URL/almacenamiento mediante selectRuntimeSession y llama al bridge con runtimeToken/trackerUserId/orgId unidos. Cambiar la organizacion visual del contexto administrativo no renueva ese runtime.

TrackerInviteStart.jsx ofrece el flujo legitimo: aceptar enlace de activacion o claimTrackerPairing, persistTrackerSessionFromResponse y startNativeBridge(session). Se necesita enlace/codigo vigente de pruebatugeo utilizado en EL MOVIL. No se fabrican tokens, editan preferencias, reconstruyen credenciales ni amplian permisos. Si no hay codigo vigente, se requiere generarlo por el flujo administrativo normal de Invitar tracker para la misma cuenta autorizada.

## Estado

NO-GO temporal para certificar interior/offline/vencimiento de pruebatugeo hasta verificar runtime nativo correcto. No se atribuye este bloqueo a perdida de datos ni se certifican capturas de otra organizacion. No se repiten240 pruebas, modifican codigo/SQL ni se hace commit/push/deploy en este tramo. Se conserva APKv28 y el cierre exterior previo. 3B, retencion y archivo siguen sin activarse; Produccion/main/DEMO intactos.

Evidencias locales privadas: GEOFIELD_FIX02_INTERIOR_INITIAL.json, INTERIOR_SCOPE_REVIEW.json, INTERIOR_SCOPE_PAUSED.json, INTERIOR_CORRECTED_SCOPE.json y estados de red. Ninguna contiene coordenadas ni valores de credenciales.


## Correccion operativa preparada mediante la interfaz real

La imagen enviada por el usuario mostraba pairing_code_id0ab490a4-06b0-43cb-bbdb-aa6f8cf72aae. Consulta de metadatos confirma Test Limite Org, no pruebatugeo; no se consume ese codigo.

Se utiliza la sesion administrativa existente pruebatugeo@gmail.com en Chrome, exclusivamente https://preview.tugeocercas.com/invitar-tracker. La seleccion efectiva inicial era5500b0ab-fa37-4232-89ae-31d70ccc56a9, lo que explica el codigo equivocado. Se cambia por el selector normal a ea4f7ebc-651a-48b9-9ac3-b0bdbee1db9a, se espera sincronizacion y se selecciona la persona existente pmunoz02@gmail.com. Se pulsa Generar codigo, nunca Enviar invitacion (sin correo enviado por el agente).

Nuevo pairing_code_id4fdbd15e-cd2b-4237-aca3-e3a36ba8d73e, verificado por lectura: organizacionpruebatugeo, actor destinatario49715346-0f7b-4f81-9286-c27000263c0b coincide, active=true, use_count=0/max_uses1, sin revocacion y expires2027-01-03T17:13:36.129674Z. El codigo secreto solo se muestra al usuario en la interfaz/chat para utilizarlo en el movil; no se guarda en documentos ni repositorio.

Esta accion de aplicacion crea la entrada normal de emparejamiento autorizada por el flujo del piloto. No es SQL de modificacion ni una credencial artificial insertada con privilegios; no cambia roles, membresias, asignaciones o alcance territorial. La activacion debe realizarse con la sesion tracker del movil, no con la cuenta administrativa del laptop. Se facilitan la ruta /tracker-invite y el boton Activar tracking con codigo, seguido de abrir la app Preview.

Ultima lectura del nuevo codigo: todavia sin uso. Se espera que el usuario complete el flujo normal en el telefono y luego se volvera a comprobar contexto NATIVO antes de cualquier desconexion o certificacion. No se declara aun interior/offline/vencimiento de pruebatugeo acreditado.


## Rechazo personal_already_linked_to_other_user

Usuario aporta captura con ese error al activar el codigo correcto. Lectura de metadatos: persona3e2d1bca-48a3-465b-ad2d-91e39aeb878f de pruebatugeo vinculada a usuario49715346-0f7b-4f81-9286-c27000263c0b, emailpmunoz02@gmail.com; auth.users contiene esa misma cuenta/UUID. El codigo4fdbd15e-cd2b-4237-aca3-e3a36ba8d73e permanece activo y use_count0. No existe evidencia que justifique reasignar la persona.

Se contrasta la funcion RPC desplegada: ese error solo se devuelve si personal.user_id es no nulo y distinto de p_tracker_user_id. APIaccept-tracker-invite obtiene dicho parametro de auth.getUser del Bearer recibido, no de un campo editable del formulario. Por tanto el rechazo evidencia una identidad solicitante distinta del destinatario; no se afirma cual cuenta concreta envio ese intento, porque Chrome no estaba conectado y no se extrajeron tokens ni sesiones del navegador.

Se recomienda completar el flujo en Chrome DEL MOVIL, pestaña de incognito, loginPreview con pmunoz02@gmail.com y despues /tracker-invite. Asi no se cierra la sesion administrativa del laptop ni se borran datos de la app. Mismo codigo aun vigente, nunca nueva vinculacion manual o SQL correctivo. Se verifica de nuevo que todas las bases historicas/WAL conservan las huellas; la organizacion nativa aun no es pruebatugeo. Piloto interior/offline/vencimiento permanece pendiente de activacion correcta.

Sin modificaciones remotas, cambios funcionales, commit/push/deploy o repeticiones de pruebas. 3B/retencion/archivo sin cambios.


## Continuacion real: interior/offline/vencimiento v28

Contexto nativo pmunoz02/pruebatugeo finalmente verificado. Cuatro capturas interiores tienen fila unica en Supabase Preview; cuatro nuevas offline permanecen cifradas, no confirmadas ni enviadas al servidor. Vencimiento observado con callback posterior y cola sin crecimiento. Los2651 historicos mantienen exactamente hashes/conteos originales. Red restaurada con Preview pausado ANTES para evitar reenvios. Consulta web de salud no autorizada sigue pendiente y no se declara cierre integral Fase6. Sin cambios funcionales/SQL remoto/commit/push/deploy. [Informe real](2026-12-31-evolution-phase6b-fix02-interior-offline-expiry.md).
