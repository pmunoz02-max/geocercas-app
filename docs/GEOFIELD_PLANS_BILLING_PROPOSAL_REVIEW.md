# Propuesta local: Gratis, Equipo y Operaciones

## Decisión comercial propuesta

USD por organización y mes; administración de la plataforma incluida. Precios acordados para preparar esta propuesta:0/19/49. No son tarifas activas en Paddle. No se modifican precios vigentes29/99/169, suscripciones, facturas, webhooks, códigos de plan, permisos o cobros. Sin publicación.

| Capacidad | Gratis | Equipo | Operaciones |
|---|---:|---:|---:|
| USD/mes por organización | 0 | 19 | 49 |
| Trackers | 2 | 10 | 30 |
| Gestores, propietario incluido | 1 | 3 | 10 |
| Geocercas | 1 | 25 | 100 |
| Formularios activos | 1 | 5 | 25 |
| Registros nuevos confirmados/mes | 300 | 5.000 | 25.000 |
| Observaciones GPS/mes | 50.000 | 300.000 | 1.000.000 |
| Fotos/archivos acumulados, GB | 0,1 | 2 | 10 |
| Descargas/transferencia por mes, GB | 0,5 | 10 | 50 |
| Trabajos de generación de archivos/mes | 0 | 30 | 150 |

Los cupos son compartidos por organización, no por tracker. GB decimal. Un gestor que no hace seguimiento no consume plaza tracker. Una persona/vehículo seguido consume plaza incluso si está temporalmente offline; no se promete compatibilidad comercial con hardware GPS dedicado aún no validado.

Gratis permite conocer GPS, visitas/incidencias, un formulario y CSV manual. Equipo agrega órdenes/metas/aprobación, jornadas/fichajes, cuadrillas, formularios versionados y Productividad diaria/reportes estándar. Operaciones agrega comparaciones, plantillas compartidas, importación CSV, bandeja interna y configuración asistida. Es asignación comercial propuesta, no cambio de acceso por plan ya aplicado. Historial y registros existentes no se eliminan ni reducen automáticamente.

Registros: nuevas respuestas, visitas, incidencias, avances, fichajes y filas importadas confirmadas; reintentos idempotentes no duplican uso, auditoría/fotos no suman un segundo registro. El período propuesto es el de facturación, con mes UTC para Gratis. Deben definirse contadores atómicos y atribución de datos offline capturados antes del cierre de período antes de activar límites. Avisos al80/100%, sin sobrecargos automáticos ni borrado. Tratamiento seguro de pendientes guardados pendiente de implementación; no bloquear sincronización retroactivamente al cambiar condiciones.

Los archivos generados se cuentan por trabajo terminado, no por cada descarga del mismo artefacto; las descargas consumen transferencia. No equivale a reportes agronómicos personalizados. La retención real no se modifica; una eventual política de archivo requiere acuerdo separado.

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
