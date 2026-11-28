# Registro de avances de GeoField Operations

| Etapa | Entregado y comprobado | Pendiente |
|---|---|---|
| 1A | Fundación aplicada en Supabase Preview; cuatro tablas cerradas | Sin pendientes de su alcance |
| 1B | Órdenes/unidades/participantes; PT409 aplicado; 17 pruebas HTTP Preview; fixtures retirados | UI y captura de campo fuera del alcance |
| 1C | API y SQL aplicados; revisión separada; 34 pruebas HTTP Preview; limpieza íntegra | UI/offline/Android fuera de su alcance |
| 1D | Sin iniciar | UI ES/EN/FR, offline, fotos y Android Preview físico |

2026-11-27 — Solicitud del usuario: avanzar 1C y registro de avances. Se conserva la separación
Preview/Producción y el checkout original con cambios ajenos. Implementación en clon limpio
de rama preview. Se preparan dos tablas y dos RPC, sin ejecutar DDL remoto. Las lecturas de
metadatos confirman cero órdenes y organizaciones activadas al preparar la propuesta.

Decisiones 1C: cantidades declaradas no se sustituyen por aprobadas; revisión final por otra
persona administrativa; un ciclo de ejecución por participante; tiempos de servidor sin GPS;
idempotencia y auditoría comunes con 1B. Registro detallado y límites en GEOFIELD_OPERATIONS_STAGE1C.md.
No se declara 1C terminada hasta su instalación autorizada y verificación integrada en Preview.

SQL 1C entregado para autorización: SHA256 E23C752057457F987282D5C0C9E75CCF84E269398044B46828CC3774F1E3B1FE.

2026-11-27 — SQL 1C autorizado y aplicado exclusivamente en mujwsfhkocsuuahlrssn como
operations_execution_stage1c_preview, versión 20261128034255. Pasaron 34 comprobaciones
HTTP reales con tracker web/runtime y supervisor sintéticos. Conciliación: 14,25 declaradas,
10 aprobadas, 2 rechazadas; la diferencia parcial permanece conservada. Fixture retirado
con comprobación SQL de cero remanentes y cero organizaciones activadas. 1C completada
para su alcance API/persistencia. Próxima etapa: 1D, sin iniciar por este cierre.
