# MultiStats · Aprendizaje no supervisado

![MultiStats Logo](assets/logo.jpg)

**MultiStats** es una aplicación web para el curso de Aprendizaje no supervisado (UNA Puno · FINESI). Permite cargar datos, hacer análisis estadístico univariado y multivariado, inferencia, regresión y algoritmos de agrupamiento (clustering), mostrando la **resolución paso a paso** de cada cálculo como se hace en clase.

**Abrir el programa en línea:** https://sucasacamedina1-ux.github.io/mult-stats/

## Ejecución y uso

Se puede usar directamente desde el enlace de arriba, sin descargar nada. También se puede abrir `index.html` en un navegador moderno (Chrome, Edge, Firefox o Safari). No necesita instalación ni servidor: todos los cálculos se hacen en el navegador con JavaScript.

- Para importar y exportar archivos de Excel se usa la librería SheetJS, que se carga desde internet.
- Si después de actualizar no se ven los cambios, recarga con `Ctrl + F5`.

### Pantalla de inicio
Al abrir aparece una pantalla de inicio con tarjetas para **abrir un archivo** (Excel, CSV o un proyecto guardado), empezar con una **hoja en blanco** o **pegar desde Excel**. También se puede arrastrar el archivo, abrir los **ejemplos de clase**, los **archivos recientes** o **continuar donde lo dejaste** (la sesión se guarda sola en el navegador). Se vuelve a abrir con el logo o con *Archivo → Pantalla de inicio*.

El botón del sol / luna cambia entre **modo claro y modo oscuro**.

## Módulos

### 1. Datos (`js/datos/`)
- Hoja de datos editable: se agregan las filas y columnas que el usuario indique, se editan los nombres y se eliminan filas o columnas.
- Moverse con **Enter** y las **flechas** como en Excel; Enter en la última fila crea una fila nueva.
- **Deshacer** los últimos 20 cambios e **historial de cambios** con fecha y hora.
- Importar **CSV y Excel** (.xlsx / .xls) y pegar desde una hoja de cálculo (Ctrl + V). El CSV respeta las comillas ("Puno, Perú" es una celda) y detecta si va separado por coma, punto y coma o tabulación.
- **Guardar y abrir el proyecto** (`.multistats.json`) con los datos y las opciones.
- Exportar a **CSV, Excel** (hoja de datos y hoja de resultados), el **resumen descriptivo** en CSV y el **reporte completo a Word con sus gráficos**.
- **Vista de variables** (nombre, tipo, etiqueta y códigos de perdido como 999), **calcular una nueva variable** con una fórmula (`[Peso] / [Talla]^2`) y **recodificar en rangos**.
- Color del encabezado de la tabla a elección.
- **Limpieza de datos:** diagnóstico de valores perdidos (vacíos, NA, NaN, NULL, --, «sin dato», S/D), filas completas, columnas constantes, imputación con media, mediana o moda, y detección de filas duplicadas.

### 2. Estadística descriptiva e inferencial (`js/estadistica/`)
- **Univariado:** media, mediana, moda, mínimo, máximo, rango, varianza y desviación (muestral y poblacional), coeficiente de variación, cuartiles (interpolación lineal tipo 7), asimetría de Fisher y curtosis.
- **Frecuencias:** tablas por valores y por intervalos con la regla de Sturges, un número de intervalos o **límites escritos por el usuario**; medidas para datos agrupados.
- **Multivariado:** covarianza muestral y poblacional, correlación de **Pearson** y **Spearman**, matrices de covarianzas y de correlaciones.
- **Regresión:** simple ($Y = b_0 + b_1 X$) y múltiple ($Y = b_0 + b_1 X_1 + \dots + b_k X_k$), resuelta con eliminación gaussiana con pivoteo parcial, con $R^2$ y $R^2$ ajustado.
- **Inferencia:** intervalo de confianza de la media y de una proporción, prueba t para una media, prueba t de Welch para dos medias y prueba t para la pendiente, con niveles de 90 %, 95 % y 99 %.
- **Diagnóstico de la regresión:** SST, SSE, SSR, grados de libertad, RMSE, error estándar de la estimación y Durbin-Watson.
- **No paramétricas:** U de Mann-Whitney, H de Kruskal-Wallis e intervalo **bootstrap** de la media (con semilla).
- **Normalidad:** Shapiro-Wilk con gráfico Q-Q. **ANOVA** de un factor y **chi-cuadrado** de independencia (con V de Cramér).
- **Análisis por grupos:** una variable según una columna de grupos (por ejemplo Nota según Carrera), con la prueba adecuada según la normalidad.
- **PCA:** componentes principales con el método de Jacobi, gráfico de sedimentación y biplot.
- Casi todo se puede calcular **para todas las variables o parejas a la vez**.

### 3. Aprendizaje no supervisado (`js/aprendizaje/`)
- **Outliers:** método IQR y Z-Score con umbral |Z| > 2, 2.5 o 3.
- **K-Means:** centroides iniciales al azar (se prueban 10 sorteos y se queda el mejor) o elegidos por el usuario; distancias Euclidiana, Manhattan y Minkowski; SCDC; **semilla** para repetir el resultado y opción de **estandarizar** los datos.
- **K-Medoids:** medoide como la observación con menor suma de distancias en su grupo; costo total.
- **PAM:** fases **BUILD** y **SWAP**.
- **CLARA:** PAM sobre varias muestras, eligiendo la de menor costo con toda la base.
- **Clustering jerárquico:** aglomerativo (AGNES) con enlace simple, completo, promedio y Ward, y divisivo (DIANA), con **dendrograma** y corte en K.
- **DBSCAN:** agrupamiento por densidad sin K, con eps sugerido por la curva de distancias y detección de ruido.
- **Evaluación de la calidad:** coeficiente Silhouette (con gráfico por observación), índice de Davies-Bouldin, índice de Calinski-Harabasz y **Elegir K** con el **método del codo** y la silueta para K = 2 a 8.
- **Perfil de los clústeres** (qué caracteriza a cada grupo, con ANOVA por variable) y **comparación con grupos reales** (tabla de confusión, pureza, índice de Rand y Rand ajustado).
- Antes de un cálculo muy lento (jerárquico o PAM con muchas filas) se pide confirmación.
- Todos los cálculos usan **todas las columnas numéricas** (una columna nueva entra sola) y también funcionan con una sola variable.

### 4. Resolución paso a paso
Tarjetas con la fórmula, su descripción y el cálculo con los datos: media y mediana, varianza, desviación y cuartiles, outliers, covarianza, correlación, clúster (tabla de distancias de cada iteración, nuevos centroides o medoides, intercambios de PAM, muestras de CLARA, uniones y dendrograma del jerárquico), silueta y evaluación.

En el panel **Fórmulas** se elige qué fórmulas se muestran, en qué orden y con qué variables. La resolución se exporta a Word y PDF.

### 5. Gráficos (`js/graficos/`)
Gráficos SVG propios, sin librerías: histograma, barras, diagrama de caja (boxplot), dispersión con recta de regresión (también **varias X a la vez**), **matriz de dispersión**, clústeres con elipses por grupo, dendrograma, codo, silueta, biplot, cajas por grupo, Q-Q y DBSCAN. Se exportan a SVG y PNG y se pueden graficar todas las variables a la vez.

### 6. Menús y resultados (`js/base/`, `js/resultados/`)
- Menú superior con **Archivo, Editar, Datos, Analizar, Gráficos y Ayuda**; todo lo que se exporta está en Archivo. El menú Analizar está ordenado por temas: Descriptiva, Relación entre variables, Inferencia y Multivariado y clústeres.
- **Submenús** en Analizar y Gráficos para elegir variables, tipo de cálculo, nivel de confianza o intervalos; al elegir se calcula al instante.
- Los datos que se piden (número de intervalos, μ₀, semilla…) se escriben en formularios dentro de la aplicación.
- Reporte analítico con tarjetas de indicadores, tablas, avisos e impresión.
- Diseño adaptable: funciona en computadora, tablet y celular.

## Estructura del proyecto

```
index.html
assets/                 logo
css/                    estilos (variables, base, tabla, estadística, aprendizaje, gráficos, resultados, dashboard,
                        pantalla de inicio y modo oscuro)
js/
  base/                 tema, navegación, formularios, pantalla de inicio y submenús
  datos/                tabla, importación, exportación, validación / limpieza y variables
  estadistica/          descriptiva, frecuencias, agrupados, multivariado, regresión, inferencia,
                        pca, no paramétricas, normalidad y anova
  aprendizaje/          distancias, kmeans, kmedoids, pam, jerarquico, dbscan, evaluacion, comparar
                        y resolución paso a paso
  graficos/             gráficos SVG
  resultados/           reporte de resultados y exportación a Word
  principal.js          arranque de la aplicación
pruebas/                pruebas automáticas y datos de prueba
datos_prueba/           6 archivos Excel para probar (estudiantes, clientes, métodos, ventas, datos sucios
                        y uno grande de 2000 filas)
```

## Pruebas

Las pruebas se corren con Node.js desde la carpeta del proyecto:

```
node pruebas/test_algoritmos.js
node pruebas/test_dashboard.js
node pruebas/test_menu_actions.js
node pruebas/test_e2e.js
```

`test_algoritmos.js` comprueba los algoritmos con los ejemplos de clase (PAM, CLARA, Silhouette y clustering jerárquico) y los valores de referencia de la t de Student, Shapiro-Wilk, ANOVA, chi-cuadrado, DBSCAN y el índice de Rand. Los cálculos también se compararon con Python (numpy, scipy y pandas) usando los archivos de `datos_prueba/`. En `pruebas/` también están los datos de prueba (`datos_prueba.csv` y `datos_prueba.xlsx`) y los casos de prueba (`casos_prueba.md`).
