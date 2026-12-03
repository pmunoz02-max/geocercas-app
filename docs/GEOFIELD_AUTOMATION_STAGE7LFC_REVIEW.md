# 7L-F-C — Lectura, operación y recuperación

2026-12-03, America/Guayaquil. SQL autorizado aplicado y API/interfaz publicadas exclusivamente en Preview mujwsfhkocsuuahlrssn. Verificación remota y piloto web autenticado de lectura aprobados. Sin instalación/activación de cron, nueva delegación ni ejecución remota.

## Comportamiento preparado

Nuevo panel ES/EN/FR en Productividad, junto a la configuración supervisada:
- Consulta explícita del estado: ejecutor instalado, programador instalado/activo y configuración válida; permiso global, admisión de la organización, bloqueo, delegación, presupuesto y corte.
- Historial de ejecuciones de la organización, más recientes primero, con paginación estable y máximo200 filas en pantalla.
- Recuperación por identificador mediante GET. Reabrir o reconectar no consulta ni reenvía automáticamente.
- Hora local con zona explícita; estados, cantidades y ciclo asociado. Completado no se presenta como informe generado o entregado.
- Errores rojos, limpieza de resultados privados al perder acceso/conexión y cancelación al cambiar de organización o cerrar el panel.

Este panel solo consulta. La operación consiste en observar y recuperar resultados; no añade botones para ejecutar, admitir organizaciones, retirar bloqueos o habilitar cron. La resolución de ciclos pendientes conserva las herramientas supervisadas existentes y sus verificaciones. Controles de entrada vigentes son una lectura preliminar: las fuentes, la generación, la reserva y los límites se vuelven a comprobar al ejecutar.

## SQL y aislamiento

Una RPC nueva read_operation_automation_trigger, SECURITY DEFINER con search_path vacío, EXECUTE solo service_role. Deriva permisos de require_recurrence_reader, con organización activa y owner/admin vigente en ambos catálogos. API verifica primero el token real y deriva p_actor del servidor; nunca del cuerpo o query. Tracker/runtime rechazados. Sin grants directos nuevos a tablas o esquema privado.

Tres modos cerrados: status, history y detail. Detail busca id Y org_id; una ejecución ajena produce not_found, igual que una inexistente. Historial limitado1–50, orden por slot único descendente, cutoff fijo de finished_at y cursor before_slot. Ninguna consulta enumera ejecuciones o actores de otra organización.

Dos helpers privados invoker: scheduler_state y tick_document; sin acceso de API. El estado del programador consulta solo el nombre reservado geofield-preview-materialize-v1 y devuelve booleanos, no comandos ni secretos. Configuración válida exige un único job con usuario postgres, base actual, frecuencia de un minuto y comando exacto documentado en read.sql. Esa validez es de metadatos; no certifica que el cron se haya ejecutado realmente. La instalación y su piloto siguen en7L-F-D.

El estado presupuestario usa los contadores existentes. No expone identidades ni resultados de otras organizaciones. La hora mínima de próximo ciclo es una cota por intervalo, no una promesa de ejecución cuando falten permisos, presupuesto o fuentes válidas.

## Compatibilidad de la política existente

settings_receipt y read_operation_automation_settings pasan a declarar la instalación real del programador, en lugar de fijar false. El SQL exige sus huellas previas normalizadas CRLF→LF; rechaza una definición distinta.

Los recibos históricos guardados se devuelven exactamente como estaban, incluido trigger_installed=false cuando se emitieron sin cron. Solo los recibos nuevos capturan el estado real del momento. Los validadores actuales aceptan un booleano verdadero/falso; siguen rechazando strings y demás alteraciones. La introducción del panel de configuración ya no afirma estáticamente que no hay cron.

La publicación web debe coordinarse con este SQL. Como aún no hay cron, aplicar primero la lectura mantiene false para los clientes anteriores. Antes de instalar cron se debe publicar el cliente compatible. Un cliente antiguo rechaza true de forma cerrada, no obtiene una lectura falsa. Las operaciones inciertas anteriores conservan sus UUID y recibos para recuperarlas después de actualizar.

## HTTP y cliente

GET /api/automation-trigger bajo el endpoint consolidado api/auth. Preview exclusivo; métodos mutantes405, falta de token401, runtime/no gestor403, queries o cuerpos inesperados400. Cache-Control no-store/private, límites de respuesta y plazo/abort sin reintentos automáticos. Falta de la RPC se presenta como lectura aún no disponible. Los errores no filtran mensajes de base de datos.

Contrato compartido estricto con identidad/organización, fechas UTC finitas, versiones bigint como texto, coherencia de estado, orden de páginas, cutoff, unicidad y límites. Recuperación nunca llama run_tick ni ninguna RPC de escritura. La interfaz evita interpretar un recibo histórico como autorización actual.

## Verificación local

- **40 controles SQL aprobados**, incluida la ejecución local del script final de verificación remota. Evidencia: outputs/GEOFIELD_AUTOMATION_STAGE7LFC_SQL_TESTS.json.
- **249 pruebas JavaScript/React en8 suites aprobadas**, con Node24.12.0. Incluyen contratos PostgreSQL generados, HTTP, cliente, UI, política y recuperación/ciclos existentes.
- Compilación Preview con Node24.12.0 aprobada,2678 módulos.
- Seis casos visuales locales en Chrome: ES deshabilitado, EN preparado y FR con configuración inválida en escritorio; ES deshabilitado, EN historial/recuperación y FR error en móvil390px.
- Sin desbordamiento horizontal observado; error visible con color computado rgb(185,28,28). Vista móvil restaurada y pestañas de prueba cerradas.
- SQL: permisos/roles/revocación, ausencia de configuración, aislamiento de detalle, paginación, scheduler inválido, cambio correcto del flag y recibo histórico intacto. Reversión de lectura conserva historial de B y rechaza retirar estas funciones cuando existe el job reservado.

Las vistas usan datos sintéticos generados por PostgreSQL local y transporte simulado; NO son un piloto autenticado de Preview. El catálogo cron.job usado en SQL es una tabla stub local, no instalación real de pg_cron. Los avisos existentes de Browserslist/esbuild-oxc no impidieron compilar. No se actualizan dependencias por esta entrega.

Harnés visual reproducible: scripts/trigger-ui-review.html y .jsx, solo para el servidor local de desarrollo; no forman parte de los entrypoints del build. Evidencia de preparación en outputs/GEOFIELD_AUTOMATION_STAGE7LFC_REVIEW.json.

## Estado remoto y siguiente puerta

Lectura21:53:57Z: RPC nueva ausente, cinco tablas privadas vacías, política14, cero running; solicitudes9/programaciones12/ocurrencias5/ejecuciones4. No hay escrituras remotas en esta preparación.

Archivo exacto para autorización: outputs/GEOFIELD_AUTOMATION_STAGE7LFC_REVIEW.sql.
SHA256: **d4b165258723d3eea5eeb5d2a42be0123583648ce95a88a4b28f30b2f1f2de0d**.

Después de autorización exacta: verificar proyecto y huellas, registrar/aplicar solo esta migración en Preview, ejecutar remote-readonly-checks.sql y denegaciones revertidas, publicar API/interfaz en Preview y completar un piloto autenticado exclusivamente de lectura con la sesión existente. No generar ticks artificiales en Preview para que haya historial. El historial vacío es un resultado válido del estado actual.

Reversión restaura los dos helpers anteriores y retira únicamente la RPC/helpers de lectura; conserva tablas, configuración y auditoría. Rechaza un programador instalado para no restaurar flags falsos. No instala, habilita ni borra cron. Producción y GPS/Android sin cambios.

## Aplicación y publicación verificadas

El SQL exacto autorizado se aplicó como migración 20261203220225_automation_stage7lfc_preview. API y panel publicados en commit 918afd62beec428de2b33197143ce65cb9fe28b1, despliegue Vercel success. Lecturas remotas status/history pasan los contratos compartidos; ocho accesos indebidos denegados en transacciones revertidas. HTTP público: anónimo401, POST405 y runtime403, todos privados/no-store. Sin avisos nuevos de seguridad.

Datos y configuración intactos: cinco tablas privadas vacías, cero ciclos running; solicitudes9/programaciones12/ocurrencias5/ejecuciones4. Política14 deshabilitada, sin delegado. Huella de funciones ajenas conservada ffaba88122887069c5acc8c34b0f1f77. Evidencia detallada: outputs/GEOFIELD_AUTOMATION_STAGE7LFC_APPLIED.json y LIVE_CONTRACT.json en el workspace.

Piloto autenticado completado el3 de diciembre de2026 con Chrome y sesión propietaria en Test Limite Org (5500b0ab-fa37-4232-89ae-31d70ccc56a9). Estado consultado17:17:03 y corte de historial17:17:12, America/Guayaquil. Ejecutor instalado; programador no instalado/activo/válido; permiso global, admisión, delegación, presupuesto y controles de entrada deshabilitados. Historial: no hay ejecuciones registradas. Solo consultas, sin escrituras. Evidencia GEOFIELD_AUTOMATION_STAGE7LFC_WEB_PILOT.json. No se generaron ticks artificiales; recuperación positiva por tick sigue acreditada solo localmente.

7L-F-C cerrada. Siguiente:7L-F-D, preparar instalación inicialmente inactiva y verificación del programador. La activación y ejecución real requieren su propia puerta; no se realizaron en esta entrega.
