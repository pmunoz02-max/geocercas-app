# Evolution 3B — Bloque local de recorridos, reintentos y eventos

## Decisión y alcance
**GO LOCAL**, no GO de instalación/activación remota. Autorización del usuario: diagnosticado el bloqueo operativo, avanzar localmente sin esperar a certificar la captura 3A. **3A mantiene pendiente su piloto positivo real**; permanece publicada solo su versión b864286e. No se atribuyen los resultados de laboratorio a un dispositivo o servidor real.

No se modificó el flujo de emisión/aceptación de tokens, no se crearon cuentas, invitaciones ni credenciales operativas. No SQL remoto, commit, push ni deploy; Producción/main/DEMO intactos. Los hashes de sesión inventados son fixtures aislados, no credenciales para Preview.

[Diagnóstico y pasos exactos](2026-12-29-gps-runtime-operational-diagnosis.md). El mensaje depende del triplete local y no demuestra un fallo de ingesta. La asignación no emite token; sí condiciona la selección administrativa y almacenamiento inside-only actual. El seguimiento automático de TrackerGpsPage requiere puente Android, no solo sesión web.

## Implementación agrupada
- **Recorridos:** política por organización deshabilitada por defecto. full_route conserva nuevas observaciones autorizadas incluso fuera de geocercas o sin asignación actual. inside_only explícito sigue disponible. No se modifican muestras previas ni planes/cuotas; volumen y almacenamiento pueden aumentar al activar full_route.
- **Idempotencia:** recibo por org/tracker y client_position_id; payload distinto con mismo UUID es conflicto. Para legacy, JSONB recibido exactamente igual más captura estable forma una solicitud lógica, sin usar cercanía/velocidad. No garantiza distinguir dos muestras físicas indistinguibles sin UUID. Sin timestamp estable se rechaza; histórica sin recibo demostrable se marca unverified, no se adopta ni duplica silenciosamente.
- **Eventos:** la misma transacción guarda posición, recibo, cursor/contexto y ENTER/EXIT derivado en la tabla existente. Fallo del evento revierte toda esa muestra nueva. Baseline/contexto nuevo no fabrica una entrada; atraso, empate y fecha futura no retroceden/adelantan estado actual. Reintento no añade eventos.
- **Ruido:** borde alcanzado por precisión, precisión desconocida y simulación explícita impiden transición, sin eliminar observación original. Confirmaciones/permanencia configurables por org y tracker (worker/machinery/fleet/custom). No filtro máximo universal de velocidad/precisión. Contexto es geometría/asignaciones al procesar, no reconstrucción retroactiva.
- **Autorización:** identidad solo del runtime existente; org activa/no suspendida, membresía tracker y runtime vigente revalidados bajo locks compartidos, cursor serializado por org/tracker. RPC SECURITY DEFINER, search_path vacío, UTC; solo postgres/service_role, tablas privadas con RLS forzada y sin acceso directo.
- **API:** gate GEOFIELD_GPS_3B_ENABLED ausente/false conserva el comportamiento 3A. Al activar exige ambiente/rama Preview y proyecto exacto; solo llama la nueva RPC, valida recibo e identidad y falla cerrado si falta contrato. Sin INSERT alternativo ni helpers Storage.

## SQL definitivo propuesto, impacto y rollback
[Procedimiento completo](../EVOLUTION_GPS_PHASE3B_LOCAL_RUNBOOK.md).
Instalación: supabase/migrations/20261229150239_evolution_3b_gps_ingestion_preview.sql.
Huella del SQL probado: 2eb1cda288402465b8def340f4d19fb32919dd6debedc2a716633c05acc2beba.

Cinco tablas privadas nuevas; cinco columnas anulables y un índice único parcial en tracker_geofence_events. Sin columnas nuevas en tracker_positions, sin reescritura de filas previas ni RLS/grants históricos. Nuevas capacidades se limitan a la RPC, no al acceso directo. Políticas sin filas/enabled=false, por lo que instalar no activa recepción nueva.

Parada: evolution_3b_stop.sql deshabilita políticas y revoca RPC, conservando toda evidencia. Retirada física: evolution_3b_remove_reviewed.sql exige ausencia de datos/configuración/consumidores identificados y usa RESTRICT, nunca CASCADE. No retirar después de uso; conservar esquema y usar parada lógica. SQL dinámico/consumidores HTTP requieren revisión operativa antes de retirada, no se presume detección completa.

El contrato se ensayó con esquema sintético compatible con archivos locales; no se leyó ni certificó el esquema remoto actual. evolution_3b_preflight_readonly.sql está preparado, no ejecutado. Debe contrastar tipos/triggers/índices reales antes de aprobar instalación; no sustituirlo por suposiciones sobre el snapshot histórico.

## Pruebas y resultados reales
- PostgreSQL/PostGIS local 17.6: **54/54**, exit 0. Contenedor sin red ni puertos, creado y retirado por el arnés. Script supabase/verification/evolution_3b_local.py.
- **194/194 pruebas en 11 archivos**, exit 0: incluye las 159 de 3A/cobertura/movimiento sin cambiar expectativas, más fronteras 3B e integración con endpoint. No conexiones remotas en mocks.
- **npm run build exit 0**, 44,87 s. Avisos previos de Browserslist/chunks/opciones de compilador no bloqueantes, sin cambios de dependencias por ellos.
- Reintentos concurrentes UUID y legacy producen una posición/recibo; conflictos, aislamiento org/usuario, revocación/caducidad, org suspendida, precisión/simulación, fechas inválidas y futuras, empate/atraso, baseline/perfil, ENTER/EXIT, atomicidad ante fallo simulado, retirada segura, reinstalación y parada preservadora.
- Primer intento SQL detectó ambigüedad local de variable/columna lat; corregida con bloque cualificado antes de resultados finales. No se alteraron pruebas anteriores para ocultarlo.
- Evidencia local: outputs/EVOLUTION_3B_LOCAL_RESULTS.json; no se generaron informes operativos reales.

## Pendientes materiales
1. Certificar captura/reintento real de 3A con invitación/código vigente, contexto tracker correcto y móvil/puente nativo; no está resuelto por este laboratorio.
2. Contraste mínimo de estructura/consumidores remotos solo cuando se autorice SQL READ ONLY; aprobar el archivo exacto antes de instalar. No se da GO remoto anticipado.
3. Acordar capture_mode y perfiles para piloto acotado. Falta de UUID/hora estable en emisores antiguos impide una garantía física universal; actualizar esos emisores o gestionar discrepancia explícita. No inferir identidad por posición similar.
4. Despliegue/activación/piloto 3B requieren aprobación separada; no publicar este árbol local todavía. Sin operación permanente ni contratación de servicios.
