# Automatización desatendida: instalación apagada en Preview

18 de diciembre de 2026. Autorización exacta del usuario: aplicar GEOFIELD_AUTOMATION_UNATTENDED_REVIEW.sql en mujwsfhkocsuuahlrssn y publicar 17f3ab4 en preview, sin activar ni generar informes.

SQL SHA256 4a254e845ca7c0f6cea4cbf5949969e675d7275abd23ff468c7e91a278f0452c, idéntico a la migración local revisada, aplicado mediante Supabase como 20261218145650, automation_unattended_preview. El archivo local 20261219010000_automation_unattended_preview.sql conserva el SQL revisado; el servicio asignó la versión remota de instalación indicada. No se alteró el archivo autorizado.

17f3ab4 publicado en preview; Vercel success: https://vercel.com/pietros-projects-338208c7/geocercas-app-v3/CwUMwzHqpcs6QDzisUf4BV6RMyX3.

## Estado verificado

- Cero políticas, organizaciones habilitadas, reservas, presupuestos consumidos, operaciones o eventos nuevos.
- Cinco tablas privadas con RLS; sin privilegios directos para anon, authenticated ni service_role.
- Cuatro RPC con EXECUTE exclusivo service_role, search_path vacío, UTC y tiempos acotados.
- Lectura administrativa SQL en Test Limite Org: enabled=false, version=0, sin delegado, plantillas o reservas y consumo reservado cero. No es un piloto web con sesión real ni una ejecución de trabajo.
- Endpoint publicado sin autenticación: HTTP 401 authentication_required, no-store/private.
- Conteos anteriores/posteriores iguales: solicitudes 10, ejecuciones 4, artefactos 3 y programaciones 13. Cero cron activos con prefijo geofield-preview-.
- No se configuró periodicidad, credencial, política ni delegado. No se llamó al lanzador, a claim ni al generador.

El primer intento de lectura SQL con BEGIN READ ONLY fue rechazado porque el control de actor existente toma FOR SHARE. La lectura normal posterior funcionó sin modificar datos; no se cambió la función para evitar sus bloqueos.

Advisor: cinco avisos de [RLS sin políticas](https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy) en las tablas privadas nuevas. Es el cierre deliberado del diseño, además de la ausencia de grants directos. No se añadieron políticas permisivas ni se modificaron avisos preexistentes ajenos al alcance.

Evidencia privada: outputs/GEOFIELD_AUTOMATION_UNATTENDED_APPLIED.json. Pruebas locales y compilación previas no se repitieron para esta instalación. No hay prueba de generación remota ni operación sostenida; ambas conservan su aceptación y autorización separadas. Producción, Android, GPS, facturación y los registros de negocio permanecen fuera de esta entrega.
