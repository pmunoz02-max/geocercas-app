# 7M-A: vínculo de plantillas compartidas con solicitudes de informes

Fecha: 2026-12-13. Preparado localmente; pendiente autorización de SQL exacto exclusivamente en Preview mujwsfhkocsuuahlrssn.

## Resultado

Base cerrada de procedencia inmutable: vincula organización, actor, operación, solicitud, versión de plantilla y huellas SHA256. El servidor deriva los campos y exige versión vigente activa, permisos administrativos y las mismas órdenes/versiones y parámetros del informe. No cambia tablas ni funciones existentes. RLS sin políticas y privilegios revocados también a service_role; no incorpora RPC pública, HTTP ni interfaz.

Contrato puro para revisar una solicitud de resumen CSV/XLSX a partir de una plantilla. Conserva versiones enteras como texto y microsegundos; rechaza comparación y PDF explícitamente porque el trabajador actual no los genera. No ejecuta informes.

## Límites y siguiente paso

Esta base no ofrece todavía escritor atómico ni recuperación idempotente. Un administrador SQL privilegiado puede vincular una solicitud compatible existente; por sí sola no demuestra que la solicitud se originó en la interfaz de plantillas. No rellenar solicitudes históricas. En 7M-B la nueva API deberá bloquear primero la organización y crear solicitud y vínculo en la misma transacción, revalidando permisos, revisión y fuentes; deberá recuperar por operación y distinguir conflictos. Probar concurrencia PostgreSQL nativa antes de habilitar esa API. Después, 7M-C HTTP/interfaz y piloto manual autenticado.

Sin programador, cron, despacho, generación, entrega automática, ubicación, Android ni cambios en Producción. La reversión solo permite retirar esta base si continúa vacía; nunca elimina historia.

## Validación

54 controles SQL aprobados usando PostgreSQL WASM/PGlite y migraciones reales 6I-A/B y 7A/B sobre datos sintéticos: permisos, aislamiento, campos derivados, versiones, incompatibilidades, inmutabilidad, reversión vacía y rechazo con historia, preservación de fuentes y funciones. Motor de una conexión: no demuestra concurrencia nativa. Evidencia privada local en outputs/GEOFIELD_AUTOMATION_STAGE7MA_SQL_TESTS.json.

101 pruebas JavaScript aprobadas y build Preview aprobado; resultados registrados en outputs/GEOFIELD_AUTOMATION_STAGE7MA_JS_TESTS.json y GEOFIELD_AUTOMATION_STAGE7MA_BUILD.log. No se aplicó SQL remoto ni se publicó código.
