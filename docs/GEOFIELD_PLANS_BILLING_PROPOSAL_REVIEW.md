# Propuesta local: Gratis, Equipo, Operaciones y Enterprise 100

USD por organización y mes. Precios propuestos: 0 / 29 / 99 / 169. Paddle y todas las suscripciones existentes permanecen intactos. Publicación de presentación autorizada únicamente en Preview; sin activación de operación permanente. No se modifica el catálogo de cobro ni se aplican estos cupos desde la interfaz.

| Capacidad | Gratis | Equipo | Operaciones | Enterprise 100 |
|---|---:|---:|---:|---:|
| USD/mes | 0 | 29 | 99 | 169 |
| Geocercas | 1 | 25 | 250 | 250 |
| Trackers | 2 | 10 | 50 | 100 |
| Registros confirmados/mes | 100 | 5.000 | 25.000 | 50.000 |
| Puntos GPS/mes | 5.000 | 300.000 | 1.500.000 | 3.000.000 |
| Archivos acumulados GB | 0,025 | 2 | 10 | 20 |
| Descarga de adjuntos GB/mes | 0,1 | 5 | 25 | 50 |
| Informes automáticos/mes | 0 | 10 | 50 | 100 |
| Ventana de GPS detallado, días | 30 | 90 | 180 | 365 |

## Reglas propuestas

Cupos compartidos por organización; mes calendario UTC para contadores mensuales. Archivos, trackers y geocercas no se reinician. Registros: respuestas, incidencias, acciones, visitas, avances y fichajes nuevos confirmados una vez por entidad. GPS, adjuntos, lecturas y edición administrativa no cuentan. Filas importadas: conservar el tratamiento actual, sin nueva regla implícita.

Avisos al 80/95/100%. Al agotar plazas: impedir nuevas altas y permitir consulta/exportación/desactivación. Registros: no confirmar nuevas capturas, conservando los pendientes locales para reintento idempotente tras renovación o ampliación. GPS: pausar carga y avisar; cola propuesta de hasta 7 días o 50 MiB por dispositivo, pausando captura cuando se llene, sin descarte silencioso. Requiere implementación.

Archivos: impedir subidas al llenarse; transferencia: pausar descarga de adjuntos al agotarse. Consulta y exportación sin adjuntos continúan. Informes: no iniciar más al alcanzar el cupo; la exportación manual de datos existentes continúa. Hasta 5 fotos JPG/PNG de 2 MiB por incidencia. Sin sobrecargos automáticos.

Retención GPS propuesta: aviso y exportación 30 días antes del vencimiento. No eliminar auditoría, fichajes o recibos. Sin borrado activo. Descenso de plan: 30 días para ajustar entidades y archivos; consulta y exportación conservadas. Ampliaciones requieren aceptación explícita mediante Paddle. Ningún cliente existente migra automáticamente.

## Protección del plan Gratis

Una organización activa por identidad y negocio verificados; guías y autoservicio, sin SLA o soporte individual prometido. Máximo inicial de 200 organizaciones gratuitas activas y presupuesto incremental de USD 100/mes. Detener nuevas activaciones al alcanzar cualquiera; lista de espera. No interrumpir clientes de pago ni borrar registros de cuentas existentes.

Inactividad: aviso tras 60 días; suspender captura 30 días después conservando consulta/exportación; reactivar sujeto a plazas. Flotas 24/7 y GPS de alta frecuencia requieren capacidad acordada. Las hipótesis financieras no garantizan rentabilidad.

## Revisión local

Abrir plans-es.html y billing-es.html. También hay versiones EN y FR. Navegación entre archivos sin conexión; sin scripts ni conexiones externas. En el servidor de desarrollo: /pricing?proposal=1 y /billing?proposal=1. En preview.tugeocercas.com, /pricing y /billing muestran la presentación por defecto. /billing?current=1 conserva la pantalla de gestión vigente. Producción mantiene las páginas anteriores. Los límites y tarifas propuestos no se aplican al catálogo ni a las API de cobro.

## Referencia Agrotracks aportada por el usuario

Tarifa comunicada:USD40/mes por plataforma de administración + USD12/mes por usuario monitoreado + IVA. No es una tarifa obtenida de su PDF ni confirmada con el proveedor. Antes de impuestos:2usuarios=64,10=160,30=400. Comparación orientativa por tamaño; no igualdad de funcionalidades, soporte, precisión GPS o servicio. No se publica la tarifa del competidor como cotización oficial.

PDF de referencia local: C:/dev/Documentacion/Rivales/Agrotracks_Funcionalidades_y_Reportes_2026-11_con_Sanidad_v2.pdf,11páginas revisadas. No presenta tarifas. Recorridos/cobertura/offline/formularios/sanidad sirven como referencia de necesidades. GeoField cubre necesidades afines con consultas GPS históricas, Formularios e Incidencias con fotos/acciones; no se declara equivalencia completa de resultados.

Polinización/histórico de flores y báscula/producción especializada no son módulos dedicados verificados de GeoField: formularios genéricos no equivalen a esos tableros. La integración de báscula requiere datos e integración propios. Clasificación de movimiento/vehículo sigue con validación de campo diferida; GPS no acredita horas trabajadas ni superficie. Correo/WhatsApp externos y soporte a medida no están incluidos en la tarifa estándar. No anunciar app nativa iOS.

## Asequibilidad y sostenibilidad

A tarifa pública estándar de Paddle5%+USD0.50, una transacción19dejaría17.55 y una49dejaría46.05 antes de infraestructura, soporte, impuestos y otros ajustes. Es un cálculo orientativo, no neto contractual ni margen de beneficio. Fuente oficial consultada:https://www.paddle.com/pricing . El precio de Supabase Pro publicado parte deUSD25/mes, pero no se imputa ese importe a cada organización ni se considera costo completo de GeoField. Fuente:https://supabase.com/pricing .

No hay clientes/costos representativos medidos; no prometer rentabilidad o seguimiento ilimitado. Como referencia aritmética,10trackers con un punto/minuto durante8h por22días generan105.600puntos; a30segundos generan211.200. Treinta trackers a30segundos producen633.600. La frecuencia real, la jornada24/7 y reintentos legítimos deben dimensionarse; estos ejemplos no cambian la cadencia ni certifican capacidad. Clientes de flota con alta frecuencia o más de30trackers necesitan una propuesta de volumen propia, sin inventar ahora un cargo adicional.

## Preparación de Planes y Facturación

Componente PlansProposal y datos planProposal separados de PRICING/entitlements/checkout. En desarrollo, /pricing?proposal=1 y /billing?proposal=1 muestran la propuesta; sin ese parámetro y en compilaciones publicadas se conserva la página actual. No usar Billing.tsx ni Pricing.jsx alternativos para cambiar tarifas: App.jsx utiliza PublicPricing.jsx y Billing.jsx.

Facturación propuesta no inventa estado de la cuenta: explica conservación de condiciones y muestra un ejemplo explícitamente simulado de Equipo con consumo ficticio. Controles de compra desactivados, sin checkout, llamadas de suscripción o asignación de precios Paddle. El montaje scripts/plans-review usa los mismos componentes sin Auth/Supabase y bloquea conexiones mediante CSP.

HTML autónomos revisables en outputs/GEOFIELD_PLANS_PROPOSAL/plans-es.html y billing-es.html, con versiones EN/FR enlazadas. Incluyen CSS y navegación entre archivos, sin servidor, scripts ni sesión real. Capturas guardadas como referencia, no sustituyen la página completa. El servidor local se detuvo al terminar.

## Validación y siguiente decisión

Seis pruebas dirigidas aprobadas: gate local explícito, precios/cupos acordados, ausencia de identificadores de cobro, controles deshabilitados y simulación ES/EN/FR. Compilación aprobada2791módulos; avisos conocidos. Revisión visual de Planes/Facturación escritorio y Facturación FR móvil sin desbordamiento horizontal observado.

Antes de vender: aprobar catálogo comercial completo; medir costos de un piloto representativo; implementar cupos y períodos seguros; diseñar convivencia/migración voluntaria con los códigos existentes; configurar y probar precios Paddle nuevos solo con autorización. Nada de eso se presume hecho por la maqueta. Operación permanente apagada y sin publicación.

## Verificación de publicación

Pruebas dirigidas de planes, límites de entorno y ausencia de compras nuevas; compilación completa antes de publicar. Solo presentación, datos comerciales propuestos y sus pruebas. No SQL, secretos, identificadores Paddle, cuotas activas, servidor ni programadores.
