# Fase 6B: instalación física v30 y clasificación legacy en Preview

## Resultado

**GO instalación, inventario no destructivo y conservación. NO-GO para afirmar verificación histórica independiente, retirar datos o cerrar la privacidad legacy/Fase 6.**

Android Preview actualizado por sustitución de v29 a v30, sin desinstalar. Paquete `com.fenice.geofieldgps.preview`, versión `1.13-preview-legacy-review`, certificado SHA-256 `10e76827e4cc3edba8aca683e38a5150e3be86bd35a3292b5bcc1d9d29164adb` compatible con el APK v29 instalado. `firstInstallTime` conservado. APK SHA-256 `afc1860f404c008bb1d9684fcfdf0871072071335d2fd7c7c417bcbd4c0cd71f`. Los recursos compilados contienen el endpoint GPS de `preview.tugeocercas.com` y el host permitido `mujwsfhkocsuuahlrssn.supabase.co`. No se accedió a Producción ni a otros paquetes.

## Cantidades reales y recomendación

| Conjunto | Cantidad | Diagnóstico | Disposición recomendada ahora |
| --- | ---: | --- | --- |
| Pendientes históricos v5, sent=false | 2.651 | UNVERIFIABLE | HOLD: sin borrado, importación o reenvío. |
| Marcas antiguas v5, sent=true | 1.664 | UNVERIFIABLE; no son recibos | HOLD. No reinterpretarlas como confirmadas. |
| Copia propia en last_sent_position | 1 | UNVERIFIABLE | HOLD; incluida como copia física separada. |
| Total de copias físicas inventariadas del ámbito | 4.316 | Todas UNVERIFIABLE | Todas HOLD, ninguna aprobada. |
| Cola nueva cifrada | 10 confirmados | Metadatos de confirmación existentes conservados | Fuera del manifiesto legacy; no modificar. |

Fuentes del ámbito: SQLite v5 4.315 filas y preferencias 1 copia. No se fusionan por parecido ni se igualan copias físicas a capturas lógicas. El inventario no emitió referencias v2 o de otras preferencias para este ámbito; no equivale a vaciar esos archivos ni a inventariar datos ajenos. Problemas de cobertura reportados por el lector: ninguno dentro del conjunto controlado.

## Evidencia y límite material

Las 2.651 filas tienen identidad concordante entre los campos examinados y UUID de metadatos. **Cero contienen un UUID original de petición verificable en el payload examinado.** El UUID de metadatos no se promueve a identidad original. Ninguna prueba independiente histórica está adjunta: cero recibos originales/autorizaciones históricas verificadas para este conjunto.

Por ello UNVERIFIABLE es el resultado correcto; no se afirma que sean exteriores, ilegítimas, ya persistidas o ausentes del servidor. La concordancia de identidad es control de ámbito, no autorización territorial retrospectiva. No se reenviaron capturas para provocar duplicate ni se usaron sent/last_sent/estado HTTP genérico como evidencia. Las diez confirmaciones nuevas mantienen su certificación anterior; no se hizo una nueva consulta remota de persistencia en este paso.

La petición de clasificación con evidencia independiente no puede darse por completada positivamente: v30 carece de un lector universal de evidencia histórica y, además, falta el identificador original en todas las filas primarias. Un lector por UUID de metadatos, por sí solo, tampoco resolvería la procedencia. Cualquier ampliación requiere un contrato separado de evidencia no espacial y autorización; no se suple con SQL remoto, credenciales artificiales o reconstrucción del payload.

## Manifiesto exacto

- Identificador: `8c6a32b3-49e9-4fd7-9c81-2b1b3bb060a9`.
- Huella de metadatos original: `e676db2df37b186ec68c73b326a03c74da423f2031d08f6238c7fe6291e76930`.
- Estado del diario: proposed; 4.316 acciones HOLD; cero aprobaciones o ejecuciones.
- Archivo local: `outputs/GEOFIELD_V30_EXACT_METADATA_MANIFEST.json` en el workspace.
- SHA-256 del archivo de metadatos serializado: `d19193b99ae362579e02e70d3b6d179a0b27b533b44f877a22d88725a2c88ac1`. Difiere legítimamente de la huella del contrato por formato/envoltura JSON; ambas funciones están identificadas.

El lector independiente de metadatos verificó la huella de los fragmentos originales del diario y la lista permitida de campos antes de exportarlos. No extrajo bases, preferencias, WAL, payloads, coordenadas, secretos o el archivo cifrado de controles privados. El manifiesto contiene identificadores mínimos y metadatos, no evidencia espacial. La preparación creó únicamente el diario y los controles cifrados separados.

## Integridad antes/después

Actualización y clasificación comparadas por separado: archivos originales legacy/preferencias y campos originales seleccionados iguales; conteos históricos iguales; los diez UUID nuevos, estados, revisiones, intentos y metadatos de recibo iguales. Los hashes se calcularon dentro del dispositivo y se usaron en memoria para comparar: el resultado permanente registra igualdad, no un nuevo índice de hashes de payloads.

No se afirma una comparación byte a byte del cifrado de la cola nueva: para ella se compararon sus metadatos y se verificó que el inventario/disposición no la consume. No se eliminaron ni alteraron registros para probar integridad. Pausa GPS verdadera antes y después y ningún servicio de Preview ejecutándose. Ningún botón de propuesta, aprobación, aplicación o sincronización fue pulsado.

El primer intento de automatización encontró los botones en mayúsculas de Android y se detuvo sin clasificar. Se corrigió únicamente la selección del control de prueba (comparación de etiqueta sin distinción de mayúsculas); no se modificó el APK ni se reinstaló de nuevo. Después se pulsó Clasificar una sola vez y se obtuvo el manifiesto.

## Siguiente decisión

Mantener los 2.651 y sus copias en HOLD mientras se decide si existe evidencia histórica independiente adicional. No fabricar UUID originales ni inferir territorialidad con las geocercas actuales. Si tras revisión no puede acreditarse base de conservación, presentar una propuesta exacta de minimización por privacidad vinculada a este inventario actualizado y obtener aprobación explícita; no tratarla como exclusión territorial probada. Capturas que llegaran a acreditarse legítimas deberán conservarse cifradas y no enviables mediante el contrato antes de cualquier saneamiento aprobado.

Sin SQL remoto, cambios de código funcional, commit, push, deploy, Producción, main o DEMO. 3B, retención y archivo automático permanecen apagados; no se modificó su configuración. No se repiten las 100 pruebas locales ya acreditadas. Este piloto no ejecutó saneamiento real ni lo certifica.

## Cierre autorizado posterior

El lote específico fue retirado y saneado tras aprobación explícita; cero referencias restantes y diez confirmados conservados. Las categorías no verificables no se reinterpretaron como recibos. [Cierre, recuperación v31 y límites](2027-01-01-evolution-phase6-authorized-legacy-close.md). Este antecedente no autoriza nuevas disposiciones ni reutilizar el lote para otras fuentes.
