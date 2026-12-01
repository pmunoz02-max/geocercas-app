ESTADO ACTUAL: 7H restablecida y piloto autenticado aprobado el2026-12-01, runtime dce614c364f288f5619ac389e7eb59f44cebf800.266 pruebas/build2633 aprobados. Inicio, navegación a Productividad y recarga directa de Productividad verificados en Preview con sesión owner existente. Sin SQL nuevo ni Producción.

Corrección de aislamiento: App importa una ruta ligera; Productividad se carga mediante lazy/Suspense dentro de un límite de errores. Las pruebas de fallo de importación/render conservan navegación y aviso localizado, sin mostrar detalles privados. La excepción original no pudo reproducirse de forma fiable: el artefacto público anterior también arrancó en DOM sintético con identidad simulada. No se afirma causa exacta del fallo anterior; se verifica recuperación real con el nuevo aislamiento. Diagnóstico temporal retirado antes de incorporación a Preview.

Piloto Test Limite Org: nueva solicitud XLSX3ff9d1fa-8bc6-4464-a113-f0a0c7f19230, confirmación explícita de cancelación en interfaz, estado cancelled/attempts0/version1 y un evento verificados en SQL. Ningún artefacto de esa solicitud; total4 solicitudes/3 fuentes/3 artefactos/3 objetos. Nuevos intentos cubiertos por pruebas UI/cliente y reglas SQL existentes; no se indujo un fallo real del trabajador. Evidencia outputs/GEOFIELD_AUTOMATION_STAGE7H_RECOVERY_WEB_PILOT.json y GEOFIELD_AUTOMATION_STAGE7H_RECOVERY_TESTS.json.

HISTORIAL DEL INCIDENTE Y ALCANCE ORIGINAL:
ESTADO: RETIRADA DE PREVIEW el 2026-12-01. Usuario confirmó fallo de carga general. Revertido runtime7H en d04d1a8e6fa93d8b0519879219aba0497266440b; código src/server/lib idéntico al cierre7G f1c11ba. Vercel success y carga autenticada de Productividad e Inicio verificadas. Pruebas unitarias/DOM local no bastaron para validar arranque real. Causa exacta pendiente; no volver a publicar7H sin reproducción y verificación de arranque real. Sin cambios de base de datos ni borrado de datos.

# Fase 7H — Cancelación y nuevos intentos controlados

2026-12-01. Preview exclusivamente. Sin nueva migración, grants, cron ni Producción.

POST /api/automation-worker acepta action=cancel con el mismo comando cerrado de cuatro campos; conserva validación web owner/admin, actor verificado, bloqueo tracker, no-store y límites. Llama a la RPC7C existente con los campos de reserva nulos, valida recibo y compara la lectura actual cancelada antes de devolver un resultado sin lease_id. Una carrera con éxito ya confirmado devuelve conflicto. La repetición de cancelación conserva operación y recibo. No borra objetos ni historial.

Detalle del historial muestra cancelación en estados no terminales, con confirmación explícita en la aplicación. Guarda su operación antes del envío y reutiliza tras incertidumbre; sin almacenamiento no envía. Cambiar cuenta/organización/job aborta y descarta respuestas;401/403 retira historial protegido.

Nuevo intento usa un identificador distinto por próximo número de intento; un timeout no lo rota. Se habilita al actualizar el estado cuando retry_wait vence o una reserva vencida termina el backoff30/120s, siempre con menos de3 intentos. El servidor vuelve a imponer bloqueo/reserva/fuente/permisos/límite bajo su reloj; la hora del cliente solo decide disponibilidad visual. No hay temporizador de lanzamiento ni reintento automático. Los estados terminales no ofrecen cancelar ni iniciar.

Prueba remota service_role en transacción revertida: cancelación nueva con0 intentos, repetición idéntica, una acción de auditoría, lectura sin token, rechazo de cancelar solicitud succeeded. Los conteos finales permanecen3 solicitudes/3 fuentes/3 artefactos/3 objetos. El primer intento de prueba sin contexto service_role fue rechazado por require_actor, como corresponde. No se conservaron filas de estas pruebas.

Documentación RPC consultada: https://supabase.com/docs/reference/javascript/rpc. Compilación2632 módulos aprobada tras corregir codificación de un archivo. Regresión final y piloto web se registran al cierre.

Publicada en Preview runtime f85baf30adfd881a6250976b181b54d8bf749844, Vercel success. Regresión final263/263 aprobadas (12 archivos), outputs/GEOFIELD_AUTOMATION_STAGE7H_TESTS.json. Recursos HTTP200 y sintaxis JavaScript válidos. Paquete público arranca en DOM local con red bloqueada y llega a pantalla de acceso tras rechazo de bootstrap esperado; no se usó sesión real. Las pestañas controladas permanecen en blanco, sin errores de consola capturados. Piloto web autenticado pendiente de confirmar carga en Chrome del usuario; no se afirma cancelación persistente ni nuevo intento real. Sin nuevas filas u objetos persistentes en la comprobación remota revertida.



