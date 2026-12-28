# Manual de usuario · Leica DISTO · Field Studio

<p>
  <a href="../README.md">← Volver al README (ES)</a> ·
  <a href="MANUAL_EN.md">🇬🇧 English Manual</a>
</p>

## Índice

1. [Requisitos e inicio rápido](#1-requisitos-e-inicio-rápido)
2. [Conexión del Leica DISTO](#2-conexión-del-leica-disto)
3. [Levantamiento de un plano 2D](#3-levantamiento-de-un-plano-2d)
4. [Importar, reescalar y acotar planos DXF](#4-importar-reescalar-y-acotar-planos-dxf)
5. [Visor 3D orbital y exportación 3D](#5-visor-3d-orbital-y-exportación-3d)
6. [Puente BLE → AutoCAD / CADCraft (Windows)](#6-puente-ble--autocad--cadcraft-windows)
7. [Exportación y copias de seguridad](#7-exportación-y-copias-de-seguridad)
8. [Monitor BLE, Diagnóstico e Índice de Errores Leica](#8-monitor-ble-diagnóstico-e-índice-de-errores-leica)
9. [Solución de problemas frecuentes](#9-solución-de-problemas-frecuentes)

---

## 1. Requisitos e inicio rápido

- **Equipo:** PC con **Windows** (10/11) o móvil/tablet **Android**.
- **Navegador:** **Google Chrome** o **Microsoft Edge** (necesarios para Web Bluetooth).
- **Runtime:** **Node.js 18 o superior**.

### Arrancar la aplicación
1. Haz doble clic en **`start.bat`** (en Windows) o ejecuta `node server.js` en una terminal dentro de la carpeta del proyecto.
2. Abre **`http://localhost:3456`** en Chrome o Edge.
3. *(Opcional — PWA offline)*: en el menú del navegador puedes pulsar **Instalar aplicación** para abrirla como app independiente y usarla sin Internet en obra o en planta.
4. *(Actualizaciones)*: tras actualizar archivos del proyecto, pulsa **`Ctrl + F5`** en el navegador para refrescar la caché del Service Worker.

> **Consejo:** antes de salir a campo, puedes practicar todo el flujo pulsando **`Cargar demo`** (carga una célula de paletizado en `mm` o un salón en `m`) y **`Simular disparo`**.

---

## 2. Conexión del Leica DISTO

La app ofrece tres formas de trabajar con tus medidores:

### Opción A — Web Bluetooth (BLE) *(recomendada)*
1. Comprueba el **icono Bluetooth en la pantalla del DISTO**:
   - **Negro:** libre y listo para conectar desde el navegador.
   - **Azul:** ya está emparejado con Windows o con otra app. **Quítalo en *Configuración → Bluetooth* de Windows** para que vuelva a negro antes de conectar por BLE.
2. Pulsa **`Conectar DISTO`** en la barra superior. Si tu modelo no aparece con el filtro estándar, usa **`Todos BLE`**.
3. Al conectar, la app detecta automáticamente el modelo (por ejemplo `D2G`, `X4-1`, `D5`, `S910`), consulta la batería y suscribe las características GATT disponibles (incluidos los comandos **Leica Yeti** en equipos X4).
4. La píldora en vivo (`d / θ / H`) de la barra superior mostrará cada lectura en cuanto dispares.

### Opción B — Teclado Bluetooth (HID) *(universal)*
Útil si prefieres mantener el DISTO emparejado como teclado en Windows o Android:
1. Pulsa **`Teclado HID`** en la barra superior.
2. Selecciona la **unidad por defecto** si tu DISTO envía solo números sin unidad (`m`, `mm` o `cm`).
3. Deja el cursor dentro del campo de texto de la barra `HID` y dispara con el DISTO. La app interpreta decimales, unidades (`mm`, `cm`, `m`) y ángulos si el equipo los envía.

### Opción C — Entrada manual / equipos sin Bluetooth (p. ej. D410)
Puedes introducir cualquier cota manualmente en las pestañas **Perímetro**, **Plano DXF**, **Aéreos (Z)** y **Suelo y Acc.** o usar **`Simular disparo`** para probar flujos.

### Enrutar el próximo disparo (`Destino DISTO`)
- **`Auto-trazar muro`**: cada disparo añade automáticamente un tramo en la dirección seleccionada.
- **`Raya DXF seleccionada`**: cada disparo actualiza la cota o longitud de la línea seleccionada del plano DXF.
- **`Solo lectura`**: registra la lectura en el monitor BLE sin modificar el plano.
- **Botones `← DISTO`**: junto a cada campo numérico puedes pulsar `← DISTO` para «armar» ese campo y capturar exactamente el siguiente disparo.

---

## 3. Levantamiento de un plano 2D

![Estudio 2D — Levantamiento con perímetro, pilares, accesos y alerta de gálibo Z](screenshots/01-studio-2d.png)

### Unidades del visor
Usa el selector **`Milímetros (mm)` | `Metros (m)`** en la barra de proyecto. Todas las coordenadas internas se almacenan con precisión en **metros** (`+X` Este, `+Y` Norte, `+Z` Arriba); cambiar de unidad solo afecta a cómo se muestran e introducen los valores.

### Perímetro
1. En la subpestaña **`Perímetro`**, elige la dirección con la rosa (`↑ 90°`, `← 180°`, `→ 0°`, `↓ 270°`) o escribe un ángulo exacto.
2. Mantén activado **`Usar d·cos(θ)`** para proyectar siempre la distancia horizontal real aunque dispares inclinado.
3. Con **`Auto-añadir disparo`** activado, cada disparo BLE traza el tramo; también puedes escribir la longitud y pulsar **`Añadir tramo`**.
4. Cuando te acerques al punto inicial `V0`, pulsa **`Cerrar polígono`**. La KPI **`Error cierre`** muestra la desviación en `mm` o `m`.

### Triangulación por diagonal (muros descuadrados)
Si una nave o vivienda no tiene ángulos de 90°:
1. Selecciona un **vértice interior** (`V1`, `V2`…).
2. Mide la diagonal entre los extremos de los dos tramos contiguos (o pulsa `← DISTO`).
3. Pulsa **`Aplicar diagonal`**: la app recalcula el ángulo real por ley de cosenos y gira los tramos siguientes automáticamente.

### Elementos aéreos y control de gálibos (`Aéreos (Z)`)
Ideal para vigas, puente grúa, tuberías PCI, conductos de clima y bandejas de cables:
1. Define el **`Gálibo mín.`** (p. ej. `3500 mm`) y la altura de **`Techo/cubierta`** (p. ej. `6200 mm`).
2. Elige el **modo de medición**:
   - **Vertical directa:** el DISTO dispara hacia arriba en vertical (`Z_libre = h_ref + d`).
   - **Inclinada (Pointfinder):** calcula `Z_libre = h_ref + d·sin(θ)` y la posición horizontal `ΔXY = d·cos(θ)` según el **azimut de disparo**.
3. Todo elemento con `Z_libre < Gálibo mín.` se marca en **rojo (`ALERTA`)** en el plano 2D, en el visor 3D, en la KPI **`Gálibo Z_min`** y en la capa `03_AEREOS_ALERTA` del DXF.

### Obstáculos en suelo y accesos (`Suelo y Acc.`)
- **Obstáculos en suelo:** pilares (rectangulares o circulares `Ø`), cuadros eléctricos, transportadores o zonas de paso, posicionados por coordenadas `(X, Y)`.
- **Accesos / carpinterías:** puertas de muelle, accesos de carretilla, entradas de línea o ventanas situados sobre un tramo concreto indicando el *offset* desde el inicio del muro y su ancho.

---

## 4. Importar, reescalar y acotar planos DXF

![Subpestaña DXF — Carga, escala en vivo, calibración y acotación de rayas](screenshots/03-plano-dxf.png)

1. Pulsa **`Cargar DXF`** en la barra de proyecto (o entra en la subpestaña **`Plano DXF`**).
2. Se admiten archivos **DXF ASCII (`R12`–`R2018`)** con entidades `LINE`, `LWPOLYLINE`, `POLYLINE`, `CIRCLE`, `ARC`, `TEXT` y `MTEXT` (los `BLOCKS` se ignoran para evitar geometría duplicada).
3. **Planos grandes:** los DXF reales con cientos de miles de líneas se guardan automáticamente en **IndexedDB** (sin fallar por el límite de `localStorage`), se encuadran ignorando líneas atípicas y se dibujan mediante **LOD por longitud** para mantener fluidez total.

### Corregir la escala del DXF en vivo
> **¡Caso muy común en AutoCAD!** Muchas plantillas (`acad.dwt`) guardan `$INSUNITS = 1` (**pulgadas**) aunque el plano esté dibujado en milímetros. En ese caso, una columna real de **`650 mm`** aparecerá como **`16510 mm`** (`650 × 25,4`).

Tienes **dos soluciones instantáneas sin volver a importar**:
- **Cambiar la unidad del DXF:** en la parte superior de **`Plano DXF`**, cambia el desplegable de `in (pulg.)` a **`mm`** (o **`m`**). Verás un aviso amarillo si se detectaron pulgadas o pies.
- **Calibrar escala con una raya conocida:** haz clic en una línea de medida conocida (p. ej. una columna de `650 mm`), escribe `650` en **`Medida manual`** y pulsa **`Calibrar escala`**. Todo el dibujo (líneas, círculos, arcos y textos) se reescala al instante manteniendo intactas las medidas reales que ya hubieras tomado con el DISTO.

### Acotar y verificar rayas con el DISTO
1. Haz clic sobre cualquier raya directamente en el lienzo o en la lista lateral (si queda fuera de pantalla, el visor se centra automáticamente en ella).
2. En **`Al medir`**, elige:
   - **`Solo acotar / verificar`**: guarda la medida real y muestra la desviación `Δ = real − nominal` en verde (OK) o rojo (fuera de **`Tolerancia alerta`**).
   - **`Redimensionar raya`**: ajusta la longitud geométrica de la línea fijando el ancla **`P1 (verde)`** o **`P2 (naranja)`** y propagando el desplazamiento a esquinas conectadas (tolerancia de `2 mm`).
3. Usa **`Restaurar geom.`** para volver a las coordenadas originales del DXF, **`CSV cotas`** para exportar la tabla de desviaciones o **`Quitar DXF`** para retirarlo del proyecto.

---

## 5. Visor 3D orbital y exportación 3D

![Visor 3D orbital con muros translúcidos, elementos aéreos, plano guía Z y exportación OBJ/DXF 3D](screenshots/02-visor-3d.png)

Pulsa **`Visor 3D`** en la barra superior del lienzo para convertir automáticamente tu levantamiento 2D (y opcionalmente el DXF importado) en una vista 3D interactiva sin conexión.

### Controles de cámara
- **Arrastrar (clic izquierdo / táctil):** orbitar alrededor del modelo.
- **`Shift + arrastrar` o botón derecho:** desplazar (pan).
- **Rueda del ratón:** zoom.
- **Vistas rápidas:** **`Iso`**, **`Planta`**, **`Alzado`**, **`Perfil`** y **`Encuadrar`**.

### Opciones del visor 3D
- **`Alambre`**: muestra únicamente las aristas de las caras.
- **`Plano Z`**: activa o desactiva el plano rojo translúcido del gálibo mínimo (`Z_min`).
- **`Extruir DXF`**: extruye verticalmente las líneas del DXF importado hasta la altura de cubierta (hasta 400 líneas, priorizando las ya medidas).
- **`Muros` (deslizador)**: regula la opacidad de las paredes para ver el interior con comodidad.
- **Descargas rápidas:** **`.OBJ`** y **`DXF 3D`** (`3DFACE` por capas, compatibles con AutoCAD/CADCraft).

---

## 6. Puente BLE → AutoCAD / CADCraft (Windows)

![Barra Puente CAD activa con telemetría en vivo tras simular un disparo](screenshots/04-puente-cad.png)

Permite enviar cada medición BLE directamente como pulsaciones de teclado al comando activo de **AutoCAD** o **CADCraft**:

1. Asegúrate de haber iniciado la app en Windows mediante `start.bat` o `node server.js`.
2. Pulsa **`Puente CAD`** en la barra superior.
3. Configura:
   - **Valor enviado:** *Horizontal `d·cos(θ)`*, *Directa `d`*, *Desnivel `Δh`* o *Polar `@d<ang`*.
   - **Unidades, decimales y separador:** usa `.` para AutoCAD/CADCraft o `,` para Excel.
   - **Offset (mm):** útil para sumar/restar espesores o referencia del aparato.
   - **Tecla final:** `Enter`, `Tab` o `Sin tecla`.
4. Pulsa **`Probar en 3 s`**, haz clic rápido en la línea de comandos de AutoCAD/CADCraft (o en el Bloc de notas) y comprueba que recibe el valor.
5. Desde ese momento, cada disparo BLE escribirá la medida en el CAD de forma automática.

> **Seguridad:** el endpoint local `/api/type-cad` solo acepta caracteres numéricos/polares válidos (`@ 0-9 . , + - < >` y espacio) y bloquea cualquier texto arbitrario.

---

## 7. Exportación y copias de seguridad

Desde la subpestaña **`Exportar`** (o los botones rápidos de la barra superior):

- **`.DXF` R12 (`AC1009`):** compatible con AutoCAD y CADCraft; elige `mm` o `m` y si deseas elevar los elementos aéreos a su **cota Z real**.
- **`.OBJ` / `DXF 3D (3DFACE)`:** exportación tridimensional para revisión CAD, robótica o renderizado.
- **`.SCR`:** script de AutoCAD para reconstruir el levantamiento desde comandos.
- **`.SVG`:** lámina vectorial lista para imprimir o adjuntar en informes.
- **`.CSV`:** hoja de cálculo con resumen de superficie, perímetro, gálibos y desviaciones.
- **`.JSON`:** copia completa del proyecto para guardar o trasladar a otro equipo.

---

## 8. Monitor BLE, Diagnóstico e Índice de Errores Leica

### Monitor BLE y Diagnóstico de Salud

![Conexión y Diagnóstico — KPIs en vivo, pruebas de salud y comandos BLE en español](screenshots/05-diagnostico-ble.png)

En la pestaña **`Monitor BLE y Diagnóstico`** dispones de:
- **Lecturas en vivo:** distancia directa, inclinación, pendiente (`%`), horizontal y desnivel `Δh`.
- **Tarjetas con semáforo (`OK / AVISO / FALLO`):**
  1. **Enlace y Metadatos:** modelo, nº de serie, firmware, batería BLE y canales GATT suscritos.
  2. **Test Láser:** comprueba la respuesta del emisor/receptor láser.
  3. **Inclinómetro 360°:** confirma en vivo que el sensor angular responde al mover el aparato.
  4. **Repetibilidad (5 disparos):** calcula media, rango máx–mín y desviación para validar la precisión de tu equipo.
- **Historial de fallos Leica:** registra automáticamente códigos de error devueltos durante la sesión.
- **Comandos remotos y recuperación BLE:** accesos rápidos para protocolo Yeti (`getSoftwareVersion app`, `raiseEvent 300/10/11/12`), comandos clásicos (`g`, `o`, `p`, `c`), lectura directa (`010d`, `0110`) y **`Reconectar GATT`**.
- **Informe técnico `.TXT`:** exportable o copiable al portapapeles con todos los metadatos y eventos, ideal para adjuntar al servicio técnico (SAT) de Leica.

### Ayuda y Errores Leica

![Ayuda y Errores — Guía rápida de botones e índice buscable de códigos Leica](screenshots/06-ayuda-errores.png)

La pestaña **`Ayuda y Errores`** incluye:
- Guía rápida de botones del DISTO (incluyendo cómo desbloquear el teclado pulsando **`ON/DIST` + `=`**).
- Tabla de compatibilidad completa de la gama Leica DISTO.
- **Índice buscable y filtrable de códigos de error oficiales Leica (`156`–`340`)**, con causa y solución para cada código (por ejemplo `204`, `220`, `240`, `252`, `255`, `256`, `260`, `301`, `330`).

---

## 9. Solución de problemas frecuentes

| Problema | Causa probable | Solución |
| :--- | :--- | :--- |
| **El DISTO no aparece al pulsar `Conectar DISTO`** | El icono Bluetooth del DISTO está en **azul** (emparejado con Windows) o el navegador no soporta BLE | Quita el DISTO de *Bluetooth* de Windows hasta que el icono esté **negro**. Usa **Chrome/Edge** en `http://localhost:3456`, prueba **`Todos BLE`** o usa **`Teclado HID`**. |
| **Las cotas del DXF salen multiplicadas por 25,4** | AutoCAD guardó `$INSUNITS = 1` (pulgadas) en la cabecera | En **`Plano DXF`**, cambia la unidad de `in (pulg.)` a **`mm`** o usa **`Calibrar escala`** con una raya de medida conocida. |
| **Cargo un DXF enorme y no lo veo o tarda** | Versión antigua en caché del Service Worker o línea atípica muy lejana | Pulsa **`Ctrl + F5`** para cargar la caché más reciente (`v11`), pulsa **`Encuadrar`** o haz clic en una raya de la lista lateral para centrarla. |
| **El PC marca `3 %` de batería con pilas nuevas** | Caché BLE de Windows, pilas recargables `1,2 V` (NiMH) o caída de tensión interna | Prueba con pilas alcalinas `1,5 V` nuevas; si la pantalla del DISTO marca lleno y persiste el aviso con `i255`, podría indicar fallo interno del módulo de alimentación/láser. |
| **Veo una versión antigua tras actualizar** | Service Worker cacheado | Pulsa **`Ctrl + F5`** (recarga forzada) en Chrome/Edge. |
| **Error `i255` (señal recibida muy débil)** | Superficie oscura/brillante, lente sucia o fallo del emisor láser | Limpia las lentes, apunta a una superficie clara/mate (o tarjeta diana) y verifica si se ve el punto láser. Si no hay punto, revisa el informe en **Monitor BLE y Diagnóstico**. |
