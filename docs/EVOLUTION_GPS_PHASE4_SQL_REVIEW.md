## Cierre de instalación GPS y 4B — GO Preview (2026-12-29)

Protección instalada: ocho stores y recibos, 8/8 comprobaciones remotas del guard y 8/8 de 4B. 56/56 SQL del guard, 28/28 compatibilidad local, 74/74 pruebas afectadas y build exit 0. Conteos/huellas históricos idénticos. Código e8bc451eff23648de8a5ee107eeb9c58b4a9db0e publicado solo preview; Vercel dpl_4hqWkZ7BUv6h5d6sP64DGZfSJag6 Ready y alias/SHA verificados. Edge send_position v186 activo, sin escritor privilegiado independiente. **3B OFF, retención y archivo sin activar, piloto conservado.** [Informe](changes/2026-12-29-gps-privacy-4b-preview-install.md). La siguiente integración consumidora de 4B queda fuera de este cierre.

# Evolution Fase 4 — SQL definitivo local, impacto y rollback

## Estado previo a la instalación (antecedente)
SQL preparado y probado **solo en PostgreSQL local17.6**,sin modificación remota. 27/27 comprobaciones nuevas. No es autorización de instalación,archivo,retención comercial,borrado ni reactivación3B.

- Instalación: `supabase/migrations/20261229204848_evolution_4b_lifecycle_preview.sql`.
- SHA256: `fa8303afe28e46065f7713cca4a79ac9ad3e5611150be6f74cccf83d0a9fa8a4`.
- Verificación: `supabase/verification/evolution_4b_verify.sql`.
- Rollback: `supabase/verification/evolution_4b_rollback.sql`.
- Reproducción local: `supabase/verification/evolution_4b_local.py`;resultado saneado `outputs/EVOLUTION_4B_LOCAL_RESULTS.json`.

Los archivos SQL se entregan en local para revisión y no forman parte del commit funcional4A. No se ejecuta ninguna migración por publicar4A. [Arquitectura](sql-proposals/EVOLUTION_PHASE4_LIFECYCLE_PROPOSAL.md),[privacidad obligatoria](GPS_PRIVACY_PERSONS_FLEETS.md).

## Estructura final
1. Esquema privado3B reutilizado. Nuevas tablas vacías `policy_versions` y `archive_manifests`,RLS forzada,sin acceso directo de PUBLIC/anon/authenticated/service_role. No políticas de plazos precargadas.
2. `org_policy` recibe solo lifecycle_policy_id opcional,lifecycle_mode disabled/preview y revisión. No cambia enabled,capture_mode,perfiles ni consentimiento. Precondición obligatoria enabled_orgs=0;el SQL no habilita recepción GPS.
3. Versiones por free/pro/enterprise/enterprise_100,plazos opcionales aprobables posteriormente. Una versión aprobada es inmutable salvo retiro de estado conservando contenido. Cambiar el plan no aplica la política anterior:retorna configured=false.
4. Manifiestos con formato/corte/intervalos de ingreso/conteos/digest/ubicación privada y UUID de operación. Solo estructura,sin un generador de archivos. No lista SQL duplicada de todos los puntos,ninguna coordenada copiada y ninguna eliminación.
5. `read_tracking_latest_preview(uuid,uuid,integer,uuid)`:lectura administrativa por servicio,org activa y doble membresía owner/admin vigentes. Actor debe proceder de Auth resuelto por el servidor;nunca aceptar del cuerpo una identidad no autenticada. Hasta500 trackers por página,cursor por UUID de usuario,última posición por tracker mediante índice compuesto. No futuro ni coordenadas inválidas;originales no cambian. La página no es un snapshot inmóvil entre distintas solicitudes:es lectura operativa,no exportación histórica completa.
6. `read_tracking_lifecycle_preview(uuid,uuid)`:plan efectivo desde v_billing_panel,solo configuración aplicable;execution_enabled=false y delete_enabled=false siempre. No devuelve credenciales ni datos de suscripciones.
7. Ambas RPC SECURITY DEFINER,propietario postgres,search_path vacío,UTC,STABLE,límite10s y EXECUTE solo service_role/postgres. Sin transporte/endpoint nuevo integrado todavía;4A mantiene las consultas existentes.
8. Índice `(org_id,user_id,recorded_at DESC,id DESC)`. La migración aborta si ya hay uno equivalente o si su nombre está ocupado:revisar/reutilizar,no duplicar. CREATE INDEX transaccional puede bloquear escrituras;requiere ventana controlada posterior. lock_timeout2s/statement_timeout30s abortan con rollback si no se puede construir. No se promete construcción sin impacto ni se ejecutó sobre carga remota.

## Instalación futura, requiere autorización
Verificar rama preview y proyecto exacto mujwsfhkocsuuahlrssn. Comparar las precondiciones/tipos e índice de la migración con los metadatos existentes;no se da permiso para instalar en otro proyecto. Registrar huellas/conteos de las tablas que se conservarán. Mantener3B OFF;no tocar tarifas,cuotas,asignaciones,geometrías,datos históricos o DEMO.

Aplicar solo la nueva migración una vez,en ventana apropiada. Ejecutar el archivo de verificación;debe mostrar cero orgs GPS habilitadas,tablas nuevas vacías y ACL restrictivas. No retirar tablas/índices históricos ni reinstalar3B. La configuración comercial permanece sin plazos y disabled.

Antes de reactivar full_route se requiere **otro bloque**,el guard común personas/flotas. Instalar estas lecturas no cierra la política RLS tp_insert_own ni habilita esa reactivación.

## Impacto
El índice consume espacio y añade coste de escritura,a cambio de evitar que un tracker de alta frecuencia desplace a otros en la lectura de últimos puntos. Las tablas de control nacen vacías. Ningún ejecutor de retención o archivo,Storage,cron,compra de servicios,extracción o purga.

No se ha medido ahorro de dólares ni bytes en Preview. El ahorro local acreditado de4A es10 consultas concurrentes idénticas→1;el resto requiere instalación autorizada y evidencia representativa cuando corresponda.

## Rollback definitivo
Primero retirar consumidores API/HTTP;no hay uno nuevo publicado en4A. Declarar de forma explícita `SET geofield.lifecycle_consumers_removed='yes';` en la sesión que ejecutará el rollback. Ese parámetro documenta la verificación operativa,no la sustituye.

El rollback aborta sin ese reconocimiento,si hay políticas/manifiestos/configuración guardada,si detecta consumidores indirectos literales o si la marca de propiedad del índice no coincide. DROP RESTRICT en objetos nuevos,sin CASCADE ni eliminación de filas. No toca el esquema3B,recibos/posiciones/eventos ni org_policy.enabled/capture_mode.

Con evidencia ya creada,no retirar físicamente:mantener lifecycle_mode disabled,retirar el consumidor y conservar metadatos. La búsqueda de texto no prueba ausencia de SQL dinámico dividido,consumidores externos u otros accesos indirectos;si no se puede garantizar su retirada,abortar. La retirada vacía y reinstalación se probaron localmente,sin usar datos de Preview.

## Resultados locales
27/27:1200 muestras de un tracker no ocultan la posición de otro;cursor sin duplicados;future/cross-org excluidos;tracker/externo/anon/authenticated rechazados;servicio con actor autorizado permitido;revocación,doble membresía y suspensión;tablas privadas;GPS OFF;plazos sin configurar;política aprobada inmutable;cambio de plan no aplica política incorrecta;rollback exige confirmación,bloquea consumidor indirecto y evidencia,y permite retirada vacía/reinstalación. Huellas de posiciones originales idénticas antes/después.

No se repitió la suite SQL3B:su fixture/migración se usaron como dependencia de instalación local sin red,con datos inventados. No certificados de privacidad universal ni de Producción.
