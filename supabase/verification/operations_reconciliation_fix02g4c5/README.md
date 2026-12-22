# FIX-02G.4C.5 — errores públicos y rollback conservador

Solo PostgreSQL 17 local aislado, imagen cacheada, network none, sin puertos ni montajes, recursos limitados y datos inventados. Cada contenedor se elimina en finally. No se aceptan conexiones remotas.

```text
python supabase/verification/operations_reconciliation_fix02g4a/run-local.py supabase/verification/operations_reconciliation_fix02g4c5/original-127-results.json
python supabase/verification/operations_reconciliation_fix02g4c5/run-regressions.py
python supabase/verification/operations_reconciliation_fix02g4c5/run-regressions.py --focused
python supabase/verification/operations_reconciliation_fix02g4c5/run-prepared.py
```

El adaptador ejecuta sin cambios las 537 aserciones previas: 127 originales separadamente, y 70+39+56+201+44 mediante los ejecutores anteriores. Los seis archivos originales se verifican mediante existing-test-checksums.json. No se alteran expectativas ni se sobreescriben evidencias históricas. Las repeticiones no se cuentan dos veces.

Nuevas: error-rollback-results.json (56 aserciones) y prepared-results.json (5). focused/ conserva la repetición focalizada. Dos aserciones nuevas son requisitos de confidencialidad del protocolo bruto y permanecen fallidas: no se convierten en éxitos ni se consideran una exención. El ejecutor retorna 1 por ellas. El informe global mantiene NO-GO aunque las pruebas históricas pasen.

## ADV-08: dentro y fuera de la función

Dentro del cuerpo del lector: clase SQLSTATE 22 se normaliza a 22023 / invalid_request. Autorización permanece 42501 con forbidden/self_review. Otros fallos conservan su SQLSTATE, incluidos 40001, XX001, 57014 y P0004, con reconciliation_unavailable. DETAIL/HINT/SCHEMA/TABLE/COLUMN/DATATYPE/CONSTRAINT se vacían. No se reenvía SQLERRM salvo los dos códigos de dominio autorizados; nunca se devuelve una ausencia ficticia de evidencia por un error.

Solo se comprueba sintaxis temporal en entradas nuevas o distintas. Un captured_at histórico vinculado por ambos hashes exactos no vuelve a interpretarse. Lo mismo ocurre con attached_at de una foto cuyo hash P coincide. Los hashes y payloads originales no se modifican.

**Límites reproducidos y bloqueantes:** PostgreSQL añade PG_DIAG_CONTEXT al error del protocolo. RAISE ... USING no permite vaciar ese campo. Además, la conversión a uuid de parámetros tipados ocurre antes de entrar en PL/pgSQL, y un error 22P02 allí puede incluir el dato inválido. Tampoco puede sanearse desde el cuerpo de esta firma SQL. Resolver ambos límites exige validar y redactar errores en la frontera de respuesta/entrada autorizada; no se implementó API ni se cambió la firma para aparentar cierre. Un cliente no debe publicar contexto, SQL, parámetros ni mensajes crudos del driver. No se declara satisfecha esa garantía extremo a extremo.

## ADV-09: reversión

rollback.sql sigue en la carpeta 4A y es un artefacto funcional modificado, no una prueba. Usa una transacción, timeouts, locks SHARE de pg_proc/pg_depend/pg_rewrite y catálogo calificado; verifica las cuatro firmas y su cuerpo reconocido, propietario, lenguaje, retorno, volatilidad, definer y search_path antes de eliminar nada.

La búsqueda combina pg_depend con aristas de reglas/vistas y análisis conservador de nombres en prosrc SQL/PLpgSQL, a través de todos los esquemas de usuario. Detecta llamadas directas/indirectas, aunque un cuerpo PLpgSQL string no tenga dependencia formal. Comentarios, literales y sobrecargas pueden causar falsos positivos: se aborta; no se elimina el consumidor ni se asume que es inocuo.

Rutinas dinámicas no demostradas seguras (EXECUTE, ciertos despachadores/formatos/casts), lenguajes opacos de usuario y extensiones no admitidas bloquean la reversión. Solo se excluye el proveedor pgcrypto conocido del laboratorio; no se ofrece un bypass. Sentencias preparadas de la sesión o cualquier otro cliente conectado también bloquean. Los DROP son cuatro firmas exactas con RESTRICT; no se usa eliminación en cascada.

**Límites:** no existe un análisis estático completo de SQL dinámico arbitrario, aplicaciones externas, código de extensiones o conexiones futuras. El guard no afirma disponer de esa prueba. Ante rutinas opacas/dinámicas presentes, aborta. La reversión real exige una ventana de mantenimiento con clientes y creación de nuevas conexiones detenidos por el operador. Los locks serializan DDL de los catálogos inspeccionados, pero no sustituyen ese control externo ni bloquean nuevas conexiones. El preflight de solo lectura es informativo: el guard atómico vuelve a comprobar todo.

La instalación permite reinstalación únicamente si las cuatro rutinas ya presentes coinciden con el cuerpo aprobado y las propiedades verificadas. Un estado parcial o diferente aborta. La huella del cuerpo canoniza CRLF a LF solo para comparar código transportado Windows/Linux; nunca para hashes de solicitudes, recibos o payloads. CREATE OR REPLACE conserva los OID necesarios para reinstalar después de un rollback bloqueado sin romper consumidores. No es una actualización automática de versiones antiguas; requiere revisión si no coincide.

Los tests inyectan corrupción y dependencias solo en el laboratorio: vistas, SQL/PLpgSQL, cadenas entre esquemas, SQL dinámico separado por concatenación, rutina opaca, definición alterada, otro cliente y sentencia preparada. Se verifica aborto atómico, conservación de negocio/Storage sintético/permisos, rollback limpio y reinstalación sin reenvío.
