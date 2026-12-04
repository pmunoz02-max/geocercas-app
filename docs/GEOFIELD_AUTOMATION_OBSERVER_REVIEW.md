# Observador independiente — ejecución supervisada y finita

4 de diciembre de 2026. Código preparado y probado localmente; no desplegado ni ejecutado con credenciales reales. No cierra todavía la puerta de monitorización operativa continua.

`lib/automation-observer.js` consulta exclusivamente por GET la API autenticada existente de Preview, sin seguir redirects ni admitir otro origen. Valida identidad y respuesta con el contrato estricto del panel. Límite de lectura 25s y 128 KiB desde el stream; cancelación explícita. Rechaza snapshots de más de 60s de antigüedad o más de 30s de adelanto respecto al reloj local. Un rechazo por reloj no equivale a fracaso del trabajador.

Estados: inactive (scheduler apagado y sin señales), ready (controles actuales listos, no confirma efectos), limited (scheduler activo con controles no listos; puede ser cuota o intervalo) y review (señales o historial truncado). No inventa una alarma por ticks antiguos cuando está apagado. Ningún estado acredita retención completa, disponibilidad futura o continuidad del monitor.

Ejecución de una a doce muestras, separadas de 60 a 300s después de cada lectura. Corta inmediatamente ante 401/403 o abort y tras tres fallos consecutivos. Una lectura válida restablece ese contador. No refresca tokens, amplía permisos, ejecuta comandos de negocio ni reintenta escrituras. Errores normalizados sin mensajes crudos.

`scripts/automation-observer.mjs` guarda un informe local nuevo con creación exclusiva y fsync, y emite SHA256 en consola. No sobrescribe ni publica resultados. Una caída puede dejar un archivo parcial: no considerarlo verificado ni reanudarlo automáticamente. No es un journal durable remoto ni detecta por sí solo la caída del propio host.

Credencial de acceso existente únicamente por `GEOFIELD_OBSERVER_BEARER` en el entorno; nunca argumentos, archivos del repositorio, informe o este chat. No se extrajeron credenciales durante esta implementación. El actor real se valida en cada consulta en la API. Expiración/revocación detiene el proceso; no se crean credenciales persistentes para evitarla.

Ensayo histórico sin red:

```powershell
node scripts/automation-observer.mjs --fixture src/test/fixtures/automation-trigger/health.json --output <archivo-local-nuevo.json>
```

Marca rehearsal=true y fija el reloj al snapshot: no demuestra frescura ni lectura actual.

Futuro uso supervisado con autenticación gestionada de forma segura:

```powershell
node scripts/automation-observer.mjs --org <organizacion> --user <usuario> --samples 3 --interval-seconds 60 --output <archivo-local-nuevo.json>
```

Por defecto una muestra. No instala cron, servicio, automatización de Codex, correo/webhook ni destinatario. Código de salida2 ante fallo de lectura o revisión; cero no prueba operación sostenida. Un fallo antes de terminar puede dejar el archivo vacío/parcial reservado; conservarlo para diagnóstico, sin sobrescritura automática.

Validación: 93 pruebas satisfactorias en tres archivos (observador, diagnóstico/API y contrato previo), cubriendo GET/origen/no redirects, tamaño sin Content-Length, timeout, abort con transporte bloqueado, reloj, otro org, revocación, tres fallos, recuperación, frecuencia y límites. Ensayo CLI histórico de una muestra completado sin red y con cero acciones: `outputs/GEOFIELD_OBSERVER_REHEARSAL_20261204.json`, SHA256 `7ef34fd1ea0c57df83045813b5552efaacae025962172dda39a65af5cde0009a`.

Antes de vigilancia real faltan entorno independiente, autenticación/custodia/rotación aprobadas, piloto remoto de lectura con conectividad/revocación, persistencia recuperable, supervisor que detecte ausencia del observador y canal de aviso autorizado. La ejecución finita local no sustituye esos requisitos. Trabajador de negocio apagado. Cancelación de infraestructura ya probada en Preview (GEOFIELD_AUTOMATION_TIMEOUT_PROBE_REVIEW.md); no confundir esa evidencia con despliegue del observador. Retención sigue sin purga y con lote remoto archivado vacío.
