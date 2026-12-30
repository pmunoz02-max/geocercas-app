> Actualización: contrato antirreintentos implementado y probado solo en local, sin custodia de originales. [Resultado y SQL definitivo](2026-12-29-gps-retirement-contract-local.md). El inventario inferior es evidencia del conjunto, no una retirada ejecutada ni un contrato remoto instalado.

# Fase 4 — preparación de retirada del piloto GPS 3B

## Decisión
GO para presentar el manifiesto exacto. NO-GO para borrar hoy: falta implementar y probar el contrato de solicitudes retiradas, además de la aprobación expresa del lote. No se ejecutó DELETE, INSERT, UPDATE, DDL ni ocultación remota; todas las consultas de esta tarea fueron BEGIN READ ONLY / ROLLBACK. No commit, push ni deploy.

Proyecto verificado: mujwsfhkocsuuahlrssn (Preview), ACTIVE_HEALTHY. Rama preview. Se reutilizan las certificaciones de privacidad y 4B, sin repetirlas. 3B y lifecycle_mode siguen deshabilitados; cero políticas y cero manifiestos de archivo. No se consultó Producción/main/DEMO.

## Identificación demostrada
Organización pruebatugeo: ea4f7ebc-651a-48b9-9ac3-b0bdbee1db9a. Tracker: 49715346-0f7b-4f81-9286-c27000263c0b.

17 posiciones exteriores, 17 recibos, 17 UUID de captura distintos; cero interiores y cero inconclusos en el conjunto. La ventana de RECEPCIÓN selecciona candidatos, no decide su legitimidad: capturas entre 15:45:59.806552Z y 16:02:17.686548Z; recibos entre 15:57:14.151931Z y 16:03:19.764882Z del 29/12/2026. Parte llegó atrasada; borrar por recorded_at o por organización/fecha sería incorrecto.

Prueba histórica: asignación ebd326a5-a827-4538-a03d-36e18b045463, versión ca834aa5-e6b8-472d-b0e9-619c8bafa480 observada 15:41:00.719981Z, vigente hasta 07/02/2027 y activa. Única asignación vigente del actor en esas capturas; la otra estaba inactiva, eliminada y vencida. Geocerca QuitoA 0504daca-3d69-4175-985d-179ed71a874b, versión a18af68f-dcda-4d7d-8aba-980d10f9c548 del 11/12/2026, activa, geometría igual a la actual. Usa MultiPolygon; lat/lng de centro nulos y sin propiedades circle, por lo que su evaluación real es poligonal. Los 17 puntos quedan fuera tanto de esa versión como del evaluador actual. El hash de contexto del estado 3B coincide con esa geometría, asignación y parámetros. No se infiere legitimidad por nombres o semejanza espacial.

## Dependencias e impacto propuesto
| Elemento | Ahora | Retirada propuesta |
|---|---:|---|
| tracker_positions del piloto | 17 | 17 salen de la fuente operacional, previa custodia autorizada |
| receipts del piloto | 17 | 17 paquetes originales en custodia privada + 17 marcas permanentes; ninguna FK huérfana |
| Eventos con UUID causal | 0 | Ninguna eliminación |
| cursor_state del actor | 1 | Retirar solo fila con huella exacta |
| fence_state QuitoA | 1 | Retirar solo fila con huella exacta; sin inventar ENTER/EXIT |
| Copias del piloto en positions/latest/logs/locations | 0 | Ninguna eliminación |
| Cobertura derivada 29/12 del actor | 1 fila virtual | Desaparece al retirar su fuente; no borrar una vista |
| Otras posiciones canónicas | 32418 | Conservación íntegra |
| positions legacy del mismo actor (febrero) | 5 | Conservación íntegra |
| tracker_latest legacy del mismo actor (febrero) | 1 | Conservación íntegra |

El cursor y fence_state señalan 16:02:17.686548Z, última posición 49b4c1a3-bc6b-497f-9442-33250239c8cb. No hay posiciones canónicas ajenas al piloto de este actor: no existe una última posición canónica que reconstruir. La cobertura virtual actual contiene 17 puntos y 0.272 horas observadas; no son horas trabajadas certificadas. El lector 4B dejaría de devolver un punto para ese actor hasta otra captura válida.

El mapa tiene fallback legacy: puede mostrar la marca del 28/02/2026. No retirarla ni presentarla como reciente; conservar fecha y procedencia. Reabrir/refrescar las vistas tras la operación, sin borrar IndexedDB ni colas Android. No se conocen copias materiales adicionales causadas por estos UUID; una coincidencia temporal/espacial nunca se autoriza como borrado.

## UUID exactos
Orden por recepción, no por hora de captura. El manifiesto JSON incluye también UUID de cliente, clave idempotente y huellas de filas/payload para cada par.

| Posición | Recibo |
|---|---|
| 2480d8a6-b837-44b3-8114-6f02de236de8 | 99133a78-f901-4bfd-b48c-9b1af586bc8d |
| 9425bcfc-b924-4196-b5bd-c7ed361b7f16 | b4ff01d3-4572-444f-b4a3-95a0cf2cf5d6 |
| 9c7a110d-ffff-4171-a042-9a532f49c90b | b7a52d41-00e0-4c1d-878c-7577f64ed953 |
| fc54ae76-3208-46e1-97f8-6b01ac26e1c8 | 39a79a0d-d28e-4818-8210-af0580689452 |
| 4d65684e-5968-462e-8395-fe3bf512eef1 | e7a0279d-17c5-4453-9025-352f827d7811 |
| 13e91dbb-f0c0-42de-b456-d469e35c77b0 | 66ac58e6-e69e-46da-9714-2498864de39d |
| dc634ed8-dafb-446f-89db-758fb0cd4a7b | 12e6a465-7c24-4557-88d5-854155f9787d |
| 9c3e465e-b5d2-44cd-a23c-c14420a22254 | 9b66e20f-94ae-4ba4-98e6-5d56172fb668 |
| 1155f3eb-ad48-4c88-9b27-f9cdc961dc78 | f6b01fb8-3e69-4632-aa07-b2b44839da1a |
| d329f325-2450-4a04-a245-bb70948d7094 | 321230d2-d054-4628-b3e5-6e9cb52d6b16 |
| fcd0d1cd-0c10-4e07-910a-a0aa02d544b3 | 29cd0dde-1c6e-42a3-b83e-9d58f89891a9 |
| edd62f2d-024f-49a3-92d6-d4ab9535cbbd | 4f542fd0-cee7-4659-8927-85f26cb179ec |
| 9733ec75-8788-41f8-a22a-ddb95acfd090 | e883b104-8118-4e1d-9168-d19d97842d50 |
| 4937994e-8f1d-45b9-9f0e-a1e0c0d5306e | 81f677c0-c623-45b6-9383-8e06ad7577d9 |
| 9ae6daef-b211-475d-bf94-c1f9083580d7 | 024e3cdb-6850-444f-93c3-0edf7fa8e735 |
| 49b4c1a3-bc6b-497f-9442-33250239c8cb | efdb42f3-7543-489c-aac1-ee8003bd019c |
| 7b37c34c-945d-4f0e-8f43-d4cd2653c955 | f687d05c-4d9f-4183-b65f-5f5b524d8dd7 |

## Archivos
- [Manifiesto con huellas, claves y filas a conservar](../verification/GPS_PILOT_RETIREMENT_MANIFEST.json).
- [SQL exacto de retirada, bloqueado por prerrequisitos](../sql-proposals/GPS_PILOT_RETIREMENT_EXECUTION_BLOCKED.sql).
- [Contrato pendiente y recuperación segura](../sql-proposals/GPS_PILOT_RETIREMENT_CONTRACT.md).
- [Clasificación READ ONLY ejecutada](../../supabase/verification/gps_pilot_retirement_classification_readonly.sql).

## Cierre de Fase 4
La protección y la estructura 4B permanecen certificadas. Este documento prepara la decisión sobre el piloto; no declara realizada su retirada ni cerrados los consumidores 4B todavía pendientes. Para retirar: implementar solo el contrato mínimo indicado, comprobar reintento/atomicidad con datos sintéticos y presentar el paquete definitivo para aprobación. No abrir otra auditoría general. Sin esos prerrequisitos, el SQL aborta antes de copiar o borrar.
