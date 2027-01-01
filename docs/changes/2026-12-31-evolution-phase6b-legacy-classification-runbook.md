# Piloto Preview v30: clasificación de históricos sin borrado ni envío

## Alcance autorizado

Solo clasificación y preparación de manifiesto. No autoriza aprobar, aplicar, importar, reenviar o retirar datos. 3B, retención y archivo automático OFF. No iniciar GPS ni abrir el icono normal para reanudarlo. Sin SQL remoto, Producción, main o DEMO.

## Preparación

1. Conectar el teléfono desbloqueado y aceptar depuración USB cuando se solicite. No instalar aún otro APK ni desinstalar GeoField.
2. Verificar paquete instalado Preview, firma, versión y pausa. Ante discrepancia de identidad o firma, detenerse. La evidencia anterior es v29, pmunoz02/pruebatugeo; no se asume que el estado actual sea idéntico.
3. Obtener solo contadores/metadatos de las colas y controles de integridad locales. No copiar bases, XML, WAL, payloads o coordenadas al ordenador. No imprimir credenciales. La cola nueva debe permanecer separada y conservar sus diez confirmados acreditados, si no hubo cambios legítimos posteriores.
4. Actualizar por sustitución compatible a la candidata v30 verificada, sin desinstalar ni borrar datos. No usar downgrade. Si la instalación falla, conservar v29 y la pausa.

## Pantalla única

Abrir explícitamente `com.fenice.geofieldgps.preview/com.fenice.geofieldgps.GpsLegacyReviewActivity`. No iniciar ForegroundLocationService. La pantalla mantiene la pausa y no llama a ingestión GPS. Leerá identidad directamente del archivo original sin restaurar `.bak`.

Pulsar **Clasificar y preparar manifiesto** una vez. Revisar:

- Organización y usuario exactos; detenerse si no son el ámbito original.
- Filas v5 con sent=false: comparar con el antecedente de 2.651; no programar ni forzar ese número.
- Auxiliares v5 sent=true: antecedente 1.664, sin interpretarlas como confirmadas.
- Copias v2/preferencias/backups y problemas de cobertura, contados separadamente.
- Categorías verificables; no inferir legitimidad, persistencia o exterior por una marca antigua. Sin evidencia independiente, el resultado conservador será no verificable.
- Todas las acciones HOLD, sin acciones de disposición elegidas.
- Identificador y huella exacta del manifiesto, solo metadatos.

**No pulsar** «Proponer minimizar», «Aprobar» ni «Aplicar». No reanudar GPS. Las referencias se pueden recorrer de 50 en 50 sin mostrar coordenadas. Si se necesita extraer el manifiesto, solo el JSON versionado de metadatos del diario; nunca el archivo cifrado de control o un volcado SQLite/SharedPreferences.

## Verificación de cierre de esta lectura

Comparar contadores, revisiones y controles locales del contenido original antes/después, incluida la cola nueva; la preparación solo debe crear el diario y controles cifrados separados. El acceso de lectura SQLite puede usar mecanismos de bloqueo/SHM: no presentar sus bytes como coordenadas ni afirmar una extracción forense. Conservar el servicio detenido y la pausa. No enviar históricos para verificar duplicados.

Si hay esquema desconocido, copia divergente, identidad contradictoria o cobertura insuficiente, conservar HOLD y describir únicamente códigos/conteos. No resolverlo vaciando archivos ni abriendo migradores.

## Paso posterior separado

Con el manifiesto real y cobertura revisados se propondrá una disposición por categoría. Requerirá aprobación explícita de esa huella y otra acción de aplicación, con actor acreditado. Este piloto no concede esa aprobación. Una captura legítima no persistida se conserva cifrada en revisión no enviable; no se convierte en ready.

Si en una futura ejecución aprobada hubiera interrupción, mantener pausa y usar «Cargar lote aprobado o interrumpido». Revisar estado/huella y continuar únicamente ese lote mediante acción manual; no crear un lote sustituto ni restaurar coordenadas retiradas. Fallo de Keystore, fuente o autorización = detenerse, sin declarar saneamiento completo.

## Resultado físico v30

Instalación e inventario realizados, originales conservados. 2.651 pendientes, 1.664 marcas antiguas y una copia propia: 4.316 referencias no verificables/HOLD; cero evidencia histórica independiente adjunta. Manifiesto exacto generado, sin aprobación ni disposición. Los diez confirmados conservados, GPS pausado. GO instalación/inventario, NO-GO verificación histórica independiente o cierre de privacidad. [Informe real y límites](2026-12-31-evolution-phase6b-v30-physical-classification.md).

## Cierre autorizado posterior

El lote específico fue retirado y saneado tras aprobación explícita; cero referencias restantes y diez confirmados conservados. Las categorías no verificables no se reinterpretaron como recibos. [Cierre, recuperación v31 y límites](2027-01-01-evolution-phase6-authorized-legacy-close.md). Este antecedente no autoriza nuevas disposiciones ni reutilizar el lote para otras fuentes.
