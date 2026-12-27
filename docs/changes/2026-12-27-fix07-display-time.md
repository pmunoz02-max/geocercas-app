# FIX-07 - Fecha y hora de presentacion en Preview web

## Alcance

Leidos /docs y cierres FIX-01 a FIX-06. Se revisaron reportTime, los formatos de Operations/Cuadrillas y las fechas de decisiones locales. No se modifica reportTime porque lo reutilizan exportaciones y otros modulos; se agrega operationsTime como adaptador exclusivo de presentacion que delega el formato final al helper existente.

## Comportamiento

- Idiomas ES/EN/FR mediante Intl.DateTimeFormat existente; fecha, hora con segundos, desplazamiento UTC e identificador IANA visibles.
- Prioridad: timezone de org_operations_settings ya recibido en list.settings.timezone; si falta o es invalido, zona del dispositivo mediante localTimeZone; UTC solo si no hay una zona disponible valida.
- Se utiliza el desplazamiento correspondiente al instante original, incluyendo horario de verano. Las dos apariciones de una hora repetida quedan distinguidas por su offset.
- Fechas invalidas, dias inexistentes, valores ausentes o fechas sin offset explicito muestran raya, sin inventar medianoche ni interpretar una hora local ambigua. Los timestamps validos del contrato timestamptz conservan su instante.

Se aplica a captura/recepcion de avances, ingreso/salida de integrantes de Cuadrillas, fechas visibles de decisiones de conflictos y registros archivados. El informe conserva la etiqueta UTC de generacion y muestra esa fecha formateada en UTC; su segunda representacion usa la zona configurada o dispositivo. El formato incluye la zona explicita, evitando confundirla con la de exportacion.

## Garantias

Cambio de presentacion solamente. Sin cambios en creacion de timestamps, calculos de tiempo/cantidades, reglas de sincronizacion, recibos, decisiones, datos almacenados ni reconciliacion. No se modifica operationsReportCsv ni sus argumentos: las exportaciones conservan su contrato anterior, incluida su zona previa de dispositivo. Tampoco se altera el helper compartido reportTime.

No se ejecuta SQL ni se accede a IndexedDB real o a Produccion. Las decisiones originales se leen para mostrar su fecha; no se normalizan o reescriben sus valores. No se habilita ninguna operacion permanente.

## Pruebas

- Quince pruebas nuevas del formateador: tres idiomas, prioridad de zona y respaldo, ocho casos ausentes/invalidos/ambiguos, salto de primavera, hora repetida de otono y equivalencia de offsets para el mismo instante.
- Seis pruebas nuevas de UI: Cuadrillas e historial de conflictos en ES/EN/FR con zona configurada, sin modificar timestamps ni disparar escrituras/consultas.
- Matriz Operations previa al ultimo ajuste exclusivamente visual del informe: 2123/2123 pruebas, 45 archivos, exit 0, 208.76 s; no se modifica ninguna prueba previa.
- Seleccion final afectada tras completar el informe: 92/92 pruebas, siete archivos, exit 0, 21.95 s. Incluye report-time, operations-report, OperationsPanel, OperationsCrews y OperationsReconciliation, ademas de las 21 nuevas. Las regresiones de conservacion de timestamps y columnas CSV siguen aprobadas; no se suma esta seleccion a la matriz anterior como si fueran casos distintos.
- Logs locales ignorados: outputs/fix07-tests.log y outputs/fix07-focused-final.log, con codigos de salida separados. No se declara una nueva ejecucion global de todos los modulos ni de pruebas SQL.

Build final: **npm run build, exit 0**, 15.04 s. Avisos de bundle/Browserslist no bloqueantes. Log local outputs/fix07-build.log. Sin prueba manual ni validacion fisica Android.

## Decision

**GO tecnico FIX-07 en Preview web.** Pruebas afectadas y build aprobados. Publicado exclusivamente en origin/preview: commit fccf09a8b25be6d3abb8ec90a228ad73998650f0. Vercel READY verificado para ese SHA y ref preview, deployment dpl_Es4uA3qQubjMXWGAkdjQyKCjaZYC: https://geocercas-app-v3-gooojxkkn-pietros-projects-338208c7.vercel.app. Main y Produccion intocables. FIX-08 sigue pendiente.
