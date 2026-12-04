# Supervisor separado — detección local de ausencia

4 de diciembre de 2026. Implementado y probado como proceso local separado del observador. No desplegado como servicio ni en otro host; no crea cron ni vigilancia continua.

`lib/automation-observer-supervisor.js` y `scripts/automation-observer-supervise.mjs` leen únicamente el journal seleccionado mediante el recuperador existente. Sin credenciales, acceso a la API, SQL o acciones correctivas. El supervisor puede ejecutarse mientras el observador escribe: usa solo el prefijo completo verificable y distingue una cola de append incompleta de una cadena completa dañada.

## Estados y tiempos

- waiting: falta journal/inicio completo o todavía se está dentro de la ventana inicial. Permite10min de ingreso manual,25s de primera lectura y30s de margen:655s desde inicio del journal (o inicio de supervisión si el journal no existe).
- reporting: hay muestras recientes. Plazo de la siguiente:60s de intervalo +25s de GET +30s de margen =115s desde checked_at de la última muestra. El instante checked_at precede la lectura; por eso incluye su plazo.
- missing: venció la próxima muestra o el cierre final. Tras la última muestra esperada solo concede55s para lectura/cierre, no otro intervalo. Indica ausencia de actividad, no demuestra que el proceso haya muerto.
- closed / closed_incomplete: cierre explícito completo/incompleto. Un cierre antiguo no produce falsa alarma de desaparición. Las muestras fallidas o diagnósticos review siguen exigiendo revisión aunque el recorrido esté completo.
- evidence_invalid, unreadable, clock_skew: cadena/contexto incorrectos, permiso de lectura insuficiente o reloj/fecha ambiguos. No se anuncian como observador sano ni se confunden con prueba de caída.

Los límites corresponden al piloto finito actual, no a una política general de disponibilidad. No distinguen espera de login de una caída antes de la primera muestra hasta vencer su plazo conservador. No se ha añadido un evento de autenticación al journal para acortar esa espera.

Contexto vinculado a proyecto Preview, organización y cuenta esperadas. El proceso fija el run_id al primer journal válido y rechaza sustituciones entre comprobaciones. Los errores se normalizan sin copiar contenido de archivos ajenos o credenciales al informe. La cadena sigue siendo una comprobación de integridad local, no firma digital ni autenticidad resistente a reescritura total.

## Ejecución supervisada

```powershell
node scripts/automation-observer-supervise.mjs --journal <journal.jsonl> --org <org> --user <usuario> --checks 30 --poll-seconds 10 --output <informe-nuevo.json>
```

Una a90 comprobaciones, separadas10–60s; por defecto una. Corta al detectar cierre, ausencia, error de evidencia, reloj o acceso. El resultado declara que terminó la supervisión y si vio cierre del observador. Agotar comprobaciones mientras sigue reporting no acredita cierre. Informe nuevo con fsync y SHA256; no sobrescribe ni se reanuda. Código de salida no cero si requiere revisión. Una interrupción del supervisor puede dejar su informe parcial: este componente no se supervisa a sí mismo.

No reinicia el observador, obtiene credenciales, rellena muestras, renueva sesiones, modifica configuración o manda correo/webhook. Solo emite el resultado local. Para cubrir caída del equipo completo es imprescindible otro host o sistema independiente y un canal autorizado; dos procesos de la misma laptop no tienen esa independencia.

## Evidencia

68 pruebas satisfactorias en cinco archivos (supervisor, journal, HTTP local, observador y credenciales). Incluyen fronteras de plazo, login, silencio tras una muestra, falta de cierre tras tres, cierre antiguo normal, cierre incompleto, error de lectura, reloj futuro, contexto ajeno, cola parcial, archivo ausente, permisos insuficientes, cadena corrupta, reemplazo de run y límites de polling. El recuperador también comprueba tamaño después de leer para detectar crecimiento sobre su límite.

Ensayo CLI en proceso separado contra el journal sintético del proceso hijo interrumpido previamente: missing/sample_overdue, una muestra preservada, review_required=true, cero acciones y cero red. Resultado marcado rehearsal=true en outputs/GEOFIELD_OBSERVER_SUPERVISOR_REHEARSAL_20261204.json; SHA256 `abef308de71a06342c89fbf81caa31ac75dd0608638d7d49d9f4599b5de51238`. El retorno no cero es la señal esperada de revisión, no un fallo de esa prueba.

No se ejecutó otro piloto remoto, login, revocación o caída física del host. El siguiente alcance operativo requiere elegir y autorizar host, custodia, persistencia y canal de aviso. Esta entrega no activa una tarea futura ni reemplaza los pendientes de operación sostenida.
