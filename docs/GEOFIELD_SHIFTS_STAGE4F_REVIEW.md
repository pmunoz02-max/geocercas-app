# 4F — Consulta administrativa de fichajes y CSV

2026-12-10. Entrega local lista; no publicada todavía.

En Jornadas, al abrir una jornada publicada o cancelada con snapshot, owner/admin puede pulsar Consultar fichajes confirmados. La consulta usa GET /api/shift-captures con su sesión web e identidad vigente. No crea ni altera recibos, permisos, jornadas o revisión de asistencia. No hay SQL nuevo ni actualización APK.

Muestra una entrada y una salida como máximo, del más reciente al más antiguo por hora declarada, con recepción de servidor separada y zona local explícita. Conserva el número de versión de publicación de cada recibo aunque la jornada haya sido cancelada después. Valida organización, persona, autor congelado y snapshot de horario antes de mostrar/exportar.

Avisos: falta de entrada/salida confirmada, salida anterior a entrada, entrada declarada después de inicio+tolerancia, salida declarada antes del final y reloj declarado posterior a recepción. Son comparación informativa de declaraciones, no validación de asistencia, diagnóstico de reloj ni determinación de ausencias. No se infiere duración de trabajo o de transporte desde GPS ni desde fichajes. Los pendientes de otros dispositivos no son visibles.

CSV limitado a los mismos recibos consultados, con IDs, versión, zona del plan, instantes UTC y horas locales explícitas, estado actual de jornada, estado de ubicación y alcance. Sin coordenadas ni enlaces privados. BOM UTF8, escape de comillas y neutralización de fórmulas mediante utilitario CSV existente. Sin recibos no ofrece descarga vacía.

Nueva consulta limpia el informe anterior antes de enviar; error o cambio de cuenta/jornada aborta y descarta datos obsoletos. Solo se consulta a petición del usuario. No se suma consulta automática por tarjeta ni por listado. Permisos backend existentes siguen siendo autoridad; la página administrativa rechaza tracker/viewer y puente nativo.

## Validación

67 pruebas aprobadas en cuatro archivos: informe/CSV/ES-EN-FR, cambio de identidad y resultados obsoletos, página/cliente de jornadas y API de capturas. Build Vite de2699 módulos correcto; avisos previos de tamaño de bundle y Browserslist conservados. Se corrigió y comprobó que el diff de ShiftsPanel solo añade import y componente, sin modificar texto existente.

Revisión visual en Chrome con fixture local explícitamente rotulada como simulación sin llamadas a Preview: tarjetas legibles, salida antes de entrada por orden cronológico descendente y recepción/localización separadas. Fixture y servidor temporal retirados.

## Publicación y piloto pendientes

Publicar el commit de entrega exacto en preview. Con sesión owner/admin en Test Limite Org, abrir la jornada cancelada PILOTO4E-D de Android y consultar sus dos recibos existentes. Descargar CSV y comprobar IDs, horas UTC/locales y dos filas de datos. No generar capturas nuevas, no cambiar de estado ni modificar los recibos. El piloto Android ya está cerrado y sus datos deben conservarse.

No representa cierre de toda Fase4: revisión administrativa con decisión/auditoría, dimensiones históricas de cobertura y clasificación física GPS continúan como alcances separados. Costos comerciales siguen diferidos hasta clientes reales.
