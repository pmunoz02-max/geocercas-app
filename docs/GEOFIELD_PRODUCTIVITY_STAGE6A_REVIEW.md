# Fase 6A — Contrato y motor de indicadores

2026-11-30. Preparación para Preview. No añade SQL, endpoints, pantallas ni activaciones.

## Problema y entrega

El informe existente exporta avances de una orden completa. La Fase 6 necesita agrupaciones universales que no mezclen unidades, no dupliquen una meta por trabajador y no conviertan horarios declarados en horas validadas.

Se añade lib/operations-productivity.js: cálculo puro sin red, credenciales, estado mutable ni autorización propia. Recibe informes completos y previamente autorizados del contrato collectOperationsReport. Las API futuras deben verificar identidad y permisos antes de leerlos; este módulo no es una barrera de acceso.

Indicadores iniciales: declarado, aprobado, pendiente de revisión, rechazado, parte no aprobada de registros con aprobación parcial y porcentaje aprobado de la meta. Un rechazo es el estado rejected; la diferencia entre declaración y aprobación parcial se conserva aparte. Pendiente de revisión no significa pendiente de sincronización del dispositivo.

## Reglas del contrato v1

- Organización exacta en orden, unidad y avances; duplicados de orden/avance rechazados.
- Agrupación por orden, persona (actor original), cuadrilla histórica, actividad o geocerca. Cada clave incluye unit_id. Sin cuadrilla/actividad/geocerca se representa con null, sin inventar atribución. No se consultan integrantes actuales de cuadrillas.
- Las unidades se distinguen por ID, aunque tengan el mismo símbolo. Metadatos contradictorios del mismo ID se rechazan. Sin conversiones implícitas.
- Cantidades decimales exactas con escala interna de seis y BigInt. Salidas JSON como cadenas. No se utiliza aritmética binaria para sumar o calcular porcentajes. Valores numéricos JSON grandes potencialmente redondeados se rechazan; la futura API debe entregar NUMERIC como texto para esos rangos.
- Se respeta decimal_places de cada unidad, entre cero y seis. Los totales agregados pueden superar el límite de una declaración individual.
- Se concilian totales completos declarado/aprobado/pendiente/rechazado antes de aplicar filtros. Una página incompleta, estado incoherente o falta de atribución no produce resultados parciales.
- El período usa recepción del servidor, con offsets y microsegundos; intervalo [desde,hasta). No usa hora de captura del dispositivo para atribuir producción. Fechas imposibles y límites ambiguos se rechazan.
- La aprobación es el estado conocido del informe generado, no una reconstrucción del estado de revisión que existía al cierre de un período histórico.
- Meta y cumplimiento solo por orden completa sin filtro temporal. No se reparte la meta de una orden entre trabajadores/cuadrillas ni se prorratea al filtrar fechas. Se muestra null cuando no está atribuida. El porcentaje permite superar100% y redondea a dos decimales.
- Una orden sin avances conserva meta y0% en su fila. Alcance explícito selected_complete_orders, nunca toda la organización por inferencia.
- units_per_validated_hour y cost_per_unit son null: faltan horas validadas y costos atribuibles completos. No se calcula velocidad, cobertura o rendimiento de vehículos a partir de cantidades.
- Límites explícitos:500 órdenes y100000 avances por evaluación. Un límite excedido rechaza el resultado; no trunca.

## Disponibilidad y pendientes

Este incremento entrega motor y contrato probados; todavía no hay un dashboard nuevo ni una API pública de productividad. No modifica los reportes actuales ni la captura móvil. ES/EN/FR y CSV/Excel/PDF se incorporarán en la interfaz/exportación correspondiente; aquí solo hay claves de datos estables sin texto de producto.

6B deberá leer datos con permisos de gestor y NUMERIC textual, filtros y paginación completa, consistencia de versiones y límites. Los informes de distintas órdenes no implican un snapshot global atómico; si se necesita, preparar una RPC de lectura consistente y SQL revisable con autorización exacta antes de aplicarlo. Después: interfaz, CSV íntegro, comparaciones y plantillas. Formularios/GPS/incidencias son fuentes distintas y no se sumarán automáticamente a los avances.

Fase4 y el caso físico de reapertura Android con un pendiente aún sin sincronizar conservan sus pendientes registrados. Esta preparación local no declara cerrado todo ese alcance ni lo sustituye con pruebas sintéticas. Producción, Paddle, APK y permisos permanecen sin cambios.

Validación final:110 pruebas aprobadas (motor, informe completo y API/regresión Operations), cero fallos; build2611 correcto. Las advertencias previas de Browserslist/chunks no cambian.
