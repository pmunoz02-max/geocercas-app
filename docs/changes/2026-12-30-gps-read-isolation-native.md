# P5-TRACKER-01 - validacion nativa pendiente resuelta

2026-12-30. Solo trabajo local, rama preview. GO de validacion nativa del paquete. La exposicion de Preview no se declara corregida: no se ejecuta SQL remoto, commit, push ni deploy. Las 52 pruebas embebidas y 28 de lector/API previamente aprobadas NO se repiten.

## Diagnostico Docker y alternativa

Docker desktop-linux responde version cliente/servidor (Engine 29.10.2), pero el listado de contenedores agota el tiempo. No fue posible confirmar ni reutilizar un contenedor compatible mediante ese motor; no se afirma que Docker haya quedado reparado. No se hicieron reinicios destructivos, prune, eliminaciones de volumen, ni modificacion de bases existentes.

Ubuntu 24.04.3 en WSL arranca correctamente. No tenia binarios PostgreSQL/PostGIS. Se descargaron paquetes del repositorio PGDG y Ubuntu, verificados mediante firmas APT; clave PGDG contrastada con el fingerprint oficial B97B0AFCAA1A47F044F244A07FCC7D46ACCC4CF8. Se extrajeron en una nueva carpeta del usuario, sin dpkg-install ni registro de servicios. No se modificaron sources globales. Referencia: [repositorio oficial PostgreSQL para Ubuntu](https://www.postgresql.org/download/linux/ubuntu/).

La primera extraccion en /tmp no persistio entre invocaciones WSL; el arnes se ajusto para usar una carpeta nueva bajo ~/.cache/geofield-gps-native.*, con datos sinteticos separados. No es una modificacion funcional de la solucion SQL. La configuracion APT, listas, archivo de clave y paquetes se mantienen en el directorio aislado. No se borraron datos existentes.

## Entorno real ejecutado

PostgreSQL 17.12 (Ubuntu 17.12-1.pgdg24.04+1), compilacion nativa Linux x86_64 en WSL; extension PostGIS real cargada y operaciones ST_GeomFromText/ST_SRID/ST_IsValid/ST_Area ejecutadas. La version exacta de PostGIS y bibliotecas queda en GPS_READ_ISOLATION_NATIVE_RESULTS.json. No es PGlite, emulacion SQL ni una validacion contra Supabase remoto.

Cluster nuevo, initdb propio, puerto de socket 55439 y listen_addresses vacio (sin TCP). Socket/directorio privados, sin credenciales reales ni coordenadas ajenas. Se reutiliza solamente la preparacion de fixtures sinteticos; no se invocan las 80 aserciones aprobadas.

## Pruebas nativas ejecutadas - 9/9, exit 0

1. PostgreSQL major 17 y PostGIS disponibles realmente.
2. Instalacion atomica del SQL definitivo con ocho barreras RLS restrictivas compiladas.
3. Alcance tracker propio y administrativo por organizacion aplicado por el motor, con filas de otro actor/otra organizacion excluidas.
4. Vista anidada invoker y cuerpo original del lector administrativo 4B conservan las lecturas autorizadas.
5. La RPC administrativa rechaza al actor tracker sin devolver una pagina.
6. Revocacion observada desde una conexion nativa distinta.
7. Geometria PostGIS, acceso legacy y huellas de filas originales sinteticas conservadas.
8. Rollback operativo bloquea lectura directa y grants de columna, conserva tablas/filas y las ocho barreras.
9. SHA256 de la migracion funcional sin cambios.

El pg_ctl de ese cluster devolvio parada correcta (NEW_CLUSTER_STOPPED=True). Los archivos de ese laboratorio se conservan; no se elimina ningun volumen ni base previa. El siguiente uso del arnes crea otro directorio de cluster para no sobrescribir el que ya existe.

## Archivos reproducibles

- supabase/verification/gps_read_native_prepare.sh: preparacion aislada desde paquetes firmados, sin instalacion global.
- supabase/verification/gps_read_isolation_native.py: solo integracion nativa pendiente.
- docs/verification/GPS_READ_ISOLATION_NATIVE_RESULTS.json: versiones, resultados y SHA256.

Preparacion: wsl -d Ubuntu --exec bash /mnt/c/dev/geofield-evolution-preview/supabase/verification/gps_read_native_prepare.sh

Ejecucion: python supabase/verification/gps_read_isolation_native.py

No se ha cambiado supabase/migrations/20261230131000_gps_read_isolation_preview.sql. Su SHA coincide con el de las 52 pruebas embebidas ya acreditadas. No se ejecuta npm test/build otra vez, pues no hay cambios de producto y el alcance prohibe repetir las 80 pruebas.

## Decision y siguiente paso

GO: bloqueo de validacion nativa resuelto por alternativa local equivalente PostgreSQL 17/PostGIS. Prueba Docker queda como limitacion del entorno, no bloqueo del SQL.

La instalacion en Preview sigue requiriendo autorizacion y contraste de metadatos actuales mediante el preflight ya preparado; el inventario de estructura anterior no se convierte por esta prueba en evidencia remota actual. No hace falta otra ronda de auditoria general. Se conserva la secuencia prevista de instalacion, comprobacion tracker propia/ajena y administrativa y cierre de P5-TRACKER-01. Nada se instala ni publica en este paso; 3B, retencion y archivo permanecen sin cambios/apagados.
