# Aplicación sobre la fuente Android Preview v24

Aplicar android-incidents-preview.patch desde la raíz del proyecto Android v24. Copiar IncidentResponseBridgePolicy.java a app/src/main/java/com/fenice/geofieldgps/ y su test a app/src/test/java/com/fenice/geofieldgps/. Compilar testDebugUnitTest y assembleDebug. El parche solo añade el puente, menú y versión Preview; no cambia el servicio GPS ni las bases nativas.

La fuente aplicada y compilada en este entorno está en work/android-stage1d. No incluir local.properties, credenciales ni keystores en el repositorio. Instalación física y piloto siguen pendientes.
