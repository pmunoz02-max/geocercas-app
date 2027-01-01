# GeoField Evolution — Arquitectura vigente en Preview

## Autoridad documental

Estado de cierre 7D; base funcional 575b14849b35921aba2c1e843b46c7abb7aea25f. [Informe final](GEOFIELD_EVOLUTION_FINAL_REPORT.md), [mapa de esquema](DB_SCHEMA_MAP.md) e [inventario conservado](EVOLUTION_PHASE7_LEGACY_INVENTORY.md). Describe evidencias instaladas/certificadas, no una nueva inspección del servidor. No define el estado de Producción.

## Identidad y autorización

Actor obtenido del contexto autenticado; organización seleccionada no es un permiso. El contexto distingue ausencia, denegación e indisponibilidad. memberships y org_members siguen participando en la autorización; organización activa, membresía coherente, rol y restricciones runtime se verifican en servidor. Preferencias de profiles, etiquetas globales y roles en otra organización no elevan permisos. Invitaciones conservan rol tracker por organización. No fallback privilegiado ante denegaciones.

## Geocercas

Geofences es autoridad canónica; ambas API usan readiness y write_geofence_authorized, con autorización transaccional y protecciones de revocación, cuotas e historial. Geocercas y geocerca_geofence_map siguen activos para compatibilidad. Las correspondencias son explícitas por identificador; no se deducen de nombres o geometrías similares. Catálogo compuesto conserva legacy sin vínculo, UUID, círculos, polígonos y estados. No se regularizan discrepancias históricas implícitamente.

## Captura, persistencia y privacidad GPS

Android Preview utiliza autorización territorial verificable, vinculada a identidad/organización/asignación/geometría y con vigencia máxima local de cinco minutos. Sin autorización válida no persiste coordenadas nuevas. El servidor decide definitivamente; personas solo dentro de geocercas activas asignadas y vigentes. Flotas requieren autorización exterior explícita del servidor; el tipo de equipo o un plan comercial no bastan. Desconectado no puede conocerse una revocación instantánea: la vigencia limitada acota esa ventana.

Tracker_positions sigue siendo fuente activa del receptor y del lector 4B. Positions y demás fuentes legacy no son un reemplazo universal activo. El motor transaccional 3B y su contrato de recibos/eventos permanecen instalados pero apagados. Sus pruebas no autorizan seguimiento exterior permanente. Los guards de privacidad y las marcas antirreintentos siguen protegiendo datos, aunque 3B esté deshabilitada.

Capturas retiradas: identificadores mínimos impiden recreación; HTTP 410 no es confirmación de persistencia. No conservar coordenadas retiradas ni restaurarlas como recuperación. Recibos, eventos y proyecciones no son intercambiables ni se fabrican por ausencia de evidencia.

## Lectores y aislamiento

El lector administrativo 4B pagina últimas posiciones por tracker con ámbito servidor; la consolidación cliente conserva límites existentes (500 por página, 20 páginas, concurrencia 16 y presupuesto 25 segundos). La prueba real certificó cursor y respuesta, no una carga masiva al máximo. Lecturas tracker y salud propia conservan su contrato independiente. RLS/FIX01 limita tracker a registros propios y owner/admin a organizaciones autorizadas, también en fuentes y vistas legacy. No recurrir a service_role para salvar una denegación.

## Offline y salud

Colas nativas, cifrado, protección de identidad y disposición trazable mantienen separados confirmados, excluidos, retirados, bloqueados y temporales. No hay reenvío automático legacy ni marcas sent usadas como confirmación. La disposición autorizada afectó exclusivamente el manifiesto del teléfono del piloto.

Servicio solicitado/activo, comunicación, GPS persistido, confirmación de sincronización y actividad laboral son señales distintas. La privacidad puede impedir guardar GPS sin implicar un fallo. Diagnósticos/auditoría no incluyen coordenadas exteriores.

## Derechos, consumo y conservación

Org_billing, derechos efectivos y cuotas servidor conservan la autoridad comercial existente. Datos medidos, parciales y desconocidos permanecen diferenciados en pantalla y CSV; desconocido no significa cero ni habilita nuevos bloqueos. Dodo y Paddle, tarifas y suscripciones no se alteran. No se declara medición de transferencia/GPS o costes facturados sin fuente. Retención diferenciada es capacidad preparada, no ejecución automática habilitada.

## Compatibilidad y recuperación

7B centraliza contexto y mecánicas duplicadas de adaptadores sin retirar contratos. 7C conserva autoridades, fuentes activas, asistencia y 14 candidatos fuente sin beneficio material demostrado de eliminación. [Decisiones y condiciones de salida](EVOLUTION_PHASE7C_RETIREMENT_DECISIONS.md). Recuperar un consumidor no debe restaurar permisos vulnerables, borrar marcas antirreintentos o reactivar GPS/archivo. Runbooks específicos prevalecen sobre una reversión general de migraciones.

Este cierre documental no modifica funciones, permisos, almacenamiento ni configuración. GPS, 3B, retención y archivo no se activan.
