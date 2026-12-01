# 5I-E-D-D-C — Piloto físico Android Preview v25

Fecha local: 2026-11-30, America/Guayaquil. TECNO CH7n, GeoField Preview v25. Producción intacta.

## Evidencia física reportada por el usuario

Se preparó dentro de la APK el formulario PILOTO 5I-E-C — Fotos privadas v1 para la incidencia 86330721-ed73-4988-9a0b-83716d51f9cc, creada por el tracker como PILOTO ANDROID v25 — OFFLINE. El usuario quitó Wi-Fi/datos, guardó una respuesta con foto y confirmó un pendiente. La captura muestra la operación 12abb916-1555-4506-8820-9d45cab33d92.

En el primer intento de volver a cargar tuvo que habilitar Wi-Fi. Una captura posterior correspondía a Chrome, cuya cola es independiente de WebView. Por tanto, ese primer intento no acredita reapertura offline de la APK. Después volvió a la APK y reintentó la misma respuesta; confirmó respuesta/fotos recibidas, apertura privada y desaparición del pendiente.

Se repitió la prueba de apertura específicamente desde el menú nativo: con conexión abrió Incidencias sin conexión y confirmó formulario preparado y cero pendientes. Luego desactivó Wi-Fi y datos, cerró la app desde recientes, la abrió de nuevo y entró al mismo menú. Confirmó que carga sin red.

Alcance exacto: guardado offline y posterior sincronización con foto; arranque y apertura offline con cero pendientes. El arranque offline con un pendiente sin sincronizar no se repitió de forma aislada después de resolver la confusión Chrome/APK. No se declara probado ese caso combinado ni un reinicio completo del teléfono.

## Conciliación Preview de solo lectura

- Actor tracker: 49715346-0f7b-4f81-9286-c27000263c0b, organización 5500b0ab-fa37-4232-89ae-31d70ccc56a9.
- Respuesta única: 01af26b9-bf6f-463c-a5f3-b6bfaba69bb1, formulario v1.
- Operación original: 12abb916-1555-4506-8820-9d45cab33d92.
- Captura UTC: 2026-12-01T03:05:39.946Z; recepción: 2026-12-01T03:13:12.745626Z (30/11 local 22:05:39 y 22:13:12).
- Foto: 928ee089-187d-49b6-b603-238f5041f61a, ready, 624288 bytes, confirmada 2026-12-01T03:13:15.727947Z.
- Una operación de respuesta, una de foto y un objeto en el bucket privado; no hay otra respuesta para esta incidencia en la consulta final.

La sesión nativa vencida requirió emparejamiento nuevo para el mismo tracker. Se corrigieron durante el piloto la elección de Auth al reclamar código, un aviso403 obsoleto y la selección local de organización tracker en Incidencias. No se añadieron roles ni se cambió la organización GPS global. La selección física ya fue confirmada por el usuario.

La instalación v24→v25 se verificó antes: firma y primera instalación conservadas, bases íntegras, cero IDs GPS perdidos y16 archivos IndexedDB/Local Storage idénticos. Validación de implementación previa:283 pruebas web y84 Android; correcciones posteriores58,51 y40 pruebas respectivamente (se solapan, no sumar). Sin SQL nuevo ni APK posterior a v25.
