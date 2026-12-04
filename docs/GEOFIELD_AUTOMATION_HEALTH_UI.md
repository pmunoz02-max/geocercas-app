# Diagnóstico operativo — API y panel

4 de diciembre de 2026. Implementación local sobre la RPC aprobada de Preview.

GET `/api/automation-trigger?org_id=…&mode=health` reutiliza el gate de Preview y la identificación autenticada owner/admin vigente. El actor procede de la sesión validada; el encabezado de usuario solo comprueba coincidencia. No acepta cuerpo, identificador de actor, paginación ni comandos. Respuesta no-store/private, límite de tamaño, cancelación y plazo de lectura existentes. Solo llama a `read_operation_automation_health`; ninguna escritura o ejecución del trabajador.

Contrato exacto compartido cliente/servidor: identidad, estado, ventana UTC de 24 horas, hasta 50 runs con identificadores ordenados, fechas, estados, señales reconocidas y conteos acotados. Cualquier divergencia falla cerrada sin exponer el mensaje de base de datos. Pruebas usan una respuesta SQL real de Preview del 4 de diciembre como fixture, no acreditan por sí solas una sesión HTTP real.

Botón «Consultar diagnóstico operativo» dentro de Ejecución periódica. Consulta manual, muestra hora local, señales y límites en ES/EN/FR. Distingue infraestructura compartida y ausencia de vigilancia continua. Cambio de organización o cuenta cancela y descarta resultados anteriores; desconexión borra resultados visibles y no reintenta al reconectar. No activa cron, corte, limpieza, despacho ni generación.

Validación local: 93 pruebas satisfactorias en cuatro archivos (contrato/HTTP, cliente, panel existente y diagnóstico), compilación Vite correcta. Advertencias generales de tamaño de bundle y datos Browserslist antiguos; sin actualización de dependencias en esta entrega.

Publicación autorizada y realizada en `pmunoz02-max/geocercas-app`, rama `preview`, avance de `f51207c` a `a730245` (12 commits pendientes). El despliegue en https://preview.tugeocercas.com/productividad?lang=es mostró el nuevo botón tras recargar.

Piloto web real: Chrome, sesión existente `pruebatugeo@gmail.com`, owner de Test Limite Org `5500b0ab-fa37-4232-89ae-31d70ccc56a9`. Consulta manual satisfactoria el 4 de diciembre a las 07:49:30 America/Guayaquil (12:49:30 UTC): seis ticks, cero discrepancias, siete ejecuciones de infraestructura ordenadas desde la más reciente, sin señales de revisión. Resultado visible e inspección de pantalla satisfactorios; versiones EN y FR verificadas en el mismo resultado, español restaurado al terminar. No se extrajeron tokens ni se usó autenticación simulada para esta lectura.

El piloto ejercitó lectura positiva con owner; rechazos, aislamiento y cambio de organización se cubrieron localmente, sin afirmar piloto remoto de cada caso negativo. No se activó el programador ni se generaron informes. No hay vigilancia continua. Production no se modificó.
