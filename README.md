# MultiStats · Aprendizaje no supervisado

![MultiStats Logo](assets/logo.jpg)

**MultiStats** es una aplicación web para el curso de Aprendizaje no supervisado (UNA Puno · FINESI). Permite cargar datos, hacer análisis estadístico univariado y multivariado, inferencia, regresión y algoritmos de agrupamiento (clustering), mostrando la **resolución paso a paso** de cada cálculo como se hace en clase.

**Abrir el programa en línea:** https://sucasacamedina1-ux.github.io/mult-stats/

## Ejecución y uso

Se puede usar directamente desde el enlace de arriba, sin descargar nada. También se puede abrir `index.html` en un navegador moderno (Chrome, Edge, Firefox o Safari). No necesita instalación ni servidor: todos los cálculos se hacen en el navegador con JavaScript.

- Para importar y exportar archivos de Excel se usa la librería SheetJS, que se carga desde internet.
- Si después de actualizar no se ven los cambios, recarga con `Ctrl + F5`.

## Módulos

### 1. Datos (`js/datos/`)
- Hoja de datos editable: se agregan las filas y columnas que el usuario indique, se editan los nombres y se eliminan filas o columnas.
- Moverse con **Enter** y las **flechas** como en Excel; Enter en la última fila crea una fila nueva.
- **Deshacer** los últimos 20 cambios.
- Importar **CSV y Excel** (.xlsx / .xls) y pegar desde una hoja de cálculo (Ctrl + V).
- Exportar a **CSV, Excel** (hoja de datos y hoja de resultados) y **Word**.
- Color del encabezado de la tabla a elección.
- **Limpieza de datos:** diagnóstico de valores perdidos (vacíos, NA, NaN, NULL, --), imputación con media, mediana o moda, y detección de filas duplicadas.

### 2. Estadística descriptiva e inferencial (`js/estadistica/`)
- **Univariado:** media, mediana, moda, mínimo, máximo, rango, varianza y desviación (muestral y poblacional), coeficiente de variación, cuartiles (interpolación lineal tipo 7), asimetría de Fisher y curtosis.
- **Frecuencias:** tablas por valores y por intervalos con la regla de Sturges, un número de intervalos o **límites escritos por el usuario**; medidas para datos agrupados.
- **Multivariado:** covarianza muestral y poblacional, correlación de **Pearson** y **Spearman**, matrices de covarianzas y de correlaciones.
- **Regresión:** simple ($Y = b_0 + b_1 X$) y múltiple ($Y = b_0 + b_1 X_1 + \dots + b_k X_k$), resuelta con eliminación gaussiana con pivoteo parcial, con $R^2$ y $R^2$ ajustado.
- **Inferencia:** intervalo de confianza de la media y de una proporción, prueba t para una media, prueba t de Welch para dos medias y prueba t para la pendiente, con niveles de 90 %, 95 % y 99 %.

### 3. Aprendizaje no supervisado (`js/aprendizaje/`)
- **Outliers:** método IQR y Z-Score con umbral |Z| > 2, 2.5 o 3.
- **K-Means:** centroides iniciales al azar o elegidos por el usuario; distancias Euclidiana, Manhattan y Minkowski; SCDC.
- **K-Medoids:** medoide como la observación con menor suma de distancias en su grupo; costo total.
- **PAM:** fases **BUILD** y **SWAP**.
- **CLARA:** PAM sobre varias muestras, eligiendo la de menor costo con toda la base.
- **Clustering jerárquico:** aglomerativo (AGNES) con enlace simple, completo, promedio y Ward, y divisivo (DIANA), con **dendrograma** y corte en K.
- **Evaluación de la calidad:** coeficiente Silhouette, índice de Davies-Bouldin, índice de Calinski-Harabasz y **Elegir K** comparando el costo y las métricas para K = 2 a 8.
- Todos los cálculos usan **todas las columnas numéricas** (una columna nueva entra sola) y también funcionan con una sola variable.

### 4. Resolución paso a paso
Tarjetas con la fórmula, su descripción y el cálculo con los datos: media y mediana, varianza, desviación y cuartiles, outliers, covarianza, correlación, clúster (tabla de distancias de cada iteración, nuevos centroides o medoides, intercambios de PAM, muestras de CLARA, uniones y dendrograma del jerárquico), silueta y evaluación.

En el panel **Fórmulas** se elige qué fórmulas se muestran, en qué orden y con qué variables. La resolución se exporta a Word y PDF.

### 5. Gráficos (`js/graficos/`)
Gráficos SVG propios, sin librerías: histograma, barras, diagrama de caja (boxplot), dispersión con recta de regresión, clústeres con elipses por grupo y dendrograma. Se exportan a SVG y PNG.

### 6. Menús y resultados (`js/base/`, `js/resultados/`)
- Menú superior con **Archivo, Editar, Datos, Analizar, Gráficos y Métodos**.
- **Submenús** en Analizar y Gráficos para elegir variables, tipo de cálculo, nivel de confianza o intervalos; al elegir se calcula al instante.
- Reporte analítico con tarjetas de indicadores, tablas, avisos e impresión.
- Diseño adaptable: funciona en computadora, tablet y celular.

## Estructura del proyecto

```
index.html
assets/                 logo
css/                    estilos (variables, base, tabla, estadística, aprendizaje, gráficos, resultados, dashboard)
js/
  base/                 navegación y submenús
  datos/                tabla, importación, exportación y validación / limpieza
  estadistica/          descriptiva, frecuencias, agrupados, multivariado, regresión e inferencia
  aprendizaje/          distancias, kmeans, kmedoids, pam, jerarquico, evaluacion y resolución paso a paso
  graficos/             gráficos SVG
  resultados/           reporte de resultados
  principal.js          arranque de la aplicación
pruebas/                pruebas automáticas y datos de prueba
```

## Pruebas

Las pruebas se corren con Node.js desde la carpeta del proyecto:

```
node pruebas/test_algoritmos.js
node pruebas/test_dashboard.js
node pruebas/test_menu_actions.js
node pruebas/test_e2e.js
```

`test_algoritmos.js` comprueba los algoritmos con los ejemplos de clase (PAM, CLARA, Silhouette y clustering jerárquico). En `pruebas/` también están los datos de prueba (`datos_prueba.csv` y `datos_prueba.xlsx`) y los casos de prueba (`casos_prueba.md`).
