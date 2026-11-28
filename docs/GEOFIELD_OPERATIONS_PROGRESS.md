# Registro de avances de GeoField Operations

| Etapa | Entregado y comprobado | Pendiente |
|---|---|---|
| 1A | Fundación aplicada en Supabase Preview; cuatro tablas cerradas | Sin pendientes de su alcance |
| 1B | Órdenes/unidades/participantes; PT409 aplicado; 17 pruebas HTTP Preview; fixtures retirados | UI y captura de campo fuera del alcance |
| 1C | API de ejecución propia; avances incrementales; revisión separada; 52 SQL + 7 HTTP local + 9 adicionales; 367 pruebas Node y build aprobados | Autorizar SQL concreto; instalar y validar HTTP real en Preview |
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
