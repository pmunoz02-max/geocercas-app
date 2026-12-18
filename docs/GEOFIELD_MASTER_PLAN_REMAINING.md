# Plan maestro: alcance restante

Estado documental después de publicar 898b59b en Preview. Este resumen concilia los cierres existentes; no equivale a una nueva auditoría completa ni a certificación de Producción. Las entradas antiguas del roadmap siguen siendo historia.

## Entregas funcionales disponibles

| Área | Alcance entregado y referencia |
|---|---|
| Operaciones | Órdenes, ejecución, aprobación, fotos, persistencia y cuadrillas; cierres 1D/1E del roadmap |
| Formularios | Versiones, respuestas, fotos, captura offline/Android y consulta/exportación multiversión; cierres 2C, 2D y 2E |
| Cobertura | Geometría, asignaciones y pertenencias históricas, consulta por persona/cuadrilla y CSV; cierres 3D–3K |
| Jornadas | Planes, fichajes declarados online/offline Android, consulta del supervisor y revisión auditada; cierres 4E–4G |
| Incidencias | Catálogos, prioridad/responsable, acciones, formularios, fotos privadas, offline, indicadores y consulta consolidada/CSV; cierres 5I–5K-D |
| Productividad | Cantidades aprobadas, comparaciones, CSV/Excel/impresión y plantillas compartidas; cierres 6D–6I-C |
| Automatización asistida | Solicitudes, reservas, trabajador, artefactos privados, recurrencias/materialización, coordinación supervisada, plantillas e inbox interno; cierres 7D–7N |
| Importaciones | Validación, importación idempotente como declaraciones externas, recibos, conciliación y consulta consolidada; cierres 7O y entrega 7P |
| Uso | Resumen de actividad y CSV; cierres 8A/8B. El consumo de desarrollo no representa costo por cliente |

7P: commit autorizado 898b59b publicado en preview, despliegue Vercel satisfactorio. Las pruebas dirigidas y compilación están registradas en GEOFIELD_INTEGRATIONS_STAGE7P_REVIEW.md. La consulta visual autenticada queda pendiente: Chrome se minimizó antes de poder observar el resultado. No se declara realizado ese piloto ni se repiten pruebas locales para sustituirlo.

## Trabajo restante, sin ampliar el alcance

| Bloque | Qué falta | Tratamiento |
|---|---|---|
| Automatización desatendida | Motor local implementado para unir despacho y trabajador, con autorización durable/cupos/recuperación; instalación SQL y publicación aún pendientes | GEOFIELD_AUTOMATION_UNATTENDED_REVIEW.md. El disparador existente solo materializa; el lanzador nuevo aún no está instalado periódicamente |
| Operación continua | Observador independiente persistente, recuperación del host, procedimiento de activación/apagado y conservación/archivo | Preparación para operación sostenida; no activar durante desarrollo por inferencia |
| Evidencia de campo | Muestra GPS posterior a activación del historial y contraste de clasificación con desplazamiento vehicular | Diferido por decisión del usuario; conservar soporte de flotas y no presentar movimiento como trabajo validado |
| Economía comercial | Atribución, conciliación de facturas y costos por cliente | Diferido hasta clientes reales y un período representativo |
| Revisión integral | Navegación, nombres, grupos, descripciones, Recursos y PDFs | Después del cierre funcional; no eliminar módulos ni cambiar planes ahora |
| Producción | Revisión de seguridad/permisos, respaldo/restauración y decisión de promoción | Puerta de salida separada. Ningún piloto Preview autoriza Producción |

No hay base para declarar terminado todo el proyecto: automatización asistida y desatendida son alcances diferentes. Tampoco convertir cada comprobación pendiente en una nueva fase funcional.

## Criterio de avance acordado

Una entrega agrupa API/interfaz/exportación cuando formen el mismo flujo. Pruebas dirigidas al cambio y una compilación; una comprobación remota representativa solo cuando aporte evidencia nueva. Repetir una prueba únicamente ante cambios, fallos o incertidumbre material. No crear nuevos datos para consultas que pueden usar registros existentes. Publicación de código, SQL remoto y activación se mantienen dentro de las autorizaciones concretas del usuario.

Referencias: GEOFIELD_OPERATIONS_ROADMAP.md; GEOFIELD_AUTOMATION_STAGE7LF_CLOSEOUT.md; GEOFIELD_AUTOMATION_STAGE7NC_APPLIED.md; GEOFIELD_AUTOMATION_STAGE7ND_PILOT_COMPLETED.md; GEOFIELD_INTEGRATIONS_STAGE7P_REVIEW.md.
