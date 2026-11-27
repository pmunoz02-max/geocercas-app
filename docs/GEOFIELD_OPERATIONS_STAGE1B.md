# Operations 1B: RPC y API de órdenes

Fecha: 2026-11-27. Rama: preview. Proyecto único permitido: mujwsfhkocsuuahlrssn.
Estado: RPC/API validadas mediante 17 comprobaciones HTTP autenticadas en Preview.
SQL base 20261127232645; correctivo PT409 20261127234748 aplicado con autorización.
La instalación no activa ninguna organización.
SHA256 aprobado: 07415BC6C1C63EE75B867529AE4CC815546D30DB619C875A51550B199C4CDB2C.

## Alcance

API /api/operations, delegada por api/auth sin añadir otra función Vercel.
Configuración de módulo/zona horaria, creación de unidades inmutables, guardado de órdenes
en borrador, alta/baja lógica de participantes, publicación, cancelación y archivo.
Lecturas paginadas de órdenes y unidades; detalle y auditoría por orden.
Inicio, pausa, reanudación, avances, aprobación y fotos corresponden a etapas posteriores.
No hay nueva interfaz ni cambios de i18n porque la API devuelve códigos de máquina.

## Reutilización y separación

Se reutilizan activities, personal, asignaciones, planning_items y geofences, y las cuatro
tablas de 1A. identifyVisitActor verifica identidad Auth/runtime; org_members activo decide
los permisos de Operations. memberships permanece como comprobación de compatibilidad del
verificador compartido, sin modificarlo ni cambiar Visitas/Incidencias.

operations_requests almacena hash/respuesta de cada operación; operations_events conserva
antes/después. Son persistencia propia del dominio, no duplicación de personas o catálogos.
No reutilizar incident_operations para órdenes: sus referencias y retención pertenecen a Incidencias.

## Contrato HTTP

- GET: org_id; mode=orders|order|units|events; id para order/events; cursor UUID para listas.
- POST JSON: solo org_id, operation_id UUID estable, action y data.
- Acciones: configure, create_unit, save_order, set_participant, publish, cancel, archive.
- Authorization Bearer: sesión web o runtime verificada. x-tracker-runtime:1 identifica
  transporte nativo; no transforma un token web en un runtime válido.
- x-operations-user opcional rechaza cambios de identidad detectados por el cliente.
- El actor nunca procede del cuerpo. Las claves de servidor no salen del backend.
- Máximo del cuerpo: 64 KiB; payload JSON del guardado limitado también en SQL.
- 401 sin sesión; 403 sin permisos; 404 registro no visible; 409 versión/operación en conflicto;
  422 validación; 503 operations_not_ready si falta el SQL; 503 retry_later en errores transitorios.
- Los conflictos de negocio SQL usan PT409, no 40001, para evitar reintentos internos de PostgREST.
- No devolver nombres de constraints, SQL, stacks ni mensajes arbitrarios del servidor.
- Reintentar siempre el mismo operation_id/cuerpo tras timeout o respuesta incierta.

La API exige VERCEL_ENV=preview y la URL exacta del proyecto Preview. En cualquier otro
entorno responde 404 antes de crear el cliente Supabase. No hay fallback a Producción.

## Permisos y SQL propuesto

Archivo: supabase/preview-releases/operations-stage1b/proposed.sql. No ejecutar db push.
Añade dos tablas con RLS y sin acceso directo para PUBLIC/anon/authenticated/service_role.
Añade cuatro funciones SECURITY DEFINER, todas con search_path vacío:

1. operations_actor_role: helper privado, organización activa/no suspendida y membresía activa.
2. operations_check_participant: helper privado, persona/asignación/actividad/geocerca/fechas.
3. save_operations_core: EXECUTE únicamente service_role; solo owner/admin canónicos.
4. read_operations_core: EXECUTE únicamente service_role; tracker limitado a sus órdenes publicadas.

Los helpers no son invocables por roles de aplicación. No hay nuevos permisos sobre tablas
existentes ni políticas amplias de escritura. Las funciones privilegiadas admiten actor explícito
porque solo las llama el backend verificado; nunca conceder EXECUTE a authenticated/anon.
Los dos avisos INFO RLS sin políticas en tablas nuevas son intencionales: acceso cerrado.
Después de aplicar, este tipo pasa de 37 a 39 hallazgos; los otros tipos mantienen conteos.
No se cambiaron avisos previos ajenos.

## Reglas transaccionales

- Serialización de mutaciones por organización mediante advisory lock; límite de escalabilidad
  del piloto, no promesa de throughput para miles de escritores.
- Actor/membresía se revisan antes del replay. Revocación invalida nuevos reintentos autorizados.
- Hash SHA256 incluye acción y datos; mismo UUID con otro cuerpo devuelve operation_conflict.
- Mutación, respuesta idempotente y evento se confirman en una transacción.
- Guardado inicial sin expected_version; edición exige la versión actual y estado draft.
- Un participante añadido/modificado incrementa la versión de la orden.
- Cantidades positivas, finitas y compatibles con precisión de unidad; no conversiones implícitas.
- Referencias activas de la misma organización; planificación coherente con actividad/geocerca.
- Para vincular asignación se comprueban persona, usuario enlazado, actividad, geocerca,
  estado y cobertura del horario/fechas de la orden, usando zona horaria de organización.
- Máximo 200 participantes históricos por orden. Baja lógica; no DELETE.
- Cambiar contexto de asignación/horario requiere desactivar participantes antes de editar.
- Publicar requiere participantes activos y revalida referencias/asignaciones/personas.
- Publicación draft -> ready; cancelación draft/ready -> cancelled; archivo draft/cancelled
  -> archived. No se edita ready ni se simula ejecución en esta etapa.
- Desactivar el módulo impide nuevas mutaciones salvo configuración; conserva lectura del
  historial y reconocimiento idempotente de operaciones ya confirmadas para actores autorizados.

## Lecturas

Páginas de 100, consultando un registro adicional para indicar next_cursor. Orden UUID
descendente estable, no orden cronológico. Lecturas entre páginas no constituyen snapshot.
Managers ven su organización; trackers solo órdenes no draft/archived con participación activa
y personal vigente enlazado a su usuario. Detalle tracker contiene su participación y la unidad,
sin abrir el catálogo completo o el historial de auditoría. El módulo apagado conserva historia.
El cliente deberá ordenar eventos por created_at si necesita cronología, conservando paginación
por ID y sin presentar la página como auditoría completa cuando haya next_cursor.

## Validación realizada

- 350 pruebas aprobadas en la suite completa (37 archivos), antes del ajuste final de errores transitorios.
- 47 pruebas finales específicas de API/routing aprobadas tras ese ajuste, incluidas tres nuevas.
- Build Vite con Node 24 correcto. Lockfile y dependencias declaradas sin cambios.
- Compilación SQL en PostgreSQL 17 local aislado, sin red ni puertos públicos.
- Batería SQL con ROLLBACK: permisos, aislamiento, módulo apagado, validación, replay/hash,
  versiones, publicación, asignaciones desactivadas, visibilidad tracker, auditoría y paginación.
- Dos conexiones simultáneas: replay idéntico crea una orden/un evento con respuesta igual;
  dos ediciones con versión igual producen un éxito y un conflicto 40001, versión final 2.
- Reversión local: rechaza historial existente; con tablas vacías retira 1B y conserva 1A.
- Antes de la aprobación no se hicieron escrituras nuevas en Supabase.
- Aplicación posterior autorizada: success; dos tablas con RLS, cuatro funciones con search_path
  vacío, helpers sin EXECUTE de aplicación y RPC solo para service_role.
- Cero privilegios directos en seis tablas para anon/authenticated/service_role.
- Lectura SQL de la RPC con manager existente: correcta y vacía; rechazo de actor inexistente
  y de intento de contexto runtime con identidad administrativa. Comprobación con ROLLBACK.
- Cero filas en las seis tablas; cero organizaciones configuradas/activadas tras instalación.
- Sin fixtures persistentes, Android ni prueba física.

El bootstrap local reproduce dependencias mínimas. No acredita todos los triggers o ACL de
Preview ni ejecución real mediante PostgREST. La prueba HTTP posterior sí validó el flujo
administrativo: 17 comprobaciones aprobadas tras corregir conflictos a PT409. Ver
GEOFIELD_OPERATIONS_STAGE1B_HTTP_VALIDATION.md. No acredita interfaz ni Android físico.

## Reversión y entrega

Antes del SQL, revertir el commit web elimina solo la ruta/API nueva. Tras SQL y sin historial,
usar rollback.sql revisado. Con historial, conservar las tablas y revisar revocación de EXECUTE;
no borrar operaciones ni eventos. No se activa ningún org al instalar.
SQL concreto aprobado por el usuario y aplicado únicamente en Preview; no iniciar 1C automáticamente.
Producción, main, facturación y tracking permanecen fuera de esta etapa.

## Registro de aplicación

2026-11-27: autorización expresa para GEOFIELD_OPERATIONS_STAGE1B_REVIEW.sql en
mujwsfhkocsuuahlrssn. Huella verificada, proyecto ACTIVE_HEALTHY y preflight sin objetos
1B existentes. Instalación atómica registrada como 20261127232645; sin reescribir el SQL aprobado.
El archivo proposed.sql se conserva íntegro como evidencia, incluida su cabecera histórica.
No reejecutar ni usar db push global para reconciliar versiones. No se modificó Producción.

2026-11-27: correctivo PT409 autorizado y aplicado como 20261127234748. Prueba HTTP
administrativa completa aprobada, sin duplicados; fixtures retirados y limpieza verificada.
El SQL original conserva 40001 como evidencia histórica; el correctivo es la definición vigente.
