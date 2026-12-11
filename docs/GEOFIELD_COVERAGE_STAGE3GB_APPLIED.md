# 3G-B aplicada: captura histórica de asignaciones

11 de diciembre de 2026. Archivo exacto GEOFIELD_COVERAGE_STAGE3GB_REVIEW.sql autorizado y aplicado exclusivamente en Supabase Preview mujwsfhkocsuuahlrssn. Migración20261211152413; SHA256f5d9f17e551976990f2bd47429750ca302edbfb4358c0d3c73a69cf429859936.

Captura activa desde2026-12-11T15:24:13.092416+00:00, equivalente a11/12/2026 10:24:13 America/Guayaquil.47 observaciones iniciales con actor desconocido coinciden exactamente con las47 asignaciones y sus dependencias actuales. No retrodata validez a las fechas declaradas ni reconstruye cambios anteriores a la observación. Seis triggers nuevos instalados; los triggers heredados mantienen su huella. Helpers y tabla de activación cerrados/RLS sin políticas verificados.

Piloto remoto sobre una actividad y una asignación sintéticas de Test Limite Org, completamente revertido: inserción, cambio de nombre/estado activo de actividad, cambio de estado de asignación y baja física produjeron5 versiones enlazadas. Cambio de frecuencia omitido; snapshot inválido abortó la edición de actividad y su versión.18 accesos directos de anon/authenticated/service_role denegados. Final47 versiones, sin filas sintéticas persistidas. El primer intento de fixture fue rechazado porque period es columna generada en Preview; no tuvo efectos y se corrigió solo la inserción de prueba, sin tocar el SQL autorizado.

Huellas de asignaciones, actividades, personal, geocercas e historial de geocercas intactas. Permanecen47 asignaciones y30.411 posiciones.62 controles locales conservados, incluidas carreras y cambio de vínculo personal-user. Ese cambio de persona no se ejecutó sobre filas reales en el piloto remoto; los triggers personales de límites/cuotas permanecen intactos.

Las restricciones heredadas de asignaciones también siguen vigentes: person_ref_check y exclusión de solapamientos pueden impedir desvincular una persona, aunque la FK use SET NULL; activity_id NOT NULL puede impedir borrar una actividad referenciada. El fixture local cubre las acciones de FK, no todas las restricciones/triggers comerciales reales. No se afirman nuevas operaciones de borrado soportadas ni se corrigen esas contradicciones silenciosamente.

Asesores: WARN sin cambios; único incremento INFO RLS sin políticas109→110 por activation, deliberadamente cerrada. Referencia: https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy .

Evidencia privada: outputs/GEOFIELD_COVERAGE_STAGE3GB_APPLIED.json y GEOFIELD_COVERAGE_STAGE3GB_REMOTE_VERIFY.sql. Sin publicación web, APK, ubicación nueva ni Producción. La captura opera con READ COMMITTED, bloqueo común de metadatos y espera máxima2s; el mapa/CSV actual no cambia. Parada conservadora preparada pero no ejecutada/autorizada aquí. Siguiente3G-C: lectura histórica autenticada e interfaz, con desconocidos y límites explícitos, antes de cualquier recálculo retrospectivo del GPS.
