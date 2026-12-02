# 7K-A — Selección supervisada de próximas ocurrencias

Fecha: 2026-12-01. Diseño preparado; implementación y pruebas pendientes. Ámbito propuesto: exclusivamente Preview mujwsfhkocsuuahlrssn.

## Resultado esperado

Consultar varias reglas para revisar las próximas fechas que todavía no se materializaron. El producto ya permite proyectar una regla, materializar una fecha e inspeccionar el historial; falta preparar una revisión acotada entre reglas. Esta entrega no debe activar un proceso periódico por el mero hecho de consultar.

## Contrato propuesto

Una nueva RPC de lectura, sin tablas nuevas, reutilizará el resolutor 7J-B y el ledger 7J-F. Actor derivado de la sesión en la futura API; validación actual de gestor y organización en cada petición. No se ampliarán los permisos directos de tablas.

La consulta recorrerá una página explícita de reglas activas: UUID ascendente, máximo cinco reglas por petición, cursor exclusivo de regla. Para cada regla se resolverá un horizonte de 24 horas desde statement_timestamp()+2 minutos. Se conservará ese origen UTC en las páginas siguientes. Se excluirán fechas ya presentes en el ledger por organización/regla/fecha local, independientemente de la versión o del estado actual de su programación. Cancelar no autoriza recrear una fecha.

La respuesta informará rango, hora de consulta, reglas examinadas, candidatos, reglas bloqueadas por creador/fuentes y next_after. Una regla sin candidato seguirá contándose como examinada. Una página puede estar vacía y tener una página siguiente. El orden de candidatos será due_at/regla/fecha local dentro de cada página; NO se presentará como orden global entre todas las páginas. La interfaz conservará esta distinción y no despachará automáticamente páginas sucesivas.

Cada candidato conservará org, UUID y versión textual de regla, fecha/hora local, zona, due_at/expires_at UTC, plantilla/hash y banderas vigentes de creador/fuentes. La consulta devuelve selection_only=true, execution_enabled=false y requires_revalidation=true. No emite recibos de escritura ni reserva fechas. El cursor no concede permisos ni certifica una instantánea de estados actuales. La coherencia histórica de cada fecha materializada sigue en el ledger.

## Reutilización y límites

Usar exactamente la política DST del resolutor instalado: salto omitido y primera ocurrencia UTC de una hora repetida. No crear un segundo algoritmo horario en JavaScript. La versión del servidor tzdata rige la proyección; cada escritura vuelve a resolver.

El horizonte máximo diario limita la salida habitual a una fecha por regla diaria/semanal; aun así, el contrato no asumirá esa cardinalidad sin comprobar las zonas y transiciones. El límite de tiempo debe ensayarse con cinco reglas y zonas difíciles antes de publicar. No aumentar el timeout para ocultar un recorrido costoso. Si el presupuesto falla, reducir la página o revisar el resolutor en una entrega separada.

La materialización posterior reutilizará el escritor 7J-F con operation_id estable por candidato, revisión expresa, versión esperada y recuperación del resultado incierto. Una selección antigua puede fallar por tiempo transcurrido, pausa, cambio de versión, permiso, fuente, cuota o carrera. No mover fechas, cambiar versiones ni generar otra operación silenciosamente. La selección no garantiza disponibilidad al escribir.

## Entregas y puertas

1. 7K-A: SQL de lectura y rollback de funciones solamente, pruebas PostgreSQL aisladas y medición acotada. Preparar archivo exacto para revisión; no aplicarlo sin autorización específica.
2. 7K-B: API GET autenticada, contrato cerrado, paginación explícita, abort/deadline y regresión de las APIs existentes.
3. 7K-C: interfaz ES/EN/FR de consulta y revisión; piloto autenticado de lectura antes de habilitar escritura por lotes.
4. Entrega posterior independiente: plan persistente y ejecución supervisada de materialización con resultados parciales. El despacho de programaciones continúa siendo otra operación.

## Aceptación obligatoria antes de aplicar SQL

- READ ONLY real, RPC exclusiva service_role, denegación de tracker/membresías revocadas/organización ajena.
- Ventanas semiabiertas, origen de servidor, cursor cerrado ligado al org/actor/rango y entradas inválidas rechazadas.
- Ledger excluye fechas de cualquier versión, incluso con programación cancelada.
- Reglas pausadas/retiradas excluidas; creador/fuentes bloqueados informados sin selección ejecutable.
- Cursor y página vacía con continuación, sin omitir reglas ni duplicarlas bajo datos estables; cambios concurrentes documentados, sin promesa de snapshot entre peticiones.
- DST Nueva York/Lord Howe, Chatham y Samoa, y equivalencia con el resolutor existente.
- Cinco reglas en el presupuesto de tiempo y salida acotada, sin bucles de red ni paginación automática.
- Repetir lecturas no cambia reglas, eventos, recibos, ocurrencias, programaciones, solicitudes o artefactos; comprobar hashes antes/después.
- Rollback conserva historia y elimina únicamente las funciones añadidas, sin CASCADE.

## Estado al cerrar esta preparación

Se revisaron los contratos y documentación de 7J-B, 7J-F-A, 7J-G-C y 7I-D-A. No se ejecutó SQL, no se modificó la aplicación ni se desplegó código. El diseño no equivale a una RPC implementada o validada. Cron, trabajador automático, entregas externas, retención, Android, GPS, facturación y Producción permanecen fuera de esta preparación.

Actualización2026-12-01: preparación SQL7K-A y reversión completadas con65 controles locales aprobados. Cursor limitado a30min desde la consulta inicial. Aplicación en Preview pendiente de autorización del archivo exacto. Ver GEOFIELD_AUTOMATION_STAGE7KA_REVIEW.md.

Cierre7K-A2026-12-01: SQL exacto autorizado aplicado exclusivamente Preview, migración20261201191409.18 controles remotos READ ONLY aprobados y hashes conservados. Siguiente7K-B API autenticada;7K-C interfaz/piloto continúa pendiente.

Continuación7K-D-A2026-12-01: base de lote persistente y coordinador secuencial implementados,296 pruebas locales aprobadas. Selección máxima de cinco candidatas de una página; preservación de operaciones inciertas, GET de recuperación y retry explícito. Sin UI o escrituras remotas en esta entrega. Siguiente7K-D-B integra revisión/confirmación, recuperación tras cierre y piloto real.

Cierre2026-12-02: 7K-D-B completada con sesión owner real, lote de dos candidatas, cierre/reapertura sin envío automático, confirmación única, recuperación GET y archivo local. Ambas reglas de prueba pausadas y programaciones canceladas; sin despacho. Continuación7L: base persistente para ciclos, antes de conectar ejecución periódica. Ver GEOFIELD_AUTOMATION_STAGE7L_PLAN.md.
