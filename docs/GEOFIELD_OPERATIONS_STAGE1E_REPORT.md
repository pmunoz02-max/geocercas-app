# Operations 1E-A — informe por orden

Primer incremento implementado sobre RPC existentes en Preview, sin migración ni nuevos permisos. Owner/admin puede descargar CSV desde el detalle de una orden; tracker/runtime no ve el control.

El CSV incluye todos los avances confirmados con IDs de orden, unidad, sesión, participante y autor; cantidades declaradas/aprobadas, estado de revisión, fechas y notas. No incluye fotos ni enlaces firmados. Resumen y porcentaje aprobado/meta usan los totales del servidor, sin mezclar unidades ni interpretar horarios declarados como horas trabajadas. Textos ES/EN/FR, fechas ISO y CSV UTF-8/BOM con protección contra fórmulas.

La generación recorre páginas de sesiones y avances, rechaza duplicados y falta de atribución, comprueba versión de orden antes/después y tras obtener totales. Declaraciones y revisiones incrementan esa versión. Cambios concurrentes, denegaciones o cancelación por cambio de orden/identidad impiden exportar un resultado parcial. Límite explícito de 1.000 páginas por colección; al excederlo falla, nunca trunca silenciosamente. No se usa caché offline. Identificación mediante IDs auditables; nombres personales no se unen en este incremento.

Validación: 63 pruebas aprobadas de informe, interfaz y API. Casos nuevos: 150 avances, cambios concurrentes, páginas duplicadas, acceso denegado, cancelación de identidad, sesión ausente, comillas, saltos de línea y fórmulas CSV. Build aprobado. Validación de descarga en sesión administradora real pendiente.

Prueba en Preview: abrir movil TECNO y pulsar Descargar informe CSV; deben salir dos filas, declarado/aprobado 2 y cumplimiento 100%. OFFLINE/PERSISTENCIA deben exportar una fila cada una. Un borrador sin avances exporta solo cabecera. El tracker conserva interfaz sin informe.

1E-B (cuadrillas) permanece pendiente. Metadatos públicos no revelan estructuras de equipos/cuadrillas/grupos/brigadas reutilizables ni columnas relacionadas en personal. Reutilizar personal, participantes y avances; atribución histórica única por participante/orden para evitar multiplicación por múltiples membresías. Inspeccionar constraints, índices, triggers, permisos y RLS antes de proponer SQL exacto para autorización. No se creó ninguna estructura de cuadrillas.

Reversión: revertir este incremento en preview, sin cambios de esquema/datos. Producción, facturación y APK fuera de alcance. 1E completa no está terminada; validar informe antes de ampliar.
