# Evolution Fase 6 — cierre GO en Preview

Fecha del informe: 2027-01-01T05:02:33.044525+00:00 (UTC). Alcance: GeoField Preview, móvil de prueba y lote local autorizado; proyecto de referencia `mujwsfhkocsuuahlrssn`. Sin SQL remoto, modificaciones de datos del servidor, Producción, main, DEMO o Google Play.

## Resultado final

**GO para cerrar la Fase 6 dentro del alcance acreditado.** Se ejecutó la disposición explícita del lote y su saneamiento; la falta de evidencia histórica no se convirtió en una confirmación ni en exclusión territorial ficticia. Es minimización local autorizada por el usuario.

| Conjunto autorizado | Antes | Referencias restantes |
| --- | ---: | ---: |
| Históricos pendientes | 2.651 | 0 |
| Marcas antiguas sent | 1.664 | 0 |
| Copia auxiliar propia last_sent_position | 1 | 0 |
| Total del manifiesto | 4.316 | 0 |
| Cola nueva confirmada, protegida | 10 | 10, sin cambios |

El diario nativo terminó en completed con 4.316 pasos sanitized. La verificación posterior encontró cero referencias del ámbito aprobado en las fuentes controladas, incluida v2 y la copia auxiliar. No se eliminaron datos de otras organizaciones; sus archivos/campos protegidos se conservaron. Cero no significa vaciar globalmente los almacenes de otros ámbitos.

## Autorización, identidad y manifiesto

Inventario original: `8c6a32b3-49e9-4fd7-9c81-2b1b3bb060a9`, huella de metadatos `e676db2df37b186ec68c73b326a03c74da423f2031d08f6238c7fe6291e76930`. Disposición: `b3808000-d462-48c0-a02a-131438edb91f`, huella `fd516debb7d8dcb2ac1a7e283f4ffccce285b109d2020fbec820a6733ddfeeef`.

Se comparó la lista completa: mismos localizadores, ámbito, UUID de metadatos, revisiones, generaciones y controles originales; únicamente cambió HOLD a ERASE_LOCAL. La propuesta no alteró originales. La aplicación acreditó al actor online y verificó el contenido de todas las fuentes contra sus controles cifrados antes del primer cambio. Las recuperaciones conservaron ese mismo lote y sus controles; no reconstruyeron una instantánea nueva para eludir discrepancias.

La aprobación registrada fue PRIVACY_MINIMIZATION_AFTER_REVIEW. Las categorías originales UNVERIFIABLE y la ausencia de UUID originales verificables se mantienen en la auditoría: no se inventaron recibos ni se retiraron posiciones del servidor. Cada recuperación obtuvo nueva evidencia de actor dentro de la ventana original de cinco minutos, sin ampliar permisos o vigencia.

## Incidencia material corregida durante la ejecución

v30 alcanzó 1.659 pasos aplicados y se bloqueó; la recuperación volvió a recorrer pasos ya aplicados y solo avanzó hasta 1.711. Se corrigió exclusivamente la recuperación: omitir applied/sanitized solo después de comprobar ausencia real y conservación cifrada cuando corresponda; un original reaparecido bloquea el lote. Se mantuvieron autenticación, CAS, aislamiento, manifiesto y vigencia.

v31 pasó 104/104 pruebas (81 legacy, 11 sincronización revisada, 12 salud), conservando las 100 anteriores sin alterar sus líneas. Build Android exit 0. Actualización por sustitución con la misma firma, paquete y backend Preview; firstInstallTime, sesión, colas, diario y controles cifrados conservados. La recuperación v31 avanzó a 3.394 aplicados; una nueva validación nativa permitió terminar el remanente y sanear los 4.316 pasos. No hubo reenvíos GPS ni importaciones.

[Cambio y regresiones](2027-01-01-evolution-phase6b-legacy-recovery-v31.md). Fuente de la corrección registrada en commit `8f5640ad7ceead8ec7c8c3ee7d83f78cd56f6f62`, solo preview.

## Integridad, sesión y saneamiento

- Diez confirmados: mismos UUID, revisiones, estados, intentos y metadatos de recibo que en v29. El almacenamiento cifrado permaneció idéntico en la actualización y las recuperaciones comprobadas; no se eliminaron sus claves.
- Campos originales de identidad/época y otras preferencias GPS conservados. La sesión nativa terminó válida: consulta de salud HTTP 200 con actor, sujeto y organización correctos. Sin extraer credenciales.
- SQLite: secure_delete, checkpoint TRUNCATE, VACUUM e integrity_check; resultado ok, sin WAL/journal no vacíos pendientes. No se borraron sidecars manualmente.
- Preferencias: last_sent_position vacío, sin .bak residual de las fuentes verificadas; otras claves/entradas conservadas.
- Auditoría privada sin coordenadas, payloads o huellas espaciales permanentes. El control de ejecución del lote fue retirado por la aplicación y el del inventario previo se retiró únicamente después de acreditar que sus mismas 4.316 referencias estaban saneadas. Se conserva el diario de decisiones y metadatos.
- Reinicio del proceso mediante la pantalla de revisión, sin iniciar GPS: cero referencias reaparecidas y los diez confirmados intactos. Gate legacy_frozen=true, applying=false; GPS pausado y servicio detenido. Al finalizar, la aplicación quedó cerrada forzosamente, sin reanudar tracking.

No se extrajeron coordenadas ni se copiaron bases, XML, WAL, payloads o controles cifrados al ordenador. Los lectores auxiliares emiten solo metadatos/resultados de comprobación. Un primer lector auxiliar de contenido terminó sin completar; no se usó para autorizar cambios. La autoridad efectiva fueron las comprobaciones nativas con la instantánea original conservada, la sesión real y el manifiesto exacto.

## Alcance de cierre y riesgos residuales aceptados

Se reutilizan las certificaciones de servicio/permisos/conectividad, interior, exterior excluido, offline autorizado, vencimiento y recibos de los pilotos v28/v29. Esta entrega cierra la disposición legacy local pendiente y su recuperación; no repite esas certificaciones.

Saneamiento lógico del almacenamiento controlado, sin prometer sobreescritura física de flash ni eliminación de copias externas no inventariadas. No certifica clientes antiguos instalados fuera del procedimiento, pérdida total de estado, reboot físico o todas las futuras versiones. El bloqueo de reimportación se acredita con el gate obligatorio, las regresiones y el reinicio real del proceso; no se inventa un contrato remoto para UUID originales inexistentes.

Permiso de ubicación en segundo plano y métricas independientes no acreditadas conservan sus límites documentados; no se promete seguimiento continuo, actividad laboral, consumo medido o eventos no observados. 3B, retención y archivo automático permanecen apagados; no se modificó su configuración. Esta eliminación explícita no activa retención ni archivo automáticos.

La Fase 7 queda como siguiente etapa del plan maestro: diagnóstico acotado del desmantelamiento legacy del servidor y sus dependencias, sin ejecutar retiradas, migraciones o reparaciones en este cierre.

## Evidencias y publicación

Artefactos locales: GEOFIELD_PHASE6_FINAL_PHONE_VERIFICATION.json, GEOFIELD_V30_AUTHORIZED_DISPOSITION_RESULT.json y GEOFIELD_V31_RECOVERY_INSTALL_RESULT.json. No se publican manifiestos completos de identificadores ni datos del teléfono en Git.

APK v31 SHA-256 `4daf92e34641ed896c2338ac888abd47e322e2475b584972d6fd80a91d80078a`; certificado `10e76827e4cc3edba8aca683e38a5150e3be86bd35a3292b5bcc1d9d29164adb`; fuente completa SHA-256 `634b8c493685411fa8e5168c8d923f828cd73c8d5d94ee7f295654b572203855`. Paquete `com.fenice.geofieldgps.preview`. Fuentes revisables en ../android-patches/phase6b-legacy-v31/; archivo completo entregado localmente sin configuración o claves.

Publicación autorizada exclusivamente en origin/preview. La correspondencia final del SHA y Vercel Ready/alias se registra en GEOFIELD_PHASE6_PREVIEW_DEPLOYMENT_RESULT.json al verificar el despliegue. Sin Promote to Production.
