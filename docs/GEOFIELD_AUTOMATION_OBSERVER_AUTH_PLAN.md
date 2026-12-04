# Piloto del observador — entorno y autenticación temporal

4 de diciembre de 2026. Preparación local; no hay credencial creada, extraída o persistida, servicio instalado ni ejecución autenticada remota del observador. La elección laptop/servidor se consultó al usuario; se prepara provisionalmente laptop temporal, sin desplegar hasta confirmar el entorno.

## Entorno propuesto para el primer piloto

- Proceso Node24 en la laptop actual, bajo la cuenta del usuario, ejecución explícita y supervisada. No requiere móvil, Docker, privilegios elevados ni servicio de Windows.
- Único destino de la herramienta: Preview HTTPS `preview.tugeocercas.com`, sin redirects. Verificación TLS normal; preflight rechaza NODE_TLS_REJECT_UNAUTHORIZED=0. No modificar firewall, certificados ni políticas de red para facilitar el piloto.
- Una a tres muestras, intervalo60s, timeout25s por GET; ventana máxima calculada hasta200s para tres muestras. No activar scheduler, delegación, worker ni jobs de negocio. La ejecución finita continúa siendo distinta de vigilancia sostenida.
- Informe nuevo exclusivamente en outputs local, sin archivos de token, .env, comandos con secretos, publicación, correos o webhooks. El observador no cifra el informe ni certifica ACLs del host: revisarlas antes de instalar operación permanente.

## Credencial y límites de confianza

Usar solo una sesión de usuario existente owner/admin vigente de la organización de prueba. No usar service_role, anon, una cuenta tracker ni claves administrativas para impersonar al usuario. La API existente verifica Auth y membresías en cada GET.

`lib/automation-observer-credentials.js` consume el valor de GEOFIELD_OBSERVER_BEARER y lo retira inmediatamente del objeto de entorno del proceso. Mantiene únicamente una referencia temporal para las lecturas; dispose elimina esa referencia al terminar. Eso no prueba borrado forense de memoria ni limpia el entorno de un shell padre: el operador debe evitar persistencia o historial y retirar cualquier variable del padre por su canal seguro.

Decodifica el JWT sin validar su firma **solo para rechazar** issuer/sub/aud/role incompatibles, vigencia insuficiente, nbf futuro o duración excesiva. No considera que una firma o permiso sea válido por esas claims. La prueba con JWT sintético confirma que un rechazo del servidor sigue deteniendo la lectura. No se usa user_metadata para autorizar.

Exige issuer del proyecto Preview, sub coincidente con el usuario esperado, role/aud authenticated y tiempo disponible suficiente para toda la ventana más30s; para tres muestras exige230s. El script no refresca tokens. No amplía la vigencia de la sesión ni crea una autorización con alcance reducido en Supabase: un token existente conserva sus permisos originales. Por eso el piloto debe ser temporal y sin exponerlo a archivos o comandos. Ante revocación/401/403 se detiene, sin buscar otra cuenta.

El CLI de ensayo permite fixture histórica sin red; la ruta real queda limitada por observerPilotPlan a tres muestras y60s. El token no forma parte de objetos serializables, informes o mensajes de error. El resumen del informe puede registrar el modo de sesión y su vencimiento, sin el token. La cancelación de ventana aborta la consulta activa; si cae el proceso se conserva el archivo parcial y no se anuncia éxito ni se sobrescribe automáticamente.

## Puertas de ejecución y evidencia

1. Confirmar laptop o servidor. Si se elige servidor, preparar aislamiento, propietario, acceso y custodia por separado; no trasladar allí la sesión de navegador de forma implícita.
2. Establecer un canal de autenticación gestionado por el usuario que permita entregar la sesión existente al proceso temporal sin copiarla en este chat, archivos o historial. Esa entrega aún no se ha implementado/probado y no se sustituirá por extracción del almacenamiento de Chrome.
3. Una vez disponible el canal seguro, ejecutar la lectura real con org/usuario explícitos, grabar informe/hash y comprobar permisos, conectividad y cierre. No atribuir un ensayo con fixture o fetch simulado a este piloto.
4. Al terminar, dispose, comprobar proceso cerrado y registrar el resultado. Cambiar o crear cuentas, permisos, tokens persistentes, máquina remota, canales de aviso o una instalación sostenida requiere alcance propio.

Pruebas locales de credencial/preflight, observador y diagnóstico; sin autenticación real. Ensayo histórico CLI actualizado en outputs/GEOFIELD_OBSERVER_AUTH_REHEARSAL_20261204.json, marcado rehearsal=true. Se preserva la prueba de la API autenticada previa, pero no se presenta como despliegue independiente del observador.

La primera dependencia pendiente es el canal de autenticación seguro, no una nueva migración SQL. No pedir al usuario pegar tokens en el chat ni reutilizar la clave service_role del servidor para evitar esa dependencia.
