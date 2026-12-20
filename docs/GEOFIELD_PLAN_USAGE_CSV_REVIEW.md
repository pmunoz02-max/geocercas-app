# Descarga del resumen de consumo y cupos

Entrega local que completa el flujo de consulta de Facturación con un CSV del resultado visible y del plan de referencia seleccionado. No usa endpoints nuevos ni requiere SQL.

## Contenido

- Organización, fecha de consulta UTC y local, zona horaria, inicio de mes, instante exclusivo de la consulta y próximo reinicio UTC/local.
- Plan propuesto elegido, nombre e importe de referencia, con indicadores explícitos de comparación, sin cambios de facturación o bloqueos. No es factura ni estado de la suscripción contratada.
- Cada métrica: estado de medición, valor exacto, cupo propuesto, saldo de referencia, porcentaje y aviso informativo 80/95/100%.
- GPS, almacenamiento y transferencias desconocidos conservan valor/saldo/porcentaje vacíos y estado Sin medición. Un cero medido sigue siendo cero. Si el cupo es cero, el porcentaje queda vacío, sin dividir por cero.
- Desglose de registros y definiciones compartidas con la pantalla. No incluye identificadores de usuario, datos individuales, ubicaciones o rutas privadas.

Se utiliza el resultado consultado, sin volver a pedir datos al servidor. Cambiar de plan solo recalcula la comparación; no cambia el dato de consumo ni el plan contratado. La descarga no crea solicitudes, artefactos o recibos del generador, no incrementa el contador de informes y no descarga un archivo privado del servidor.

## Implementación y límites

Botón disponible únicamente con un resultado visible, desaparece al vaciar/cambiar identidad u organización conforme al comportamiento existente. Se valida de nuevo la organización y actor del resultado antes de generar el archivo. Nombre y cálculos de referencia proceden del catálogo de propuestas, sin aceptar planes arbitrarios.

CSV UTF-8 con BOM, valores entre comillas y protección existente frente a fórmulas de hoja de cálculo. Cálculos de enteros con BigInt: no se redondean contadores grandes mediante Number. Porcentaje decimal truncado a dos cifras; comparación y umbrales compartidos por CSV y pantalla para evitar divergencias. Textos ES/EN/FR conservados en un módulo común.

Comprobaciones imprescindibles realizadas: desconocidos frente a cero, suma y saldo/porcentaje de referencia, cupo cero, organización/actor y plan inválidos; compilación completa aprobada. No se hizo piloto remoto ni prueba de descarga con datos reales. Se reutiliza el escritor CSV existente, sin nuevos paquetes o servicios.

Código pendiente de autorización para publicar en Preview. Sin cambios de base, API, cobros, suscripciones, límites vigentes o funcionamiento permanente. Sin contratación.
