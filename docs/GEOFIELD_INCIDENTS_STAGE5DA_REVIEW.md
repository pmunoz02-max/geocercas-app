# Incidencias 5D-A — base de selección e historial de catálogo

2026-11-30. Propuesta para Supabase Preview `mujwsfhkocsuuahlrssn`, NO aplicada. El usuario solicita continuar después del editor/piloto 5C. La siguiente integración requiere persistencia nueva antes de habilitar selección en captura. Esta entrega prepara esa base, no ofrece todavía el selector ni certifica captura web/offline/Android.

## Cambio concreto

Una tabla adicional `incident_catalog_selections`, cerrada con RLS y cero políticas/grants para PUBLIC/anon/authenticated/service_role. Una selección por incidencia; referencias compuestas a incidencia, categoría y subcategoría de la misma organización. Subcategoría opcional, con versión/snapshot presentes conjuntamente. Índices de FK por organización/entidad. No se altera ninguna columna, constraint, RPC o registro de `incidents`, ni se reclasifica el historial antiguo.

El trigger invoker privado valida categoría activa y versión explícita; para una subcategoría valida además padre, estado y versión. Usa el mismo advisory lock por organización del editor 5B y bloqueos de fila SHARE. Los snapshots de código/nombres ES/EN/FR/versión y la recepción del servidor se derivan en la base, nunca se aceptan etiquetas como autoridad del cliente. UPDATE/DELETE de la selección se rechazan. Esto protege el contrato de aplicación, no impide que un administrador de base deshabilite un trigger o use TRUNCATE.

Los nombres/estados actuales pueden cambiar sin modificar snapshots ya guardados. Una captura pendiente con versión antigua se rechazará como conflicto explícito; no se sustituirá su categoría silenciosamente. PT409 evita confundir ese conflicto con una serialización que PostgREST puede reintentar.

## Seguridad y límites

No hay escritor público, RPC nueva, seed, backfill, cambio de módulos, usuarios/sesiones Auth ni ampliación de permisos. La función no es frontera de autorización: la futura RPC debe comprobar cuenta, ambas membresías, organización, módulo, geocerca/asignación, crear incidencia y selección atómicamente y resolver el journal/idempotencia ANTES de validar el catálogo vigente. No habilitar acceso directo a esta tabla. El actor/autor seguirá proviniendo de la sesión verificada del backend. La tabla cerrada no verifica por sí sola quién puede crear una incidencia ni limita un escritor privilegiado futuro a incidencias nuevas: corresponde al contrato siguiente.

Compatibilidad prevista: clientes antiguos y colas existentes conservan las cuatro categorías y sus UUID. La API nueva mantendrá ese camino; la selección universal será adicional, sin inferir equivalencias agrícolas para flotas. La lectura futura deberá incluir snapshots para lista/detalle/reporte y mantener fallback legacy. La captura offline conservará IDs y versiones originales, mostrando conflicto si el catálogo cambió. Todo ello queda para 5D-B/API y 5D-C/interfaz/piloto después de aplicar esta base; no se publica un selector que el servidor actual rechaza.

## Evidencia

Metadatos vivos verifican las FK disponibles y el esquema privado 5B; tabla propuesta ausente. Baseline remoto: una incidencia, un evento antiguo, una categoría y una subcategoría del piloto 5C; hashes incidents `ba2b5930c475fb16d17c9a630872a47f`, settings `4414ebbf42467ec9e970265d52e75261`. Solo consultas de lectura remotas durante esta preparación, sin exportar posiciones ni contenido personal.

36 controles PostgreSQL17 locales aprobados con datos sintéticos, Docker sin red/puertos: DDL con defaults de permisos amplios, snapshots de servidor, traducciones nulas, hijo opcional, duplicado, versiones antiguas, padre incorrecto/organización ajena, coherencia de hijo, inactivos, conservación tras renombrado, inmutabilidad, RLS, doce denegaciones directas de tabla, invoker/search_path, conservación legacy, carrera real de actualización/selección, reversión no vacía rechazada y reversión vacía/reaplicación. 54 pruebas Node/API/cola de regresión aprobadas. No se cambió código runtime; no se requiere build ni APK para esta propuesta de SQL. No son pruebas HTTP autenticadas de 5D.

SQL exacto SHA256 **17C1A22A92B8DF70B7C097B8AF27444717D2FB26C088727DD60D50B2AB458939**. Archivo generado con `supabase migration new` y trasladado a `supabase/preview-releases/incidents-stage5da`, fuera de migraciones automáticas. Se utilizó el ejecutable Go instalado de CLI tras fallo de permisos de telemetría del wrapper; no se actualizaron dependencias ni se conectó la CLI al remoto. No usar db push.

SQL y rollback de revisión en outputs del espacio de trabajo. Rollback separado solo sobre tabla vacía, bloqueada en exclusivo, sin CASCADE; una tabla utilizada exige conservar historia y otra propuesta. La autorización de aplicación no autoriza rollback remoto. Antes de aplicar: comprobar hash/entorno y baseline; después: confirmar tabla vacía/RLS/ACL/trigger/FK, denegaciones, asesores y ausencia de cambios legacy. Producción no se inspeccionó ni modificó.

Referencias: [funciones de base de datos Supabase](https://supabase.com/docs/guides/database/functions), [changelog](https://supabase.com/changelog.md). No se requieren cambios de CLI, SDK o Auth para este DDL PostgreSQL.
