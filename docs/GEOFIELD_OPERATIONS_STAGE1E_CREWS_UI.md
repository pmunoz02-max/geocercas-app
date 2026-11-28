# Cuadrillas e informe — integración Preview

Usa la migración autorizada operations_crews_stage1e_preview (20261128131619). Sin SQL adicional ni actualización Android.

## Funcionalidad

En Operaciones, owner/admin dispone de la sección Cuadrillas: crear, renombrar, activar/desactivar y administrar integrantes. Finalizar una pertenencia conserva su intervalo histórico. Las lecturas se paginan completas y cancelan respuestas de una identidad u orden anterior.

Al abrir una orden, Cuadrillas muestra sus participantes y el nombre histórico vinculado. Solo en borrador permite guardar o quitar atribución. Primero debe existir el participante en la orden y su membresía vigente en la cuadrilla. Publicar congela la atribución: cambios posteriores de nombre, estado o integrantes no reclasifican avances. No añade participantes en bloque.

El CSV añade ID cuadrilla y Cuadrilla histórica a cada avance. Obtiene la única atribución del participante, sin unir membresías actuales ni multiplicar filas. La comprobación de versión de orden cubre cambios de atribución durante la exportación. Las órdenes anteriores sin vínculo conservan columnas de cuadrilla vacías. Excel puede requerir importar delimitador coma, como en la validación previa.

Las escrituras administrativas usan la cola durable de Operations, con UUID estable para reintentos. No se aceptan nuevas acciones administrativas mientras haya operaciones locales pendientes. La interfaz requiere red para iniciar cambios de cuadrillas. El backend permite las nuevas rutas únicamente a owner/admin con sesión web; tracker/runtime queda rechazado. Las funciones SQL vuelven a validar organización y rol. La APK del tracker no cambia.

## Validación

124 pruebas de Operations aprobadas en 9 archivos: API, informe, interfaz de cuadrillas, panel, ejecución, fotos, offline, shell y routing. Incluye roles, campos de consulta, página duplicada, cancelación, atribución histórica única y bloqueo de edición después de publicar. ES/EN/FR y etiquetas CSV verificados; build aprobado. No se han creado cuadrillas reales para estas pruebas ni se han alterado órdenes del piloto. Queda pendiente la validación de interfaz y CSV con la sesión real del usuario.

## Prueba piloto

1. Recargar Preview como owner/admin y desplegar Cuadrillas.
2. Crear Cuadrilla piloto 1E, seleccionarla y agregar P M.
3. Crear una orden nueva PRUEBA 1E - CUADRILLAS, Caminar, unidad prueba, meta 1. Agregar P M como participante.
4. Abrir Cuadrillas con esa orden seleccionada, vincular P M a la cuadrilla y comprobar el nombre mostrado. Publicar después.
5. Desde el móvil registrar una unidad y finalizar. Revisarla desde otra cuenta administrativa.
6. Descargar CSV: exactamente una fila con una unidad y el nombre histórico de la cuadrilla. Renombrar o finalizar la pertenencia después no debe cambiar ese nombre ni multiplicar el avance.

Las órdenes finalizadas y el borrador duplicado de 1D se conservan intactos. No se considera 1E completamente validada hasta conciliar este piloto. Producción, planes, facturación y GPS quedan fuera del cambio. Reversión de interfaz: revertir este commit de Preview conservando las tablas y el historial.
