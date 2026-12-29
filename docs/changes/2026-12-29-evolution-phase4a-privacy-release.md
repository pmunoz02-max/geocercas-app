# Privacidad GPS y publicación independiente4A

## Decisión
**GO para publicar4A en Preview**,independiente de la brecha de escritura:los únicos cambios funcionales son SELECTs coordinados,sin alterar ingesta,consentimiento,RLS,modo de captura o datos históricos. Se reutilizan54/54 pruebas afectadas y build exit0 del árbol4A sin cambios funcionales posteriores. No se repiten pruebas ya certificadas.

**NO-GO para reactivar3B o declarar instalada la garantía universal personas/flotas.** Se incorpora [regla permanente y bloque necesario](../GPS_PRIVACY_PERSONS_FLEETS.md). La inspección Preview READ ONLY encontró tp_insert_own,que no exige geocerca;capture_mode por organización y profile fleet no son autorización exterior individual. No se corrige silenciosamente con4A ni mediante borrado de los puntos del piloto.

## Evidencia nueva acotada
Proyecto mujwsfhkocsuuahlrssn ACTIVE_HEALTHY;consulta READ ONLY20:47:15Z:enabled_orgs=0. Chrome muestra29/12/2026,11:02:17 en el marcador del tracker del piloto,estado offline. Coincide con recorded_at16:02:17.686548Z y recibo3B de la posición49b4c1a3-bc6b-497f-9442-33250239c8cb. Está fuera de QuitoA y pertenece a la ventana del piloto. La consulta de últimas posiciones no muestra una nueva recepción posterior para ese actor;no es prueba global de todos los actores/fuentes.

Sin modificar datos remotos,se conserva el marcador histórico como pidió el usuario. No se infiere posición actual ni servicio activo desde una marca vieja. El resto de marcadores puede tener otras fuentes/fechas y no se etiqueta todo como piloto3B.

## Entregables
- 4A:lector compartido de consultas en curso,integración con trackerApi/TrackerDashboard y regresiones focalizadas;sin caché persistente y sin nuevas consultas privilegiadas.
- /docs:regla permanente,diagnóstico real,runbook3B bloqueado y separación de conservación por plan respecto de autorización GPS.
- [SQL definitivo local Fase4,impacto y rollback](../EVOLUTION_GPS_PHASE4_SQL_REVIEW.md):27/27 comprobaciones locales,ninguna instalación remota. Archivos SQL y arnés se conservan fuera del commit4A para revisión;no se aplican al publicar la UI.

La publicación4A no habilita3B ni retención. No cambios de API GPS,SQL remoto de modificación,Producción/main/DEMO,promoción,archivado,eliminación,tarifas o cuotas.
