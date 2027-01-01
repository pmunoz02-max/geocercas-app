# Android Preview v31: recuperación de disposición GPS legacy

## Problema material observado

El lote autorizado de 4.316 referencias quedó bloqueado en v30 después de 1.659 pasos aplicados. La recuperación del mismo lote volvió a recorrer esos pasos, ejecutar verificaciones de identidad y operaciones de borrado ya satisfechas y actualizar su diario. Las muestras reales mostraron el cursor recorriendo referencias ya aplicadas; solo llegó a 1.711 aplicadas antes del siguiente bloqueo. No se creó otro lote para ocultar el bloqueo ni se amplió la ventana de autorización.

El código utiliza una evidencia de actor vigente como máximo cinco minutos. La ejecución por fila, combinada con el recorrido repetido, no permite recuperar eficazmente este tamaño de lote en el teléfono. La reconstrucción de la causa se basa en el código, muestras temporales y regresión con reloj controlado; v30 no persistía un código de causa específico de la excepción. No se presenta una conjetura como un diagnóstico remoto del servidor.

## Corrección limitada

Solo se modifican tres archivos respecto al paquete v30:

- `GpsLegacyDisposition.kt`: si el diario registra applied o sanitized, comprobar que el original está realmente ausente y que la conservación cifrada sigue íntegra cuando sea necesaria. Entonces omitir ese paso, sin repetir su borrado. Si reaparece el original, detenerse. Los pasos intent no se omiten por este mecanismo.
- `GpsLegacyContractTest.kt`: cuatro regresiones nuevas, sin modificar líneas o expectativas de las pruebas anteriores.
- `app/build.gradle`: versión 31 / `1.14-preview-legacy-recovery`.

La comprobación completa de fuentes antes de escribir, CAS dentro de la transacción, identidad nativa, autorización online, ámbito, pausa, cinco minutos de vigencia, protección de copias y saneamiento final permanecen. No se normalizan payloads ni se cambia el manifiesto aprobado. No hay nueva RPC, esquema, permiso, reenvío GPS ni reconstrucción de datos retirados.

## Evidencias locales

104/104 pruebas focalizadas: 81 del contrato legacy, 11 de sincronización revisada y 12 de salud. Las 100 pruebas anteriores permanecen intactas; build Android exit 0. Las nuevas regresiones cubren presupuesto temporal al reanudar, reaparición del original idéntico después de applied, evidencia cifrada retenida ausente y preferencias ya aplicadas sin repetir índices.

APK Preview con paquete `com.fenice.geofieldgps.preview`, firma compatible SHA-256 `10e76827e4cc3edba8aca683e38a5150e3be86bd35a3292b5bcc1d9d29164adb`; backend Preview sin cambios. APK SHA-256 `4daf92e34641ed896c2338ac888abd47e322e2475b584972d6fd80a91d80078a`. Fuente completa sin claves/configuración local SHA-256 `634b8c493685411fa8e5168c8d923f828cd73c8d5d94ee7f295654b572203855`.

Actualización compatible v30 → v31 sin desinstalar, con GPS pausado, después de verificar el estado blocked. Sesión, ambas colas, controles cifrados, estado/digest del lote y firstInstallTime iguales antes/después. La recuperación usa exclusivamente el manifiesto de disposición `b3808000-d462-48c0-a02a-131438edb91f`, huella `fd516debb7d8dcb2ac1a7e283f4ffccce285b109d2020fbec820a6733ddfeeef`, ligado exactamente al inventario original `8c6a32b3-49e9-4fd7-9c81-2b1b3bb060a9`.

No se repiten certificaciones GPS v28/v29 ni se amplía seguimiento. Los resultados físicos finales se registran por separado: esta corrección no afirma por sí sola que todo el lote esté saneado.
