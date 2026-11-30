# Cobertura GPS 3C — cuadrícula y huella

2026-11-29. Alcance: visualización derivada de los puntos aceptados por el API 3B, solo owner/admin en Preview. Sin SQL, nuevos permisos, APK ni cambios de Producción. La base de Supabase sigue siendo 3A; no se escriben observaciones ni geometrías.

Modos: solo puntos; cuadrícula con conteos; huella de celdas ocupadas. Resoluciones nominales 50/100/250 m. Se conserva el mapa y los filtros de 3B. Cambiar modo o resolución recalcula localmente la misma muestra completa, sin peticiones ni unión interpolada. Los puntos originales permanecen visibles. No hay polígono convexo, buffer de precisión, relleno entre puntos ni superficie trabajada.

Algoritmo: cuadrícula global fija de proyección cilíndrica equivalente esférica, radio 6371008,8 m, paralelo estándar 30 grados. x = R*cos(30)*longitud_radianes; y = R*sin(latitud)/cos(30). Origen (-R*cos(30)*pi,-R/cos(30)). Índices floor((coordenada-origen)/resolución). Se normaliza +180 a -180; bordes mundiales recortados y seno inverso limitado al dominio. Celdas estables al reordenar o filtrar. La resolución es nominal: dimensiones en terreno cambian con latitud; no se afirma exactitud elipsoidal ni huella instrumental GPS. No se publica un área numérica.

Cada ID aceptado cuenta una observación. El conteo varía con frecuencia de captura, filtros y selección; no representa permanencia. Solo celdas ocupadas se muestran, sin conectar celdas vacías. No están recortadas por geocerca y pueden sobrepasar sus límites/huecos. El color de cuadrícula se escala por máximo de la muestra; no es comparable como escala absoluta entre consultas. En huella, opacidad uniforme. Hereda límites de ventana, contexto actual y calidad de 3B. Sin atribución histórica de cuadrilla/labor inferida de membresías actuales.

Conjunto parcial, más de 10000 puntos, coordenadas inválidas, ID duplicado o resolución ajena al catálogo producen error en lugar de una cuadrícula parcial. No se guarda ni reutiliza huella entre organizaciones.

Verificación: pruebas de conteos, estabilidad al filtrar/reordenar, antimeridiano/polos, vacío, rechazo de muestras inválidas, traducciones y controles UI sin nuevas peticiones. Seis casos de Chrome aislado (ES/EN/FR, escritorio/móvil), celdas dibujadas y sin desbordamiento/errores JavaScript. Datos sintéticos y teselas simuladas: no sustituyen piloto autenticado real.

Piloto: laptop owner/admin, Test Limite Org, Cobertura GPS, Últimas capturas, Consultar mapa. Probar Cuadrícula con conteos y Huella de celdas ocupadas; variar 50/100/250 m, comprobar contadores y puntos conservados. Producción queda sin promover.

Build Preview aprobado. Regresión completa 652/653; timeout de carga en forms-offline-ui repetido con su archivo y coverage-ui en un trabajador: 16/16 aprobadas. No se modificó código de formularios ni se ocultó el resultado inicial.
