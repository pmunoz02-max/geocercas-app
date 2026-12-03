# 7L-D-B — RPC idempotentes y control atómico delegado

2026-12-02, America/Guayaquil. SQL exacto autorizado y aplicado exclusivamente en Preview mujwsfhkocsuuahlrssn. HTTP, interfaz y piloto con sesión real corresponden a7L-D-C. No se instala trabajador ni disparador periódico.

SQL exacto: outputs/GEOFIELD_AUTOMATION_STAGE7LDB_REVIEW.sql. SHA256 `330d6e2f9a93aa7152839622e3ed67de5132a491afc34b5a34bbad21305fface`. Archivo generado por CLI a las024433 UTC y alineado con la versión aplicada: `20261203030152_automation_stage7ldb_preview.sql`, contenido idéntico a proposed.sql y al archivo de revisión. La fecha UTC3 de diciembre del nombre corresponde aún al2 de diciembre local.

## API SQL

Cuatro RPC nuevas, ejecutables solo por service_role; las identidades p_actor/p_org deben derivarse y verificarse en el servidor HTTP futuro. Las RPC vuelven a comprobar organización activa, no suspendida y ambas membresías vigentes antes de lectura, escritura o recuperación. No aceptan metadatos JWT de usuario como autorización.

| RPC | Contrato |
|---|---|
| write_operation_automation_settings(org,actor,operation,command) | initialize/configure/enable/disable/emergency_stop/clear_emergency; UUID estable y comando canónico |
| read_operation_automation_settings(org,actor,operation opcional) | Estado actual sin crear filas, o recibo histórico propio con permisos actuales |
| write_operation_automation_delegated_cycle(org,actor,operation,settings_version,command) | acquire/reclaim/materialize/complete/stop; misma reserva y journal7L-B |
| read_operation_automation_delegated_cycle(org,actor,cycle u operation) | Detalle actual o recibo propio, ligado a generación inmutable |

initialize acepta únicamente action/reason y crea la configuración desactivada. configure exige expected_version textual, razón, delegated_actor_id/delegation_expires_at (ambos null o ambos presentes) y los cuatro límites completos. Los demás comandos de configuración aceptan solo action/expected_version/reason. UUID/tipos/campos cerrados; razón1–240 caracteres sin espacios exteriores, vencimiento UTC canónico con hasta seis decimales. Los bigint se devuelven como texto. El servidor HTTP futuro no debe convertir versiones a Number.

El propietario vigente configura, habilita, deshabilita y limpia emergencia; administrador vigente únicamente activa el corte. Cambios de delegado/límites requieren configuración ya desactivada; limpiar el corte no habilita y reactivar es otra operación. El journal verifica comando, actor, hash y snapshot exacto por versión. Repetir mismo UUID/comando devuelve exactamente el recibo anterior; otro comando/actor produce conflicto. Recuperar un recibo de propietario exige seguir siendo propietario, además de pertenecer actualmente a la organización. Un recibo histórico no acredita vigencia actual.

Detalle de configuración: configured=false/settings=null si no existe fila; effective_periodic_enabled deriva de bandera, corte, vencimiento y membresías actuales del delegado. trigger_installed=false y dispatch_enabled=false explícitos. Recibos de configuración incluyen comando y settings; los delegados envuelven el recibo7L-B y settings_version textual. El detalle delegado envuelve el detalle7L-B sin cambiar el formato manual existente.

## Transacción, límites y corte

Dos tablas cerradas nuevas: journal de configuración y vínculo ciclo/generación/delegado/hora de admisión. RLS sin políticas y sin grants directos, historial inmutable y FK compuestas. Índice del journal de efectos por organización/hora/ciclo para presupuestos. Ocho helpers nuevos privados SECURITY INVOKER; cuatro RPC de servicio con search_path vacío y límites de espera/ejecución.

Orden de bloqueo: permisos actuales del actor y organización, advisory por política, fila de configuración, operación, ciclo y efecto. Configuración y efectos delegados comparten el bloqueo de política hasta commit. Un corte que confirma primero impide el siguiente efecto; uno que llega durante un efecto espera su transacción. No se promete cancelar un efecto ya confirmado. El corte no cancela programaciones existentes ni activa despacho.

Adquisición exige versión exacta, bandera activa, corte apagado, actor delegado y vencimiento futuro. La configuración se comprueba otra vez al terminar acquire/reclaim/materialize: caducar durante la escritura revierte ciclo/efecto/journal. Cambiar versión invalida nuevas escrituras y recuperaciones de reserva de ciclos antiguos, incluso tras reactivar; complete/stop siguen disponibles con la versión original del vínculo y las reglas de reserva/actor7L-B. Un gestor vigente puede detener el ciclo de un delegado revocado. GET/replay de recibos confirmados conserva permisos actuales y no consume de nuevo.

Presupuestos exclusivamente de coordinación delegada, por organización y entre generaciones: intervalo mínimo desde última admisión, adquisiciones aceptadas en hora móvil, máximo de candidatas por plan y efectos confirmados por día UTC. Ciclos vacíos o detenidos cuentan como admisión; reclaim/replay no vuelven a contar. Los efectos se cuentan desde el journal confirmado unido al vínculo delegado. Cuota y efecto comparten transacción; rollback no consume. El día del efecto registrado se revalida después de escribir, incluido un posible cambio de fecha UTC. Configurar otra generación no borra consumo anterior. La selección conserva una página acotada; si excede las candidatas permitidas falla completa, sin descartar silenciosamente elementos.

## Compatibilidad manual y límites de la entrega

Se extraen los cuerpos revisados7J-F/7L-B a helpers privados sin grants. Las dos RPC manuales mantienen firma, permisos y formato y llaman al mismo núcleo cuando el ciclo es manual. Rechazan explícitamente ciclos/UUID de efectos delegados; el materializador independiente tampoco puede tomar un UUID reservado delegado para eludir la política. La coordinación delegada usa el núcleo privado dentro del bloqueo de política. Los gestores conservan sus operaciones manuales explícitas con identidades de operación distintas; no se presentan estas cuotas como límite global de toda operación manual.

No cambia el esquema ni el formato de los ciclos/recibos7L-B anteriores. La reversión restaura exactamente los dos cuerpos públicos originales y solo permite eliminar las tablas nuevas si no contienen historial. No borra configuración7L-D-A, ciclos manuales ni ocurrencias previas. proposed.sql y rollback-empty.sql son archivos estáticos; generate.py los reproduce a partir de las fuentes revisadas locales, sin leer código del servidor.

134 controles PostgreSQL17.12 locales sin red aprobados: comandos/actores/campos inválidos, replay/recuperación, revocación, cuotas entre generaciones, plan acotado, reclaim sin doble admisión, dos efectos concurrentes con una sola plaza, corte concurrente, caducidad durante efecto, rollback después de escrituras anidadas, journal de configuración atómico, cierre bajo corte y materialización manual positiva. Acceso positivo con rol SQL service_role real y recuperación histórica comprobados. Fixtures mínimos y envejecimiento/caducidad sintéticos claramente locales; la carrera de cuota y la serialización efecto/corte usan sesiones concurrentes reales. No equivalen a piloto HTTP/producción o disparador periódico.

Archivos revisables: outputs/GEOFIELD_AUTOMATION_STAGE7LDB_REVIEW.sql, GEOFIELD_AUTOMATION_STAGE7LDB_ROLLBACK_EMPTY.sql, GEOFIELD_AUTOMATION_STAGE7LDB_REMOTE_CHECKS.sql y GEOFIELD_AUTOMATION_STAGE7LDB_SQL_TESTS.json. El script remoto solo ejercita configuración/ciclo vacío temporal y revierte completo; cuota positiva y carreras se validan localmente antes de un piloto autenticado posterior.

Verificación remota histórica de solo lectura durante la preparación: tablas/RPC propuestas no instaladas; configuración/eventos0/0, ciclos2, ocurrencias4, programaciones11, solicitudes9 y ejecuciones4. Hashes de datos y funciones anteriores intactos. Evidencia outputs/GEOFIELD_AUTOMATION_STAGE7LDB_REVIEW.json.

## Aplicación autorizada y comprobación remota

Migration automation_stage7ldb_preview /20261203030152 aplicada con la autorización específica recibida. Prueba transaccional remota temporal: configuración y ciclo delegado vacío, replay/recuperación exactos, cuota de admisión, corte, rechazo por endpoint manual y cierre seguro bajo corte aprobados; todo revertido.30 denegaciones directas de tablas y8 de RPC para anon/authenticated, helpers privados y lectura real service_role en transacción READ ONLY comprobados.

Después: configuración/eventos/journal/vínculos0/0/0/0; ciclos2/operaciones6/ocurrencias4/programaciones11/solicitudes9/ejecuciones4. Hashes de datos y de todas las funciones anteriores salvo los dos wrappers modificados coinciden con el inicio. Dos INFO intencionales de [RLS sin políticas](https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy) en las nuevas tablas cerradas, sin hallazgos asociados a los nuevos helpers/RPC. No se afirma limpieza de hallazgos ajenos del proyecto. Evidencia outputs/GEOFIELD_AUTOMATION_STAGE7LDB_APPLIED.json.

Cuotas positivas, caducidad durante efecto y carreras conservan cobertura local de134 controles; el ensayo remoto fue vacío y revertido. Piloto HTTP/efectos positivos delegados sigue en7L-D-C. No hay efectos persistentes, trabajador, cron, despacho o informes nuevos ni cambios en Producción.

## Puerta de aplicación

La autorización específica7L-D-B se recibió y ejecutó; cubre esta migración y los dos wrappers manuales. Siguiente7L-D-C HTTP/interfaz/piloto. La equidad entre páginas sigue siendo requisito antes de habilitar un disparador periódico. Sin cron, despacho, generación de informes, distribución, Android/GPS, facturación o Producción.
