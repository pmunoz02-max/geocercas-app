# Diagnóstico operativo — API y panel

4 de diciembre de 2026. Implementación local sobre la RPC aprobada de Preview.

GET `/api/automation-trigger?org_id=…&mode=health` reutiliza el gate de Preview y la identificación autenticada owner/admin vigente. El actor procede de la sesión validada; el encabezado de usuario solo comprueba coincidencia. No acepta cuerpo, identificador de actor, paginación ni comandos. Respuesta no-store/private, límite de tamaño, cancelación y plazo de lectura existentes. Solo llama a `read_operation_automation_health`; ninguna escritura o ejecución del trabajador.

Contrato exacto compartido cliente/servidor: identidad, estado, ventana UTC de 24 horas, hasta 50 runs con identificadores ordenados, fechas, estados, señales reconocidas y conteos acotados. Cualquier divergencia falla cerrada sin exponer el mensaje de base de datos. Pruebas usan una respuesta SQL real de Preview del 4 de diciembre como fixture, no acreditan por sí solas una sesión HTTP real.

Botón «Consultar diagnóstico operativo» dentro de Ejecución periódica. Consulta manual, muestra hora local, señales y límites en ES/EN/FR. Distingue infraestructura compartida y ausencia de vigilancia continua. Cambio de organización o cuenta cancela y descarta resultados anteriores; desconexión borra resultados visibles y no reintenta al reconectar. No activa cron, corte, limpieza, despacho ni generación.

Validación local: 93 pruebas satisfactorias en cuatro archivos (contrato/HTTP, cliente, panel existente y diagnóstico), compilación Vite correcta. Advertencias generales de tamaño de bundle y datos Browserslist antiguos; sin actualización de dependencias en esta entrega.

Publicación y piloto web autenticado: pendientes al crear este registro. No confundir la comprobación SQL con lectura HTTP desde una sesión real. Programador permanece inactivo.
