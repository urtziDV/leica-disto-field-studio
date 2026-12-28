# Leica DISTO · Field Studio

Aplicación web progresiva (PWA) **sin dependencias externas** para levantamientos de campo con medidores láser **Leica DISTO** en **Windows y Android**, pensada tanto para planos de vivienda como para ingeniería industrial (robótica, paletizado, control de gálibos aéreos y exportación a **AutoCAD / CADCraft**).

Funciona **100 % offline** usando únicamente Node.js nativo y módulos ES estándar (Web Bluetooth, Web HID, SVG, Canvas 2D/3D e IndexedDB).

## Características principales

- **Compatibilidad amplia con Leica DISTO (BLE / HID)**
  - Catálogo de perfiles: `D2G`, `D2`, `D1`, `D110`, `D5`, `D510`, `D810`, `X3`, `X4 / X4-1`, `X6` y `S910`.
  - Protocolo BLE estándar (`3ab10100`, `010d`, `010f`, `0110`, `0111`, `0112`, `0120`–`0122`), lectura DIS (`0x180a`) y soporte del protocolo serie **Leica Yeti** (`getSoftwareVersion app`, `raiseEvent`).
  - **Modo Teclado HID** universal para equipos emparejados como teclado Bluetooth en Windows o Android.
- **Puente BLE → AutoCAD / CADCraft (Windows)**
  - API local en `server.js` (`/api/bridge-status`, `/api/type-cad`) que envía cada disparo BLE directamente a la ventana activa del CAD en formato horizontal, directa, desnivel o polar (`@d<ang`), con validación estricta de caracteres.
- **Plano 2D interactivo y acotación de DXF masivos**
  - Selector de unidades **`Milímetros (mm)` | `Metros (m)`** y geometría interna precisa en metros (`+X` Este, `+Y` Norte, `+Z` Arriba).
  - Trazado de perímetro, triangulación por diagonales, obstáculos en suelo, accesos/carpinterías y elementos aéreos con alerta de gálibo mínimo (`Z_min`).
  - **Importador DXF ASCII** (`R12`–`R2018`): soporta planos reales grandes (cientos de miles de líneas) gracias a **IndexedDB** (evita el límite de `localStorage`), encuadre robusto resistente a atípicos y renderizado **LOD por tramos** en bloques SVG.
- **Visor 3D orbital sin dependencias**
  - Conversión automática 2D → 3D con vistas rápidas (**Iso**, **Planta**, **Alzado**, **Perfil**), modo alambre, opacidad de muros ajustable, plano guía de gálibo `Z` y extrusión opcional de líneas DXF.
  - Arrastrar para orbitar, `Shift + arrastrar` / botón derecho para desplazar y rueda para zoom.
- **Exportaciones**
  - **DXF R12 (`AC1009`)** en `mm` o `m`, con capas organizadas y elevación opcional de aéreos a cota Z real.
  - **DXF 3D (`3DFACE`)** y malla **Wavefront `.OBJ`**.
  - Script **`.SCR`** para AutoCAD, lámina imprimible **`.SVG`**, resumen **`.CSV`** y copia de seguridad **`.JSON`**.
- **Diagnóstico y códigos de error Leica**
  - Semáforos de enlace/metadatos, test láser, test de inclinómetro 360°, repetibilidad (5 disparos), acciones rápidas de recuperación BLE e informe técnico exportable (`.TXT`).
  - Índice buscable y filtrable con los códigos de error oficiales de Leica Geosystems (`156`–`340`).

## Inicio rápido

Requiere **Node.js 18+** y **Chrome** o **Edge** (en Windows o Android para Web Bluetooth).

```bash
# Opción 1: lanzador en Windows
start.bat

# Opción 2: desde terminal
node server.js
```

Después abre **`http://localhost:3456`** en Chrome o Edge.

## Tests

```bash
node --test
```

Incluye 43 pruebas unitarias para geometría, BLE/Yeti, modelos, diagnósticos, códigos de error, importador/exportador DXF, puente CAD y motor/exportadores 3D.

## Estructura del proyecto

- `server.js` — Servidor HTTP local sin dependencias + puente opcional de teclado para AutoCAD/CADCraft en Windows.
- `index.html`, `styles.css`, `app.js`, `sw.js`, `manifest.webmanifest`, `icon.svg` — Interfaz PWA offline.
- `disto-ble.js`, `disto-models.js`, `disto-diagnostics.js`, `disto-errors.js` — Protocolo BLE/Yeti, catálogo de modelos, diagnósticos e índice de errores Leica.
- `survey-geometry.js`, `canvas-view.js` — Motor geométrico 2D y lienzo SVG con LOD.
- `dxf-importer.js`, `dxf-exporter.js`, `svg-exporter.js`, `cad-bridge.js` — Importación/exportación CAD y script/puente para AutoCAD.
- `mesh-3d.js`, `view-3d.js` — Generador de escenas/mallas 3D (`.OBJ` / `DXF 3D`) y visor orbital Canvas.
- `project-store.js` — Persistencia en `localStorage` + `IndexedDB`, proyectos demo y exportación CSV/JSON.
- `tests/` — Suite de pruebas con `node:test`.
