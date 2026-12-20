# Planes y Facturación conectados a Paddle de pruebas

## Alcance

Habilitación solicitada por el usuario sobre Preview. Paddle Sandbox observado en Chrome: producto existente pro_01kpgax6299ygyfa7k4atdksyv, categoría SaaS, tres precios mensuales activos USD29/99/169 sin trial. No se crean productos/precios duplicados.

Se actualizaron los nombres visibles a GeoField Equipo · Mensual, GeoField Operaciones · Mensual y GeoField Enterprise 100 · Mensual. Cantidad máxima de Equipo y Operaciones reducida de999999 a1; Enterprise100 ya era1. Se conservan moneda, importes, periodicidad, impuestos automáticos, códigos e IDs. No se modificaron suscripciones, realizaron pagos o activaron cobros por uso. Gratis permanece en la aplicación, sin checkout.

| Nombre | Código existente | Precio Sandbox | USD/mes | Trackers | Geocercas |
|---|---|---|---:|---:|---:|
| Gratis | free | No requiere Paddle | 0 | 2 | 1 |
| Equipo | pro | pri_01kpgb8vnya3hxfyr59aj6xasc | 29 | 10 | 25 |
| Operaciones | enterprise | pri_01kpgbextb5b4yvsq3b9v07tzc | 99 | 50 | 250 |
| Enterprise100 | enterprise_100 | pri_01m2zypgfpcw09kz1epgmdrwpz | 169 | 100 | 250 |

## Interfaz

PaddlePlans muestra cuatro tarjetas ES/EN/FR, botones existentes UpgradeToProButton con los códigos originales, entrada gratuita sin caja y acceso a facturación real CurrentBilling. La consulta informativa y su CSV siguen disponibles para administradores. Los cupos adicionales siguen accesibles como propuesta mediante proposal=1; no se venden como límites ya aplicados. current=1 conserva el acceso previo.

Activación únicamente con provider paddle, entorno sandbox y hostname exacto preview.tugeocercas.com. No cambia el comportamiento de Producción. Se conservan las autorizaciones y confirmaciones del flujo existente, sin migración automática ni cambios de entitlements/retención. La operación permanente permanece apagada.

## Comprobaciones indispensables

Dos comprobaciones locales: coincidencia de importes/capacidades con pricing.ts y separación estricta de entorno. Compilación Vite aprobada. No se completa ningún pago ni se crea una suscripción de prueba. La habilitación Live requiere decisión separada y comprobar el catálogo Live; los IDs Sandbox no se trasladan a Live.

## Publicación y bloqueo observado

41bbd3110079f21e85ad9fd0a653b84b312d7aef publicado en Preview, Vercel Ready dpl_5QKvhZdjN7qNtjVPtEejX4q8VVCU. Tarjetas y botones de los cuatro planes observados en Chrome. La apertura de Equipo falló antes de crear transacción: Paddle Sandbox respondió403/forbidden; la autenticación y el precio seleccionado fueron correctos. La pantalla Authentication de Paddle muestra geocercas-sandbox-preview-2026 caducada el7nov2026 y ninguna clave activa. No se realizaron pagos ni se crearon suscripciones. La contratación no está operativa hasta renovar la credencial y actualizar PADDLE_API_KEY_SANDBOX de Preview. Renovación manual pendiente; nunca copiarla al chat. No desactivar JWT, RLS ni permisos de organización para resolver este fallo.
