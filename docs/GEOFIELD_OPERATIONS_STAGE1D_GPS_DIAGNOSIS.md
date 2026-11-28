# Diagnóstico GPS posterior al piloto 1D

Fecha: 2026-11-28. Solo Preview; sin cambios de datos, asignaciones, geocercas o seguimiento.

- TECNO CH7n, aplicación Preview v22; servicio GPS foreground activo.
- Ambas bases SQLite quick_check=ok. Cola principal: 24.501 filas, 19.197 pendientes con ID estable; segunda cola: cero filas.
- Log nativo: respuestas HTTP 2xx sin stored=true, repetidas entre 01:51 y 01:54 hora local. Confirma comunicación, no almacenamiento.
- Contrato Android exige ok=true y stored=true; preserva y reintenta otros resultados.
- Endpoint Preview send-position devuelve 200/stored=false cuando no hay asignación activa, no hay geocerca activa o el punto queda fuera de la geocerca asignada.
- La identidad del piloto tiene una asignación elegible hasta 2026-12-10 para geocerca B, activa y con polígono. Otras dos asignaciones están eliminadas.
- Última recepción consultada en tracker_positions de esta identidad: 2026-11-05T16:36:19.667Z. El endpoint no fue modificado por Operations (último commit del archivo: a485122, 2026-11-20).

Hipótesis principal: puntos fuera de B; falta confirmar el reason real de respuesta y pertenencia espacial de los puntos. No afirmar fallo de red, corrupción, ni regresión causada por Operations. No marcar posiciones como enviadas sin persistencia, no vaciar cola y no ampliar geocercas para forzar aceptación.

Siguiente comprobación: confirmar con el usuario si el teléfono está dentro de B. Si no, la prueba GPS debe realizarse en una ubicación/geocerca de prueba apropiada; cualquier cambio de asignación o geocerca deberá ser concreto y autorizado. La persistencia offline de Operations tras reapertura sigue pendiente de su prueba física independiente.

## Comparación espacial local — causa identificada

El usuario confirma que está dentro de B. La comparación de dos muestras leídas con SQLite OPEN_READONLY, realizada exclusivamente en el ordenador contra los campos GeoJSON usados por el endpoint, confirma:

| Muestra | Captura UTC | Dentro de B | Intentos |
|---|---|---|---:|
| Pendiente más antiguo, fila 6294 | 2026-11-05T16:34:06.646Z | No | 785 |
| Pendiente más reciente, fila 25517 | 2026-11-28T07:00:34.942Z | Sí | 0 |

Ambas muestras corresponden a la identidad y organización del piloto. El bucle processPendingPositions selecciona por id ascendente entre los elegibles; ante una falta de stored=true programa reintento y hace break. El gran volumen de posiciones antiguas rechazadas por geocerca retrasa las actuales; no afirmar que una única fila bloquea siempre, porque next_retry_at permite omitirla durante su backoff. El registro más reciente sí cumple la comparación espacial y todavía no se ha intentado.

No se cambia B ni la asignación. No se borran registros ni se marcan como enviados. La revisión automática rechazó exportar el polígono al dispositivo; se utilizó su alternativa indicada de cálculo local. Solo una sonda sin geometrías se copió al teléfono y se retiró tras leer las muestras. Las coordenadas de las muestras quedan en work privado y no se incluyen en el informe.

Corrección a preparar: evitar que rechazos de política de puntos históricos agoten el drenaje de capturas actuales; conservar pendientes originales y respuestas no confirmadas. Requiere prueba de equidad, límites de peticiones/backoff, identidad y no confirmación de stored=false. Cualquier APK nueva se presentará para autorización de actualización sin desinstalar antes de instalar. No se ha modificado ni instalado código durante este diagnóstico.
