# 7L-D — Configuración, límites y corte de emergencia

2026-12-02, America/Guayaquil. Exclusivamente Preview mujwsfhkocsuuahlrssn. El piloto positivo 7L-C y la recuperación tras caducidad están verificados. Esta etapa prepara ejecución delegada limitada a materializar; habilitar una regla no despacha ni genera archivos.

## Entregas y puertas

1. **7L-D-A:** base SQL cerrada de configuración y auditoría. Dos tablas con RLS sin políticas/grants directos; helpers privados. SQL exacto, reversión protegida y pruebas locales antes de pedir su aplicación. No modifica las RPC 7L-B ni el piloto supervisado 7L-C.
2. **7L-D-B:** escritura idempotente y recuperación de configuración, lectura autenticada, integración atómica del corte y presupuestos en la futura admisión/efectos delegados. Propietario configura, asigna/renueva delegación, habilita y restablece; administrador vigente puede activar el corte. Validar permisos actuales antes de recuperar recibos. Una bandera guardada por 7L-D-A no constituye todavía un corte operativo.
3. **7L-D-C:** HTTP/interfaz ES/EN/FR, revisión/confirmación, conflictos por versión y piloto autenticado; estado actual separado del recibo histórico. Probar revocación, agotamiento de límites, corte concurrente, reinicio y recuperación antes de afirmar disponibilidad del trabajador.
4. **Disparador de Preview separado:** solo con revisión y autorización explícita posteriores. Exige equidad entre páginas y recuperación durable sin saltar comandos inciertos; no instalar cron al terminar A/B/C. Despacho, informes y distribución continúan separados.

## Política propuesta

Sin fila equivale a ejecución periódica desactivada; no se inicializan todas las organizaciones ni se hereda permiso de otra. La primera fila nace desactivada, sin corte activo ni delegado. Las cantidades tienen límites de base de datos y no aceptan valores ilimitados.

| Parámetro | Inicial | Rango |
|---|---:|---:|
| Intervalo mínimo entre ciclos aceptados | 300 s | 300–3600 s |
| Ciclos por hora móvil del servidor | 6 | 1–12 |
| Candidatas por ciclo | 5 | 1–5 |
| Materializaciones por día UTC | 100 | 1–100 |

Delegado explícito de la misma organización, vigente como owner/admin en ambos catálogos de membresía. Caducidad obligatoria mayor al reloj del servidor y como máximo 30 días al asignar/renovar/habilitar. No hay creación de cuenta técnica, credenciales ni concesiones automáticas. La API futura debe exigir confirmación explícita del propietario para la delegación y activación. Revocación, organización suspendida o caducidad impiden nuevo trabajo aunque una bandera siga habilitada.

Cambiar delegado, caducidad o límites exige que la configuración ya esté desactivada y continúe así en esa escritura. Activar es una segunda operación. El administrador solo puede pasar a corte activo y ejecución desactivada, manteniendo los demás parámetros. El corte se enclava: un propietario lo limpia en una escritura que permanece desactivada y habilita en otra. Motivo obligatorio de 1–240 caracteres sin espacios exteriores. Cada escritura aceptada incrementa exactamente una versión y conserva snapshot exacto, actor y hora del servidor; la versión sirve como generación para invalidar autorizaciones antiguas incluso si se apaga y vuelve a encender.

## Contrato de integración obligatorio para 7L-D-B

Antes de cada admisión o efecto delegado: permisos actuales, fila de política bloqueada, versión/generación, delegado, caducidad y corte, además del bloqueo de ciclo y su token. Mantener un orden único de bloqueos; no comprobar el corte en una petición anterior y luego escribir sin protección. Un efecto ya confirmado puede recuperarse por GET sin volver a consumir presupuesto; los comandos pendientes conservan UUID y recibo. Una reserva de una generación anterior no recupera autorización tras desactivar/reactivar.

El corte debe serializar con el efecto: si el efecto confirma primero queda en el historial; cuando confirma el corte ningún efecto delegado posterior puede pasar con la configuración anterior. No promete abortar una transacción ya confirmada ni cancelar programaciones existentes. Lectura, recuperación de recibos y cierre seguro deben seguir disponibles. El alcance previsto es la ejecución delegada; cualquier cambio del comportamiento manual de 7L-C debe ser explícito y probado.

Adquisiciones aceptadas consumen el límite de hora aunque el ciclo esté vacío o después se detenga; replay/reclaim no cuentan como otro ciclo. Materializaciones confirmadas consumen el día UTC del servidor una vez; fallos revertidos y replay no duplican consumo. El control y el registro del efecto deben compartir transacción y bloqueo por organización. No basta con contadores del navegador ni con leer un contador antes de tomar el bloqueo. La selección debe respetar el máximo de candidatas y resolver la equidad entre páginas antes de ejecución periódica; la base A aún no implementa estos contadores ni el recorrido.

## Estado

7L-D-A autorizada/aplicada el2 de diciembre de2026 en Preview, migration20261203023502.109 controles PostgreSQL17.12 locales sin red conservados. Verificación remota de transiciones/auditoría y30 denegaciones revertida completa; nuevas tablas0/0, datos y funciones anteriores intactos. Dos INFO RLS sin políticas intencionales. Siguiente7L-D-B RPC idempotentes y aplicación atómica de política/presupuestos. No hay RPC pública, trabajador ni disparador nuevo. Producción, facturación y Android/GPS quedan fuera. Ver GEOFIELD_AUTOMATION_STAGE7LDA_REVIEW.md y outputs/GEOFIELD_AUTOMATION_STAGE7LDA_APPLIED.json.

Preparación7L-D-B2026-12-02: cuatro RPC SQL de servicio, journal idempotente y vínculo inmutable de generación por ciclo; límites y corte comparten bloqueo/transacción con los efectos. Dos wrappers manuales rechazan identidades delegadas y conservan el flujo manual positivo.134 controles PostgreSQL17.12 locales sin red aprobados, incluidas cuotas/corte concurrentes, caducidad durante efecto, rollback de journals, reclaim y rol service_role real. SQL NO aplicado, SHA256330d6e2f9a93aa7152839622e3ed67de5132a491afc34b5a34bbad21305fface. Remoto sin cambios. Siguiente autorización exacta7L-D-B; HTTP/interfaz/piloto en7L-D-C, sin disparador periódico.

Cierre7L-D-B2026-12-02: SQL exacto autorizado/aplicado Preview, migration20261203030152. Replay/recuperación de configuración y ciclo delegado vacío, cuota, corte, rechazo por endpoint manual, cierre seguro y30 denegaciones de tablas/8 RPC verificados en pruebas revertidas; lectura service_role READ ONLY aprobada. Configuración/eventos/journal/vínculos0/0/0/0 y datos/hashes anteriores intactos salvo los dos wrappers previstos.134 controles locales conservados; dos INFO RLS sin políticas intencionales. Siguiente7L-D-C HTTP/interfaz y piloto autenticado positivo. Sin worker, disparador, despacho, informes ni Producción.

Actualización7L-D-C2026-12-02: HTTP/interfaz ES/EN/FR publicadas Preview, runtimeee4ff4e;197 pruebas,16 recorridos handler-PostgreSQL local, build2674 y3 controles HTTP públicos aprobados. Lectura y configuración desactivada v1 comprobadas con sesión owner real; regla de prueba creada en pausa. Delegación/ciclo positivo/corte/limpieza web pendientes de confirmación explícita al conceder la delegación. No habilitar por silencio. Sin trabajador ni disparador periódico. Ver GEOFIELD_AUTOMATION_STAGE7LDC_REVIEW.md.

2026-12-03 — Reanudación 7L-D-C: venció la ventana autorizada sin guardar ni habilitar delegación. Nueva revisión no enviada preparada hasta 08:00 America/Guayaquil; requiere confirmar la nueva duración. Lectura remota 11:55:27 UTC: política v1 deshabilitada, sin delegado/vencimiento, cero ciclos delegados y eventos/operaciones 1/1. Secuencia de piloto, recuperación y limpieza documentada en GEOFIELD_AUTOMATION_STAGE7LDC_REVIEW.md. No hay escrituras remotas en esta reanudación; piloto positivo sigue pendiente.

2026-12-03 — 7L-D-C: piloto web autenticado positivo y limpieza completados en Test Limite Org Preview. Un ciclo delegado completado, una candidata materializada, recuperación GET tras cerrar/reabrir pestaña y corte observado. Configuración final v6 deshabilitada, sin delegado/vencimiento; regla nueva pausada v3 y programación cancelada v2. Solicitudes9/ejecuciones4 y hashes previos intactos. Sin despacho, informes, cron ni Producción. Evidencia outputs/GEOFIELD_AUTOMATION_STAGE7LDC_PILOT_COMPLETED.json. Siguiente puerta: equidad entre páginas y recuperación durable antes de proponer un disparador separado.

2026-12-03 — 7L-E preparada, SQL NO aplicado: rotación durable por organización para adquisiciones delegadas, journal inmutable y avance atómico con el recibo. Páginas vacías avanzan; replay/GET/reclaim/efectos/cierre y cambios de generación no reinician ni duplican el recorrido. 76 controles PostgreSQL17.12 sin red, 14 selecciones compatibles con el contrato actual y 198 regresiones aprobadas. Reversión vacía exacta; con historial bloqueada. Preview conserva política v6 deshabilitada y ciclos3/ocurrencias5/programaciones12/solicitudes9/ejecuciones4. Pendiente autorización exacta de outputs/GEOFIELD_AUTOMATION_STAGE7LE_REVIEW.sql, SHA2566cb210fad3b429a2b0284ff0d627127ef7585c37f81edda7a30564a07d949a54. No hay disparador, despacho, informes ni cambios de Producción. Ver GEOFIELD_AUTOMATION_STAGE7LE_REVIEW.md.

2026-12-03 — SQL 7L-E exacto autorizado/aplicado exclusivamente Preview, migration20261203144151; SHA2566cb210fad3b429a2b0284ff0d627127ef7585c37f81edda7a30564a07d949a54. Comprobaciones de lectura y30 denegaciones reales revertidas aprobadas; dos INFO RLS sin políticas intencionales. Posiciones/visitas0/0, política v6 deshabilitada sin delegado, ciclos3/ocurrencias5/programaciones12/solicitudes9/ejecuciones4, hashes de datos y demás funciones intactos. Evidencia outputs/GEOFIELD_AUTOMATION_STAGE7LE_APPLIED.json. Siguiente: piloto autenticado de rotación y recuperación con alcance temporal separado; no instalar disparador. Sin despacho, informes ni Producción.

2026-12-03 — Piloto autenticado7L-E parcial y limpiado: primera página de cinco reglas, una visita y recuperación GET tras cerrar pestaña confirmadas; cierre seguro por caducidad. Revisión automática bloqueada por uso y posterior desconexión impidieron segunda página/vuelta. Limpieza verificada: política10 deshabilitada sin delegado, seis reglas pausadas v3, cero running/activas y sin efectos nuevos. Restan dos ciclos con nueva concesión temporal; no marcar piloto completo. Evidencia outputs/GEOFIELD_AUTOMATION_STAGE7LE_PILOT_CLEANUP.json.
