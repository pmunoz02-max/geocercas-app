# Observador — preservación y recuperación local

4 de diciembre de 2026. Implementado y probado localmente después del piloto autenticado de tres lecturas. No se repitió ese login ni se ejecutaron nuevas consultas a Preview para validar esta entrega.

## Comportamiento

El receptor local crea un journal exclusivo junto al informe, con sufijo `.journal.jsonl`. Guarda inicio, cada muestra y cierre en orden. Cada append espera escritura y fsync antes de actualizar el contador visible o continuar el bucle. La línea incluye secuencia, hash del evento anterior y SHA256 del evento actual. No acepta muestras fuera de orden, más de tres, campos inesperados o cadenas de error arbitrarias. Solo guarda diagnóstico saneado: nunca contraseña, access/refresh token o mensajes internos de servidor.

Al terminar se cierra el journal y se verifica su cadena antes de escribir el informe final. Este incorpora nombre y SHA256 del journal. Cualquier error de persistencia evita anunciar un informe final correcto y libera la credencial. Un cierre incompleto no se transforma en éxito solo porque el archivo exista. No se permite sobrescribir el journal existente.

`scripts/automation-observer-recover.mjs` reconstruye una vista local en un archivo nuevo, sin red, credenciales ni reanudación del piloto. Nunca modifica, recorta o repara el journal original. Un fragmento final sin salto de línea se preserva en origen y se excluye del prefijo reconstruido; incluso una secuencia UTF8 cortada en ese fragmento no impide recuperar las líneas anteriores válidas. Una línea completa corrupta, hash distinto, secuencia alterada o evento tras cierre producen error; no se saltan para fabricar un resultado válido.

```powershell
node scripts/automation-observer-recover.mjs <journal.jsonl> <salida-nueva.json> [sha256-externo-conocido]
```

Sin ancla externa devuelve `chain_consistent=true` y `external_anchor_checked=false`, no autenticidad independiente. La cadena sola no protege contra alguien capaz de reescribir todo el archivo y recalcular sus hashes. El ancla opcional compara el SHA256 de todos los bytes originales. Los límites son256 KiB totales y16 KiB por línea. Los eventos se validan antes de incluirlos en el resultado.

`complete=true` requiere evento final completo, las muestras esperadas y ausencia de cola truncada. Completo significa que terminó el recorrido previsto; las lecturas fallidas siguen visibles y no se convierten en saludables. Sin cierre o con cola truncada se marca incompleto; jamás se vuelven a mandar peticiones para rellenar huecos. Recuperar una muestra con error acredita preservación de esa muestra, no éxito del diagnóstico remoto.

## Evidencia

50 pruebas satisfactorias en cuatro archivos: journal nuevo, HTTP local integrado, credencial y observador. Incluyen escritura por muestra, cierre, interrupción real de proceso hijo, alteración de datos, reordenamiento, cola truncada/UTF8 parcial, ancla externa, payload con campo secreto rechazado y no sobrescritura. Pruebas de HTTP/credenciales usan transporte y JWT sintéticos.

Ensayo adicional reproducible guardado solo en outputs: proceso hijo creado para prueba, una muestra de error sintética sincronizada y terminación forzada del propio hijo. CLI recuperó una muestra, `complete=false`, cero cola truncada y cero peticiones de red. No se terminó Chrome, el observador anterior ni otro proceso del usuario.

- `GEOFIELD_OBSERVER_INTERRUPTED_20261204.journal.jsonl`: SHA256 `e58b17f44061081ad81f84710232ed91292d16e24db33cc47f0d5cf35edde854`.
- `GEOFIELD_OBSERVER_RECOVERED_20261204.json`: SHA256 `3380365d1bbfac38a1c435278c5d520f68bdf2dc5388be5fe3937da882d7948d`.

El piloto remoto anterior, SHA256 f59a10…, pertenece a la versión previa sin journal incremental. No se atribuye esta nueva protección retroactivamente a aquel informe. Integración nueva probada localmente; un segundo piloto remoto completo queda separado si se requiere.

## Límites operativos

Fsync y recuperación tras matar un proceso no certifican resistencia a pérdida de energía, fallo del disco, pérdida del equipo o escritura remota redundante. No hay copia en otro host, servicio permanente, detector externo de ausencia o avisos. No se almacena una credencial que permita reiniciar automáticamente: para otro piloto se requiere otra autenticación del usuario. El siguiente pendiente de observabilidad es detectar que el observador dejó de reportar desde un supervisor independiente, con entorno y canal de aviso autorizados.
