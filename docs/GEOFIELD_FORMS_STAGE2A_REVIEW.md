# Fase 2A — fundación y contrato de formularios

SQL propuesto exclusivamente para mujwsfhkocsuuahlrssn. **No aplicado.**
SHA256: **9227E5ECEE1F59D35E1807562A59523573BECAF7815C55D2CC4739BBF1DF5C95**.

Dos tablas nuevas: `dynamic_forms` (identidad/código por organización, activo y revisión) y `dynamic_form_versions` (definición, versión, estado, revisión, hash y timestamps). Dos triggers protegen identidad e historial; impiden editar versiones publicadas, volverlas a borrador o borrar definiciones. Publicar otra versión conserva las anteriores; retirar una publicada conserva su hash. Las relaciones compuestas rechazan referencias entre organizaciones.

Ambas tablas tienen RLS y cero privilegios directos para PUBLIC/anon/authenticated/service_role. Las dos funciones de trigger son SECURITY INVOKER, con search_path vacío y sin EXECUTE para esos roles. No se concede acceso API/RPC en 2A, ni se crean respuestas, formularios de negocio, buckets, activaciones o cambios sobre filas existentes. La política cerrada se mantiene hasta la integración de roles y contexto en 2B.

La estructura JSONB tiene guardas básicas, tamaño máximo de 65.536 bytes y entre 1 y 50 campos. La validación semántica completa vive en `lib/dynamic-forms.js`; es un contrato compartido probado, todavía no conectado a una pantalla o endpoint. La diferencia entre límite de contrato (48 KB) y de almacenamiento (64 KB) deja margen a la representación JSONB del servidor. No aceptar una publicación en el futuro solo porque cumple el CHECK estructural.

Se inspeccionaron metadatos de formularios, personal/contextos y de las dependencias organizations/auth.users, incluidos índices, constraints, triggers, GRANT y políticas. Los triggers existentes de creación de organización incluyen facturación: por eso las pruebas usaron un PostgreSQL local con dependencias mínimas y no crearon organizaciones remotas de prueba.

Validación: 20 pruebas del validador compartido; 29 comprobaciones SQL locales en PostgreSQL 17. Se ensayó la reversión en otra base vacía y se comprobó que el rollback con definiciones existentes es rechazado. Las pruebas locales no certifican integración HTTP, Android ni la captura offline de formularios, todavía pendientes en 2B/2C.

Aplicación transaccional con timeout de bloqueo 5 s y de sentencia 30 s. `GEOFIELD_FORMS_STAGE2A_ROLLBACK.sql` elimina solo la instalación vacía, sin CASCADE y sin modificar dependencias existentes. Si ya existen definiciones, conservar historial y retirar la integración de aplicación; no forzar borrado. La autorización de instalación no autoriza ejecutar el rollback con datos.

Plan completo, reutilización y alcance de los siguientes incrementos: `GEOFIELD_FORMS_PHASE2_PLAN.md`. No se modifica Incidencias en Producción ni el seguimiento GPS. Tras autorización del archivo exacto se aplicará y verificará 2A en Preview antes de continuar con API, editor y respuestas.
