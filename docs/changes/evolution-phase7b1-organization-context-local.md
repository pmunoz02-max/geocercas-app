# Evolution 7B.1 — Contexto de organización unificado (local)

## Resultado

GO local. Implementación y pruebas focalizadas completas; no publicado ni certificado mediante sesión real remota. Rama preview; base 97ecab4ebdbaf514a074adafc21d14e784e6e282. Fases 1–6 siguen cerradas; Fase 7 continúa abierta. Se preservan los cambios documentales locales de 7A.

## Cambios

- src/lib/organizationContext.js: resolución común para sesión HTTP, ensure-context y recuperación SDK. El rol proviene de la membresía de la organización elegida, nunca del rol global de otra organización o de user/app metadata.
- src/context/AuthContext.jsx: elimina consulta de fallback a user_organizations y síntesis de revoked_at:null; conserva las fuentes y contratos activos en servidor. No fabrica organización a partir de un org_id aislado. Duplicados con roles contradictorios y roles desconocidos no se convierten en permiso.
- Estado público organizationStatus: loading / ready / absent / denied / unavailable. Ausencia requiere lista de membresías vacía válida; un memberships_error dentro de HTTP 200 sigue siendo error. 401/403 y rechazos reconocidos son denied; red/dependencias/respuesta inválida son unavailable.
- src/components/RequireOrg.jsx: denied/unavailable no redirigen a crear organización ni autocuran con la primera fila; aviso y reintento ES/EN/FR en organizationContextWords.js. Ausencia verificada conserva onboarding y ensure-context existente, sin modificar aprovisionamiento.
- Preferencia local solo selecciona entre membresías verificadas. No autoriza por sí misma. Cambio de organización exige persistencia aceptada y lista nueva vinculada al mismo actor antes de aplicar preferencia/rol. No usa otra RPC tras 403 o indisponibilidad. Se conserva compatibilidad RPC únicamente ante códigos explícitos de contrato ausente (PGRST202/42883).
- Sesión SDK sin cookie: solo se hidrata tras getUser autenticado y memberships activas bajo RLS por user_id. No se activa esta recuperación ante denegación, cookie explícitamente caducada o caída del endpoint. Nombre/slug son metadatos opcionales y no conceden membresía.
- Sesiones solo cookie siguen siendo legibles; selección usa el contrato HTTP existente POST /api/auth/session action=set_org cuando no existe token SDK, con comprobación de actor, resultado y membresía fresca. No se modifica ese endpoint.
- Navegación React Router y cambios de query refrescan contexto; ámbito visible se oculta entre rutas hasta resolverlo. Generación de solicitudes/actor impide que respuestas antiguas de bootstrap, hidratación o cambio de organización restauren contexto anterior. No añade sondeo periódico.

## Invitaciones y roles

Un enlace tracker con org_id/organization_id/orgId elige esa organización únicamente si está listada con rol tracker. El propietario/admin en otra organización entra como tracker en la invitante; preferencia global no lo sobreescribe. Un hint desconocido, de rol distinto o contradictorio no concede acceso. Sin hint, las rutas tracker eligen una membresía tracker verificada, no el rol administrativo global. Si no hay evidencia, no se inventa membresía ni se fuerza el resultado del servidor.

Forms/Incidencias/Fichajes mantienen selección tracker de sesión por usuario; no sobrescriben la organización global ni la sesión GPS. El flujo runtime nativo, aceptación de invitaciones, pairing, tokens y servidores no se modifican. La cobertura local reutiliza suites existentes de aceptación de invitaciones; no se afirma un nuevo piloto físico.

## Autoridad e integridad conservadas

ready significa contexto derivado de membresías autenticadas, no permiso universal para una acción. Las comprobaciones servidor de organización, rol, runtime, memberships/org_members y revocación permanecen intactas. No se eliminan tablas, APIs, contratos o fuentes activas. No se modifica GPS, datos/recibos, colas, fotografías, historial, cuotas, tarifas o suscripciones.

## Evidencias reproducibles

Comando final:

~~~text
npm test -- src/test/organization-context.evolution7b1.test.js src/test/auth-context.evolution7b1.test.jsx src/test/require-org.evolution7b1.test.jsx src/test/forms-org-selection.test.js src/test/geofence-authorization.evolution2b2.test.js src/test/geofence-organization.evolution2b5b-fix01.test.js src/test/accept-tracker-invite.preview.test.js src/test/accept-tracker-invite.proxy.test.js
~~~

**219/219, ocho suites, exit 0**, 8.62 s. Incluye resolver, SDK autenticado, proveedor React, guard, ES/EN/FR, roles cruzados, ausencia/error/denegación, sesión cookie, navegación de invitación, selección tracker local, revocación, cambios de actor y respuestas tardías. Suites anteriores sin alterar expectativas. Son pruebas locales con dobles de dependencias, no llamadas remotas. Los resultados previos 60 y 216 son subconjuntos, no se suman al total final.

Build final: PowerShell $env:VERCEL_ENV='preview'; npm run build — **exit 0**, 2.846 módulos, 7.67 s, asset main-Bj4GFaRN.js. Vite llama production a su modo de compilación; esto es generación local con configuración Preview, sin contacto ni despliegue en Producción. También se ejecutó build local estándar satisfactorio. Advertencias no bloqueantes: Browserslist desactualizado y opciones esbuild/oxc; no se actualizan dependencias en este bloque.

## Límites y siguiente paso

No hubo SQL remoto, prueba manual web/Android, commit, push o deploy. No se afirma una nueva certificación de permisos remotos ni de escritura. No se ejecuta suite completa porque el alcance pide pruebas focalizadas. El resto de candidatos 7A se conserva; 7B.1 no aprueba retiradas.

3B, retención y archivo permanecen apagados según cierre vigente: no se consultaron ni cambiaron flags remotos. Producción/main/DEMO fuera de alcance. Siguiente decisión: revisión del bloque local antes de cualquier publicación autorizada; no ejecutar una retirada ni migración implícita.
