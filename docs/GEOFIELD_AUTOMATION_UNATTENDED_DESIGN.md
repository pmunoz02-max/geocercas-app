# Automatización desatendida: siguiente bloque funcional

Propuesta de implementación, no capacidad instalada. No crea SQL, credenciales, trabajos ni efectos remotos.

## Brecha concreta

El disparador 7L-F materializa programaciones. El despacho 7I-D-B crea solicitudes sin ejecutar informes. El trabajador 7D genera y confirma un artefacto privado por una solicitud autorizada. La bandeja 7N registra entrega interna y acuse declarado. Son contratos separados: su existencia no acredita una cadena periódica desatendida.

No ejecutar endpoints administrativos en un cron con una sesión personal guardada. No reutilizar los START de pilotos: sus ventanas y versiones pertenecen a pruebas cerradas.

## Flujo propuesto

1. Una configuración explícita por organización, inicialmente apagada, delimita permiso, vencimiento, fuente, formatos y presupuesto. La autorización para materializar no concede autorización para generar ni para entregar.
2. Un ejecutor de servidor selecciona una cantidad acotada de programaciones vencidas elegibles. Registra durablemente la intención y el identificador estable antes de despachar. Revalida actor/autorización, fuente y versiones en la transacción de dominio.
3. Cada programación produce como máximo una solicitud recuperable. Ante respuesta perdida se consulta la misma operación; no se inventa otro UUID. El despacho no equivale a generación satisfactoria.
4. Una reserva de ejecución existente limita concurrencia e intentos. Se reutiliza la generación y comprobación de hash/tamaño de 7D, extrayendo lógica compartida de servidor si hace falta; no se duplica un generador nuevo.
5. La finalización enlaza el artefacto confirmado. Un timeout o un objeto sin manifiesto exige conciliación antes de reintentar. No borrar objetos ni auditoría como compensación automática.
6. La entrega interna queda como paso separado y solo para destinatarios expresamente configurados y vigentes. Sin destinatario autorizado se conserva el artefacto privado y se muestra pendiente de entrega. No añadir correo, webhook ni acuse automático de lectura humana.

## Límites y recuperación

Presupuesto separado para materializaciones, despachos, ejecuciones y bytes. Un máximo de trabajo por despertar y una fecha límite total; sin bucles que vacíen toda la cola. Corte de emergencia impide comenzar el siguiente paso. No prometer que revierte transacciones ya confirmadas ni que interrumpe instantáneamente SQL en curso.

Un intento incierto detiene la cadena correspondiente y conserva su recibo/operación; otras organizaciones no heredan sus credenciales ni destinatarios. La revocación detiene trabajo nuevo aunque exista una programación anterior. La pérdida del proceso se resuelve desde estado durable, no desde memoria o una pestaña abierta.

Antes del SQL revisable se debe resolver en código el contrato de identidad delegada de servidor, sus permisos mínimos y revocación. No conceder service_role al navegador ni ampliar los permisos del trabajador actual para evitar esa decisión. Mantener desactivado hasta contar con observación persistente y procedimiento de parada.

## Entrega agrupada y aceptación

Preparar conjuntamente contrato transaccional, adaptador de servidor y controles de operación; conservar las pantallas de historial/diagnóstico existentes. No añadir otro panel de solo lectura como sustituto de la cadena.

Validación local dirigida: replay tras commit/respuesta perdida; dos ejecutores que compiten por la misma programación; revocación entre pasos; límite agotado; artefacto ya confirmado; caída y recuperación; corte antes del siguiente paso. Un único piloto Preview con presupuesto de un informe y cierre explícito bastará para el recorrido positivo cuando esté implementado y autorizado. No repetir todos los pilotos históricos ni activar operación permanente para demostrarlo.

Este diseño no constituye SQL revisado ni autorización de ejecución. La automatización asistida existente permanece disponible. El monitor independiente, la retención con eliminación y la promoción a Producción conservan sus propias puertas de aceptación.
