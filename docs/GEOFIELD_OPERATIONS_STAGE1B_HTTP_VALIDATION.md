# Operations 1B: validación HTTP y conflicto de negocio

Fecha: 2026-11-27. Proyecto exclusivo: mujwsfhkocsuuahlrssn. Rama preview.
Estado actual: correctivo autorizado y aplicado; 17 comprobaciones HTTP aprobadas y limpieza verificada.
Migración: operations_business_conflicts_pt409_preview, versión 20261127234748.
SHA256: 246B3C04121FBA98D20E28477D02710B0F01CC5D211610B0790F2A8BFB7E7FD5.
Las secciones del primer intento conservan el fallo y diagnóstico históricos.

## Prueba real y límites de autorización

El usuario pidió continuar la validación autenticada. Se crearon dos usuarios sintéticos
con correo example.invalid, contraseña aleatoria solo en memoria y email_confirm=true,
sin enviar correos. Se creó una organización CODEX OPERATIONS HTTP aislada por el RPC
existente. Su fila Free de org_billing se generó automáticamente y se retiró con la organización;
no se cambiaron planes, proveedores de cobro ni organizaciones anteriores.

Se añadieron solo una actividad y una persona de prueba. Se usó una membresía owner de
compatibilidad porque el adaptador existente verifica memberships además de org_members.
La activación Operations se limitó a la organización temporal. No se creó ningún tracker
runtime ni se probaron GPS o dispositivos físicos.

## Resultados HTTP observados

1. Lectura autenticada de módulo apagado: 200 y lista vacía.
2. Usuario externo sin membresía: 403.
3. Creación con módulo apagado: 403.
4. Activación de organización temporal: 200.
5. Creación de unidad: 200.
6. Creación de orden: 200.
7. Reintento con mismo UUID y mismo cuerpo: 200 y misma respuesta, una sola orden.
8. Mismo UUID con cuerpo distinto: timeout, reproducido en dos intentos con sesiones nuevas.

Se detuvo la prueba; publicación, detalle publicado y auditoría completa por HTTP NO se
consideran aprobados. No atribuir el timeout a conectividad ni afirmar éxito end-to-end.

## Diagnóstico

save_operations_core utiliza SQLSTATE 40001 para cuatro conflictos permanentes: hash
distinto de una operación, versión en creación/edición y participante con ID incompatible.
PostgREST interpreta 40001 como serialization_failure y puede reintentar transacciones
indefinidamente en su versión 14. Esto explica el timeout observado; no genera duplicados
en la prueba porque la mutación se rechaza antes de escribir.

La documentación oficial de Supabase confirma el problema y recomienda un código HTTP
específico como PT409 para conflictos de negocio:
https://supabase.com/kb/troubleshooting/high-cpu-and-infinite-transaction-retries-when-using-custom-error-codes-in-rpc-functions-77326b

Las pruebas anteriores en PostgreSQL directo y con mocks no cubrían este comportamiento
de transporte. El uso de 40001 fue una decisión incorrecta en esta implementación.
No se cambia el significado de conflictos de serialización reales de PostgreSQL.

## Corrección concreta preparada

supabase/preview-releases/operations-stage1b-conflicts/proposed.sql reemplaza solo la
definición de save_operations_core: cuatro ERRCODE='40001' pasan a ERRCODE='PT409'.
Conserva firma, lógica, grants, search_path vacío y tablas. No crea tablas ni activa módulos.
El SQL 1B aprobado originalmente permanece intacto como evidencia histórica.

La API reconoce PT409 y devuelve 409 con operation_conflict/version_conflict sanitizados.
No se modifican Incidencias, billing, GPS, políticas ni otros módulos que usen patrones similares.
La corrección SQL no se aplica sin autorización expresa del archivo concreto.

## Validación local de la corrección

- 49 pruebas específicas de Operations API/routing aprobadas, incluidos PT409 y compatibilidad.
- Propuesta compilada sobre 1A/1B en PostgreSQL 17 local, sin red ni puertos públicos.
- Batería SQL de regresión y permisos aprobada con conflictos PT409.
- Dos conexiones: replay genera una orden/un evento; dos ediciones producen un éxito y un PT409.
- PostgREST 14.1 real, imagen local public.ecr.aws/supabase/postgrest:v14.1, en el mismo
  namespace de red del PostgreSQL aislado: ambos conflictos devuelven HTTP 409 en 0,204 s
  y 0,203 s. Sin publicar puertos ni conectar ese entorno a Supabase.
- No se considera aprobada la repetición en Preview hasta aplicar el SQL autorizado y repetir HTTP.

## Limpieza remota comprobada

Run sintético: 046c8bc7-bfc9-4e54-b094-e0e4c5d18b9c.
Se verificó nombre/slug, propietario, correo example.invalid e IDs del manifiesto antes de
retirar registros, en orden de dependencias y dentro de una transacción. No se usó CASCADE
genérico ni se desactivaron triggers/RLS. Los usuarios Auth se eliminaron después por Admin API.

Resultado: cero usuarios y organización del fixture; cero unidades, órdenes, participantes,
ajustes, solicitudes y eventos Operations; cero organizaciones activadas; cero membresías y
billing de la organización temporal. Cero backends activos de esa prueba en la comprobación.
No hizo falta terminar sesiones de base ni reiniciar el proyecto.

Los registros operativos normales de Auth/proveedor pueden conservar el rastro de la prueba;
no se borraron logs del proveedor. No hay usuarios o datos operativos del fixture remanentes.

## Repetición posterior al correctivo autorizado

El usuario autorizó el archivo concreto únicamente en Supabase Preview. apply_migration
devolvió success; se verificaron cuatro PT409, cero 40001 y permisos de ejecución conservados.

Run de repetición: 8f267795-7e9c-4a5c-bcb7-fe96397b5727. Dos usuarios sintéticos nuevos
y una organización aislada. Pasaron las 17 comprobaciones:

- Lectura autenticada con módulo apagado, rechazo de usuario ajeno y creación bloqueada.
- Activación temporal, unidad y orden creadas mediante HTTP.
- Replay idéntico sin duplicados. Cuerpo cambiado: 409 operation_conflict.
- Participante asignado. Versión obsoleta al publicar: 409 version_conflict.
- Publicación válida: ready y versión 3; detalle con un participante.
- Auditoría de orden: tres eventos y sin página pendiente; lista con una orden.
- Detalle rechazado al usuario ajeno. Desactivación y lectura histórica conservada.

Reconciliación SQL antes de limpiar: una orden ready, un participante, seis solicitudes
y seis eventos globales del fixture; módulo desactivado. Después: cero filas Operations,
cero activaciones, organización, usuarios Auth, membresías y billing del fixture retirados.
Sin correos enviados. Security Advisor mantuvo los conteos anteriores, incluidos 39 INFO
de RLS sin políticas; no equivale a una auditoría global limpia.

La etapa 1B queda validada para su flujo administrativo mediante API. No acredita todavía
interfaz, captura de avances, transporte Android ni uso físico; corresponden a 1C/1D.

## Puerta siguiente

Correctivo e integración HTTP completados. La siguiente entrega es 1C, ejecución y avances,
con revisión de arquitectura, SQL concreto y autorización independiente antes de migrar.
