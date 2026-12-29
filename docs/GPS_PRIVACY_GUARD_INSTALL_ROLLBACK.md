## Guard GPS y 4B instalados en Preview — 2026-12-29

Guard: registro remoto 20261229213038, ocho stores más recibos protegidos; 8/8 comprobaciones reales con rollback, 56/56 SQL locales. 4B: registro 20261229213254, 8/8 controles remotos y 28/28 de compatibilidad local. 74/74 pruebas afectadas y build exit 0. Huellas históricas idénticas. **3B OFF; retención/archivo deshabilitados; piloto conservado.** [Informe real](changes/2026-12-29-gps-privacy-4b-preview-install.md). Publicación Preview en curso; no se declara todavía Vercel Ready del nuevo commit.

# Guard GPS — instalación y recuperación Preview

Estado: preparado y probado localmente; NO ejecutado en remoto. 3B debe permanecer OFF. No autoriza Producción, main, DEMO ni despliegue.

## Paquete exacto
- [Migración](../supabase/migrations/20261229210307_evolution_gps_privacy_guard_preview.sql)
- SHA256: 52EF0EC5E20E0528A3885E4E6001BC41A3A7FF303F6F7747A0CA5E7CE974C528
- [Precondiciones de solo lectura](../supabase/verification/gps_privacy_preflight_readonly.sql)
- [Verificación posterior](../supabase/verification/gps_privacy_verify.sql)
- [Parada conservadora](../supabase/verification/gps_privacy_stop.sql)
- [Pruebas sintéticas locales](../supabase/verification/gps_privacy_local.py)

## Secuencia futura, requiere autorización de ejecución
1. Verificar independientemente proyecto mujwsfhkocsuuahlrssn y rama preview. Mantener flag API y políticas 3B apagados. Registrar definiciones, grants, triggers y huellas/conteos sin exportar coordenadas innecesarias.
2. Ejecutar preflight READ ONLY y contrastar todas las vías de escritura/stores. Abortar ante tipos, dependencias o estructura no previstos. La migración exige tablas ordinarias, RPC 3B de revisión exacta, auth.uid y tablas de identidad/dispositivos. Su interlock de proyecto no sustituye verificar la conexión.
3. Como postgres, establecer SET geofield.preview_project_ref='mujwsfhkocsuuahlrssn'; ejecutar únicamente la migración de este paquete. Su transacción aborta completa ante fallo. No reinstalar 3B ni instalar 4B simultáneamente. No crear autorizaciones retroactivas para el piloto.
4. Verificar triggers ALWAYS, ACL privadas, RLS, default inside_only, políticas 3B apagadas e integridad histórica. La instalación guarda la definición RPC anterior para trazabilidad, no para restauración insegura automática.
5. Solo con autorización posterior desplegar receptor y adaptador Edge coordinados en Preview; verificar empaquetado del módulo compartido y HTTP real. Hasta entonces puede faltar el mensaje seguro 422 aunque el guard rechace correctamente en la base. No activar 3B como parte de esta instalación.

## Impacto
Esquema privado nuevo con sujetos, autorizaciones explícitas y decisiones; guard común, triggers en stores/recibos y reemplazo compatible de la RPC 3B para reutilizarlo. Retira INSERT/UPDATE de clientes sobre stores protegidos sin ampliar lectura. El futuro default de captura será inside_only; las filas existentes no cambian. No modifica límites, cuotas, posiciones, geometrías ni historial. Hardware ambiguo falla de forma segura.

## Recuperación segura
Antes de COMMIT, ROLLBACK de la transacción restaura el estado previo. Después de instalar, ejecutar exclusivamente gps_privacy_stop.sql como procedimiento de parada: bloquear nuevas capturas, apagar políticas 3B y retirar EXECUTE del receptor 3B a service_role. Conservar guards, permisos restringidos, decisiones, posiciones y recibos. Verificar parada e integridad; no restaurar grants permisivos ni ejecutar DROP CASCADE.

La desinstalación física requerirá revisión de consumidores y autorización aparte: el rollback operativo elegido sacrifica disponibilidad antes que permitir seguimiento exterior no autorizado. No reactivar automáticamente tras una incidencia.

## Evidencia y pendientes
53/53 SQL PostgreSQL 17.6 local, 74/74 pruebas afectadas y build exit 0. No se ejecutó SQL remoto ni se certificó Android/Edge desplegados. [Informe](changes/2026-12-29-gps-privacy-guard-local.md).
