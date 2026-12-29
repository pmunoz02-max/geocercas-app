## Cierre de instalación GPS y 4B — GO Preview (2026-12-29)

Protección instalada: ocho stores y recibos, 8/8 comprobaciones remotas del guard y 8/8 de 4B. 56/56 SQL del guard, 28/28 compatibilidad local, 74/74 pruebas afectadas y build exit 0. Conteos/huellas históricos idénticos. Código e8bc451eff23648de8a5ee107eeb9c58b4a9db0e publicado solo preview; Vercel dpl_4hqWkZ7BUv6h5d6sP64DGZfSJag6 Ready y alias/SHA verificados. Edge send_position v186 activo, sin escritor privilegiado independiente. **3B OFF, retención y archivo sin activar, piloto conservado.** [Informe](changes/2026-12-29-gps-privacy-4b-preview-install.md). La siguiente integración consumidora de 4B queda fuera de este cierre.

# Guard GPS — instalación y recuperación Preview

Estado: instalado y verificado en Preview el 2026-12-29. 3B permanece OFF. No autoriza Producción, main, DEMO ni reactivación.

## Paquete exacto
- [Migración](../supabase/migrations/20261229210307_evolution_gps_privacy_guard_preview.sql)
- SHA256: 52EF0EC5E20E0528A3885E4E6001BC41A3A7FF303F6F7747A0CA5E7CE974C528
- [Precondiciones de solo lectura](../supabase/verification/gps_privacy_preflight_readonly.sql)
- [Verificación posterior](../supabase/verification/gps_privacy_verify.sql)
- [Parada conservadora](../supabase/verification/gps_privacy_stop.sql)
- [Pruebas sintéticas locales](../supabase/verification/gps_privacy_local.py)

## Secuencia ejecutada con autorización — no reinstalar
1. Verificar independientemente proyecto mujwsfhkocsuuahlrssn y rama preview. Mantener flag API y políticas 3B apagados. Registrar definiciones, grants, triggers y huellas/conteos sin exportar coordenadas innecesarias.
2. Ejecutar preflight READ ONLY y contrastar todas las vías de escritura/stores. Abortar ante tipos, dependencias o estructura no previstos. La migración exige tablas ordinarias, RPC 3B de revisión exacta, auth.uid y tablas de identidad/dispositivos. Su interlock de proyecto no sustituye verificar la conexión.
3. Como postgres, establecer SET geofield.preview_project_ref='mujwsfhkocsuuahlrssn'; ejecutar únicamente la migración de este paquete. Su transacción aborta completa ante fallo. No reinstalar 3B ni instalar 4B simultáneamente. No crear autorizaciones retroactivas para el piloto.
4. Verificar triggers ALWAYS, ACL privadas, RLS, default inside_only, políticas 3B apagadas e integridad histórica. La instalación guarda la definición RPC anterior para trazabilidad, no para restauración insegura automática.
5. Receptor publicado en Vercel Preview e8bc451e, Ready; adaptador Edge empaquetado con módulo compartido y desplegado como v186. HTTP real sin credenciales: 401 en ambos receptores. La aceptación interior y el rechazo exterior se certificaron en SQL remoto con rollback; no se declara una nueva captura física Android. No se activó 3B.

## Impacto
Esquema privado nuevo con sujetos, autorizaciones explícitas y decisiones; guard común, triggers en stores/recibos y reemplazo compatible de la RPC 3B para reutilizarlo. Retira INSERT/UPDATE de clientes sobre stores protegidos sin ampliar lectura. El futuro default de captura será inside_only; las filas existentes no cambian. No modifica límites, cuotas, posiciones, geometrías ni historial. Hardware ambiguo falla de forma segura.

## Recuperación segura
Antes de COMMIT, ROLLBACK de la transacción restaura el estado previo. Después de instalar, ejecutar exclusivamente gps_privacy_stop.sql como procedimiento de parada: bloquear nuevas capturas, apagar políticas 3B y retirar EXECUTE del receptor 3B a service_role. Conservar guards, permisos restringidos, decisiones, posiciones y recibos. Verificar parada e integridad; no restaurar grants permisivos ni ejecutar DROP CASCADE.

La desinstalación física requerirá revisión de consumidores y autorización aparte: el rollback operativo elegido sacrifica disponibilidad antes que permitir seguimiento exterior no autorizado. No reactivar automáticamente tras una incidencia.

## Evidencia y pendientes
56/56 SQL PostgreSQL 17.6 local, 74/74 pruebas afectadas y build exit 0. Instalación remota y Edge verificados; no nueva certificación física Android. [Informe real](changes/2026-12-29-gps-privacy-4b-preview-install.md).
