## Cierre de instalación GPS y 4B — GO Preview (2026-12-29)

Protección instalada: ocho stores y recibos, 8/8 comprobaciones remotas del guard y 8/8 de 4B. 56/56 SQL del guard, 28/28 compatibilidad local, 74/74 pruebas afectadas y build exit 0. Conteos/huellas históricos idénticos. Código e8bc451eff23648de8a5ee107eeb9c58b4a9db0e publicado solo preview; Vercel dpl_4hqWkZ7BUv6h5d6sP64DGZfSJag6 Ready y alias/SHA verificados. Edge send_position v186 activo, sin escritor privilegiado independiente. **3B OFF, retención y archivo sin activar, piloto conservado.** [Informe](changes/2026-12-29-gps-privacy-4b-preview-install.md). La siguiente integración consumidora de 4B queda fuera de este cierre.

## Protección GPS implementada en local — 2026-12-29

Guard transaccional común y permisos preparados para todas las vías inventariadas, con personas restringidas y flotas bajo autorización explícita de servidor. **53/53 SQL locales, 74/74 pruebas afectadas y build exit 0. No instalado ni publicado. 3B permanece OFF; NO-GO de reactivación.** Sin SQL remoto ni borrados. [Informe](changes/2026-12-29-gps-privacy-guard-local.md), [SQL/impacto/recuperación](GPS_PRIVACY_GUARD_INSTALL_ROLLBACK.md), [retirada propuesta del piloto](GPS_PILOT_EXTERIOR_RETIREMENT_PROPOSAL.md).

# Regla permanente de privacidad GPS — Personas y flotas

## Regla obligatoria
**Modalidad por defecto: restringida.**

- **PERSONAS:** solo persistir posiciones dentro de geocercas activas, asignadas al actor y vigentes. Estar autenticado, tener la app encendida o una configuración full_route de organización no autoriza seguimiento exterior de personas.
- **FLOTAS:** seguimiento exterior solo con modalidad explícitamente autorizada y verificable en el servidor para el activo/dispositivo y la organización correspondientes. Una autorización no se hereda por nombre, rol tracker, plan comercial o perfil de cálculo.
- Si falta clasificación, autorización, vigencia o evidencia verificable, aplicar la modalidad restringida. El cuerpo de la solicitud nunca decide persona/flota ni amplía permisos.
- La protección es de servidor/base de datos. Ocultar el marcador, desactivar un botón o filtrar solo en Android no es cumplimiento.

La regla no autoriza borrar posiciones ya existentes. Los datos del piloto se conservan mientras el usuario no apruebe su tratamiento. No reactivar3B hasta implementar el guard transaccional común y resolver los caminos alternativos de escritura.

## Antecedente remoto previo a la instalación — 2026-12-29
Preview exacto mujwsfhkocsuuahlrssn, consulta BEGIN READ ONLY/ROLLBACK a20:47:15Z: enabled_orgs=0. La política del org piloto conserva capture_mode=full_route pero enabled=false. El despliegue previo cerró el flag API en false;4A no lo modifica.

El receptor3A protege su INSERT normal mediante asignación/geocerca vigente e interioridad. **Eso no acredita aún una garantía universal:** la política RLS tp_insert_own de tracker_positions solo comprueba auth.uid()=user_id. Una escritura directa autorizada por ese camino no exige interioridad; service_role y otras RPC requieren la misma protección de base. Tampoco org_policy.capture_mode o tracker_policy.profile='fleet' constituyen consentimiento exterior individual.

Por tanto: regla incorporada como requisito permanente; **NO-GO de reactivación3B y de declarar protección universal instalada**. No se ejecutó corrección remota ni se cambiaron permisos en esta tarea.

## Marcador exterior del piloto
Chrome, sesión administrativa existente, org pruebatugeo: el marcador del tracker correspondiente muestra29/12/2026,11:02:17,estado offline. Su último punto canónico es49b4c1a3-bc6b-497f-9442-33250239c8cb,UUID de cliente c8097cda-a19a-4321-ad4c-a553c70cddcb,recorded_at2026-12-29T16:02:17.686548Z,recibo efdb42f3-7543-489c-aac1-ee8003bd019c recibido16:02:49.691954Z. La relación posición/recibo/org/actor coincide con el piloto3B y la evaluación de QuitoA da inside=false.

Es la representación de una posición histórica conservada del piloto, no evidencia de nueva persistencia exterior con3B apagada. La pantalla contiene también otro marcador antiguo de febrero2026: no se atribuyen todos los marcadores exteriores a3B. No se borró, archivó ni ocultó ningún punto. No se publican coordenadas precisas en esta documentación.

## Cambios necesarios para garantizar la regla
1. **Identidad de modalidad en servidor:** registro verificable por org/actor/dispositivo/activo, persona por defecto. Las personas nunca pueden adoptar full_route por una preferencia de org. Clasificación flota vinculada a un activo real, no a un nombre o coordenada parecida.
2. **Autorización exterior explícita:** decisión auditada por actor autorizado con propósito,ámbito temporal,activo/dispositivo y referencia al consentimiento/autorización correspondiente; revocable. Ni un plan de pago ni el perfil fleet de reglas geográficas equivalen a esa decisión. No crear autorizaciones retroactivas para convertir el piloto de una persona en seguimiento de flota.
3. **Guard transaccional común:** comprobar org activa,membresía/runtime y modalidad,revocación y geometría/asignación antes de guardar posición o raw_payload con coordenadas. Personas: interioridad y asignación activas/vigentes verificables; capturas offline deben tener evidencia temporal suficiente,no reconstruida por similitud. Si no puede verificarse,se rechaza sin confirmar persistencia y se conserva el pendiente local; no se sustituye la fecha original.
4. **Cerrar vías de elusión:** revisar y sustituir la escritura directa RLS permisiva,canalizar RPC/Edge/service_role por la misma autoridad y añadir protección de INSERT/UPDATE de coordenadas a nivel de base para escritores normales. Postgres propietario sigue siendo poder de mantenimiento; no prometer impedir que un superusuario altere sus propios controles. No retirar permisos legítimos de lectura ni ampliar grants para resolverlo.
5. **3B conservadora:** nueva migración independiente debe cambiar el default futuro a inside_only y exigir autorización de flota por activo antes de cualquier full_route; no modificar silenciosamente la migración ya instalada ni habilitar la fila del piloto. El guard común debe ejecutarse antes de cualquier almacenamiento de coordenadas,independientemente del flag API o del camino de entrada.
6. **Atomicidad y revocación:** usar el orden de locks existente y lecturas coherentes para que una revocación/asignación inactiva no sea omitida por una escritura concurrente. Una repetición puede reconocer el recibo original autorizado sin crear nueva posición; no convertir el recibo de un piloto en autorización de capturas exteriores futuras.
7. **Respuestas y pruebas focalizadas:** stored:false/rechazo explícito sin nuevas coordenadas en recibos,logs o tablas auxiliares; sin HTTP200 interpretado como guardado. Casos persona dentro/fuera,activa/inactiva/vencida,modo ausente,flota autorizada/no autorizada/revocada,mismo UUID y escritores directos/RPC. Preservar UUID,tiempos y evidencias existentes; no repetir toda la certificación3A/3B.

Este es el bloque de seguridad a implementar antes de reactivar ingesta exterior; no forma parte del SQL de conservación4B. Su migración debe incluir precondiciones y parada conservadora: nunca restaurar una política permisiva como rollback automático.

## Independencia de4A
4A solo coordina SELECTs existentes en curso con igual sesión/org/parámetros. No cambia emisores,almacenamiento,asignaciones,geometrías,RLS,consentimiento ni modo GPS. Mantiene la visualización de puntos históricos autorizados. Puede publicarse con3B apagada; **su publicación no corrige ni acepta la brecha de inserción directa**.
