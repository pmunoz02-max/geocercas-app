# Protocolo físico Android Preview — Operations 1D

Estado: PENDIENTE. El usuario indicó que no hay teléfono disponible. La APK debug compilada
y las 74 pruebas unitarias no acreditan ninguna de las comprobaciones físicas siguientes.
No instalar, desinstalar, borrar datos ni reiniciar seguimiento automáticamente.

Precondiciones: SQL 1D autorizado y aplicado en Supabase Preview, prueba HTTP aprobada,
organización de prueba aislada con tracker y administrador distintos; sin clientes reales.
Registrar modelo, versión Android/WebView, versión 22 de la APK, firma, zona/reloj y sesión.
Comprobar compatibilidad de firma antes de actualizar. Exportar pendientes de GPS/Operations
cuando corresponda. Mantener cualquier configuración ajena a Operations.

| Caso | Acción en dispositivo | Evidencia necesaria | Estado |
|---|---|---|---|
| Identidad | Abrir Operations con runtime del tracker | Solo órdenes propias, sin permisos administrativos | Pendiente |
| Base GPS | Observar ingestión antes de Operations | Timestamp/frecuencia y confirmación de posiciones | Pendiente |
| Captura | Iniciar, registrar cantidad y elegir JPG/PNG | Pantalla, hash, recepción, cantidad declarada | Pendiente |
| Offline | Descargar orden, activar modo avión, inicio/avance/pausa/reanudar/cierre | Pendientes locales, mismos UUID y horas declaradas | Pendiente |
| Persistencia | Cerrar y volver a abrir la app sin borrar datos | Misma cola y bytes de fotos; shell/Auth accesibles según sesión | Pendiente |
| Reconexión | Recuperar red con timeout/interrupción controlados | Una sesión, una declaración por UUID y una foto por hash | Pendiente |
| Fotos parciales | Interrumpir tras confirmar cantidad y antes de adjunto | Cantidad sin duplicado; fotos pendientes conservadas | Pendiente |
| Cambio de usuario | Cambiar identidad con cola pendiente | No enviar ni mostrar registros de la otra identidad | Pendiente |
| Revocación | Revocar runtime o membresía sintética | Rechazo inmediato de nueva petición, cola conservada | Pendiente |
| Conflicto | Alterar versión desde otro cliente | 409, datos en cuarentena y archivo/exportación explícitos | Pendiente |
| Reloj | Probar desfase controlado >5 min o cronología regresiva | Rechazo sin consumir versión ni borrar datos | Pendiente |
| Revisión | Aprobar parcialmente o rechazar desde administrador | Declarado intacto, aprobado separado, motivos visibles | Pendiente |
| Privacidad | Intentar foto ajena y acceso público | Denegado; URL firmada breve solo tras autorización | Pendiente |
| GPS final | Comparar ingestión y batería/permisos tras Operations | Sin regresión del seguimiento ni pérdida de cola GPS | Pendiente |
| Idiomas | ES/EN/FR, pantalla estrecha, teclado y fotos | Sin textos cortados ni claves sin traducir | Pendiente |

Guardar timestamps ISO, capturas y conciliación por UUID. Una demostración simulada o un
emulador no sustituye estas evidencias. Retirar solo fixtures sintéticos tras conciliarlos;
eliminar objetos por Storage API, cerrar/revocar sesiones y comprobar cero remanentes.

El parche Android es de contexto cero: revisar contra la copia base antes de usar
`git apply --check --unidiff-zero` y `git apply --unidiff-zero`. No se aplicó al original.
