> Condición posterior obligatoria: [privacidad personas/flotas](../GPS_PRIVACY_PERSONS_FLEETS.md). Se conserva el cierre técnico3A/3B como evidencia; no equivale a garantía universal de privacidad ni autorización de reactivación3B. La vía directa RLS requiere corrección antes de esa reactivación.

# Evolution — Cierre de la Fase 3 en Preview

## Decisión
**GO para cerrar el alcance de desarrollo de la Fase 3 en Preview y preparar la Fase 4.** No quedan bloqueos materiales demostrados dentro del bloque GPS 3A/3B certificado. Esta revisión documental contrasta el plan maestro con implementación y evidencias existentes; no ejecuta pruebas, SQL remoto, activaciones ni nuevas inspecciones de datos.

El cierre no declara operación permanente, certificación de Producción, hardware físico dedicado ni capacidad masiva medida. 3B queda instalada y publicada, pero su política piloto y el interruptor API permanecen apagados según el cierre operativo acreditado. El receptor con el gate OFF conserva el comportamiento 3A inside_only; no se afirma que full_route esté operando continuamente.

## Contraste con el plan maestro
Referencia normativa: ROADMAP_ARCHITECTURE_EVOLUTION.md, apartado Phase 3 — Tracking Engine Hardening. Se reutilizan los cierres 3A/3B; las propuestas y diagnósticos anteriores no representan trabajo todavía pendiente cuando ya fue entregado por 3B.

| Objetivo | Implementación y evidencia existente | Conclusión material |
|---|---|---|
| Evaluación canónica de geocercas | Autoridad de Fase 2 reutilizada; asignaciones por identidad y organización; círculos explícitos y evaluación PostGIS exacta. Inspección remota previa al rollout acreditó compatibilidad de tipos, índices, FK y ausencia de triggers incompatibles. | Cubierto para el receptor certificado; no reabrir autorización de Fase 2. |
| Ruido GPS y precisión | La incertidumbre por precisión desconocida o radio que alcanza el borde impide transiciones derivadas. Confirmaciones y permanencia configurables por org/tracker, perfiles worker/machinery/fleet/custom; nuevo contexto establece baseline. No se eliminan muestras por velocidad, cercanía o precisión grande. | Cubierto por la implementación y pruebas locales existentes. No hacen falta filtros rígidos ni un nuevo ensayo de campo para repetir esa certificación de software. |
| Deduplicación e idempotencia | Unicidad por organización/actor/UUID y recibo; mismo UUID con cuerpo distinto es conflicto. Legacy solo con payload exacto y hora estable, sin inventar identidad física. Cursor serializa solicitudes concurrentes; unicidad de evento por recibo/geocerca/tipo. | Cubierto. Reintento remoto del payload Android devuelve misma posición/recibo, duplicate=true, una sola fila; las pruebas concurrentes locales se reutilizan. |
| Orden temporal y eventos | Posición, recibo, cursor/contexto y ENTER/EXIT en una transacción. Atrasos/empates no retroceden el estado; fechas futuras no adelantan el cursor. Baseline o cambio de contexto no fabrica ENTER. Fallo de evento revierte la muestra nueva. | Cubierto por 54/54 comprobaciones SQL locales, incluidas ENTER/EXIT, atomicidad, perfiles, incertidumbre y reintentos. Cero eventos en el piloto exterior no es un fallo ni prueba de una transición física. |
| Selección de candidatas | Conjunto por org y asignaciones vigentes; geofences por UUID/source explícito; evaluación solo de candidatas y límite de 1000. No se evalúa indiscriminadamente todo el catálogo entre organizaciones. | Resuelto el filtrado lógico para este alcance. No se implementó una nueva optimización bbox ni se midió carga masiva; no hay un cuello de botella material demostrado que justifique abrir otra fase de optimización ahora. |
| Persistencia del recorrido | full_route conserva muestras autorizadas fuera de geocerca; inside_only sigue siendo opción explícita. Política por org deshabilitada por defecto. | Piloto Android real: posición fuera de QuitoA guardada y 17 posiciones/17 recibos; originales históricos intactos. El modo actual OFF no equivale a full_route permanente. |
| Confirmación de persistencia | No se usa Seguimiento activo como prueba de guardado. API 3B valida recibo/identidad/estado; errores o recibos inválidos no se convierten en éxito. La prueba real contrasta HTTP, recibo y fila persistida. | Cubierto para el flujo certificado. Se distinguen claramente servicio activo, recepción HTTP, stored=true y persistencia consultada. No atribuir a clientes legacy el recibo ampliado ni afirmar una certificación nueva de su cola. |

## Evidencias reutilizadas, sin repetirlas
- [3A local](2026-12-29-evolution-phase3a-gps-local.md): 159/159 pruebas afectadas y build exit 0; captura original, geometrías históricas, orden temporal y aislamiento del lector.
- [3B local](2026-12-29-evolution-phase3b-local.md): 54/54 comprobaciones PostgreSQL/PostGIS aisladas; 194/194 pruebas del bloque, con ruido contextual, transiciones, concurrentes, revocación y parada preservadora.
- [Instalación y piloto conjunto](2026-12-29-evolution-phase3ab-preview-certification.md): migración única auditada; preflight/ACL/RLS; Android real HTTP 200; UUID 9355dd01-b2dc-42bb-86c6-31ab3d79c92b; posición 2480d8a6-b837-44b3-8114-6f02de236de8; recibo 99133a78-f901-4bfd-b48c-9b1af586bc8d. 17 posiciones/17 recibos, cero UUID duplicados; 32418 posiciones anteriores con huella inalterada. 35/35 pruebas focalizadas y build exit 0 previos al rollout.
- Publicación funcional 5a76025833f1a88d43016fd62f05a7a6c0a19224 y cierre 0aba16d73843d7b26a1730025fe0a8d45675fb2e, solo preview. El despliegue de cierre dpl_B3r2wPXkYTtiQP77WJhA8FWpCdFn fue observado Ready/SHA exacto; gate OFF y política deshabilitada. Se reutiliza esa evidencia, sin nueva consulta Vercel en esta revisión.

## Límites conservados, no bloqueos nuevos
1. El reintento real se realizó por la RPC instalada con el payload persistido exacto y la sesión Android vigente resuelta dentro de PostgreSQL. No se forzó un segundo POST desde el teléfono ni se afirma haber inspeccionado su cola o una nueva APK.
2. Las transiciones físicas repetidas de un trabajador, una máquina o una flota y el rendimiento masivo no se midieron en este piloto. La corrección de ruido/eventos tiene evidencia de software local; no se convierte esa limitación en una nueva ronda de pruebas obligatoria.
3. Legacy sin UUID o sin hora estable no permite demostrar identidad física universal. El contrato conserva sus rechazos/límites explícitos; no se intenta reparar historia ni adoptar registros sin recibo verificable.
4. Los archivos alternativos Edge/positions/tracker_logs y hardware no fueron reenrutados ni reactivados. Su mera presencia no demuestra un consumidor activo que eluda el contrato certificado. No se reconstruyen módulos ni se declara su certificación como parte de este cierre.
5. El contexto de evaluación corresponde a geometría/asignaciones al procesar; no reconstruye retrospectivamente todas las condiciones al capturar. No hay reprocesamiento ni eventos históricos fabricados.

No se identifica un bloque material de resolución pendiente para esta fase. Una regresión real de pérdida de datos, confirmación falsa, aislamiento o eventos incorrectos sí reabriría el bloque afectado; no se abre ahora por escenarios teóricos o funcionalidades ajenas.

## Continuación
[Fase 4 — preparación inicial del ciclo de vida de datos](2026-12-29-evolution-phase4-initial-scope.md). Preparación documental, no permiso para SQL, archivo, extracción, retención, purga o activación permanente. Producción/main/DEMO intactos.
