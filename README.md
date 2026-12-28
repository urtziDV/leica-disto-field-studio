<div align="center">
  <img src="icon.svg" alt="Leica DISTO Field Studio" width="76" height="76">

  # Leica DISTO · Field Studio

  **PWA local, sin dependencias y 100 % offline para levantamientos 2D/3D con Leica DISTO, acotación de DXF masivos y puente directo a AutoCAD / CADCraft.**

  <p>
    <a href="README.md"><strong>🇪🇸 Español</strong></a> ·
    <a href="README.en.md">🇬🇧 English</a> ·
    <a href="docs/MANUAL_ES.md">📘 Manual de usuario (ES)</a> ·
    <a href="docs/MANUAL_EN.md">📗 User Manual (EN)</a>
  </p>

  <p>
    <img src="https://img.shields.io/badge/Licencia-Apache%202.0-blue.svg" alt="Apache 2.0">
    <img src="https://img.shields.io/badge/Dependencias-0-brightgreen.svg" alt="Zero Dependencies">
    <img src="https://img.shields.io/badge/Node.js-18%2B-339933?logo=node.js&logoColor=white" alt="Node.js 18+">
    <img src="https://img.shields.io/badge/Web%20Bluetooth-BLE%20%2F%20HID-0082FC?logo=bluetooth&logoColor=white" alt="Web Bluetooth">
    <img src="https://img.shields.io/badge/PWA-100%25%20Offline-5A0FC8" alt="Offline PWA">
    <img src="https://img.shields.io/badge/Tests-44%2F44%20OK-success" alt="44/44 Tests Passing">
  </p>
</div>

---

## ¿Qué es Leica DISTO · Field Studio?

Una estación de campo ligera que se ejecuta directamente en **Chrome o Edge** (**Windows y Android**) sin instalar paquetes de npm ni depender de Internet. Está pensada tanto para **planos de vivienda** como para **ingeniería industrial** (células de robótica, paletizado, control de gálibos aéreos y verificación de naves en **AutoCAD** o **CADCraft**).

```mermaid
flowchart LR
    A["Leica DISTO<br/>(BLE / Yeti / HID)"] --> B["Field Studio PWA<br/>(localhost:3456 · Offline)"]
    C["Planos .DXF<br/>(AutoCAD / CADCraft)"] --> B
    B --> D["Plano 2D + LOD<br/>(mm / m + Cotas DISTO)"]
    B --> E["Visor 3D Orbital<br/>(Iso / Alambre / Gálibos Z)"]
    B --> F["Puente CAD Windows<br/>(Envío directo al cursor)"]
    D --> G["DXF R12 · SCR · SVG · CSV"]
    E --> H["DXF 3D (3DFACE) · OBJ"]
```

---

## Características principales

- **Conectividad universal Leica DISTO (BLE / Yeti / HID)**
  - Detección automática del modelo, lectura de batería y metadatos DIS (`0x180a`).
  - Soporte del servicio GATT Leica (`3ab10100`, `010d`, `010f`, `0110`–`0112`, `0120`–`0122`) y del protocolo serie **Leica Yeti** (`getSoftwareVersion app`, `raiseEvent`).
  - **Modo Teclado HID** compatible con cualquier DISTO emparejado como teclado Bluetooth en Windows o Android.
- **Puente BLE → AutoCAD / CADCraft (Windows)**
  - API local integrada en `server.js` (`/api/bridge-status`, `/api/type-cad`) que teclea cada disparo BLE directamente en la ventana activa del CAD en modo *horizontal*, *directa*, *desnivel* o *polar* (`@d<ang`), con validación estricta de caracteres.
- **Estudio 2D y acotación de DXF reales masivos**
  - Selector directo **`Milímetros (mm)` | `Metros (m)`** (geometría interna en metros `+X` Este, `+Y` Norte, `+Z` Arriba).
  - Rosa de direcciones, proyección horizontal `d·cos(θ)`, cierre automático, triangulación por diagonales, obstáculos en suelo, accesos/carpinterías y **elementos aéreos con alerta de gálibo `Z_min`**.
  - Importador **DXF ASCII** (`R12`–`R2018`) preparado para archivos de **cientos de miles de líneas**: persistencia en **IndexedDB**, encuadre resistente a atípicos, **renderizado LOD por tramos** en SVG y centrado automático al elegir cualquier raya.
  - **Reescalado en vivo y calibración**: corrige al vuelo DXF guardados en pulgadas (`$INSUNITS = 1`, factor `×25,4`) cambiando la unidad a `mm`/`m` o calibrando con **una sola cota conocida**.
- **Visor 3D orbital sin dependencias**
  - Conversión instantánea 2D → 3D sobre Canvas HiDPI (sin Three.js ni CDN).
  - Vistas rápidas (**Iso**, **Planta**, **Alzado**, **Perfil**), modo **Alambre**, **Plano Z** de gálibo mínimo, **Extruir DXF** y opacidad de muros ajustable.
  - Controles: arrastrar (orbitar), `Shift + arrastrar` / botón derecho (desplazar), rueda (zoom).
- **Diagnóstico de salud y códigos de error Leica**
  - Semáforos de enlace y metadatos, test láser, test de inclinómetro 360°, prueba de repetibilidad (5 disparos), recuperación BLE e informe técnico `.TXT` listo para el SAT de Leica.
  - Índice buscable y filtrable con los **códigos de error oficiales Leica DISTO (`156`–`340`)**.

---

## Modelos Leica DISTO compatibles

| Modelo | Alcance / Precisión | Inclinación 360° | Azimut / P2P | Modos | Notas |
| :--- | :---: | :---: | :---: | :---: | :--- |
| **DISTO D2G** | 100 m / ±1,5 mm | Sí | — | BLE 6.0, NFC, HID | Láser verde, inclinómetro 360° y pieza final abatible |
| **DISTO D2 / D2-2** | 100 m / ±1,5 mm | — | — | BLE, HID | Solo distancia en el D2 clásico |
| **DISTO D1** | 40 m / ±2,0 mm | — | — | BLE | Medición básica de distancia |
| **DISTO D110** | 60 m / ±1,5 mm | — | — | BLE | Compacto de interior; solo distancia |
| **DISTO D5** | 200 m / ±1,0 mm | Sí | — | BLE, HID | Pointfinder digital e inclinómetro 360° |
| **DISTO D510 / E7500i** | 200 m / ±1,0 mm | Sí | — | BLE | Pointfinder digital para exterior |
| **DISTO D810 touch** | 200 m / ±1,0 mm | Sí | — | BLE, HID | Pantalla táctil, cámara y medición en foto |
| **DISTO X3 / X3-1** | 150 m / ±1,0 mm | Sí | P2P (DST 360) | BLE, HID | IP65 rugerizado |
| **DISTO X4 / X4-1** | 150 m / ±1,0 mm | Sí | P2P (DST 360) | BLE, HID | IP65, Pointfinder y soporte protocolo Yeti |
| **DISTO X6** | 250 m / ±1,0 mm | Sí | P2P (DST 360) | BLE, HID | IP65 táctil con Pointfinder |
| **DISTO S910** | 300 m / ±1,0 mm | Sí | Sí (3D nativo) | BLE, WLAN | Smart Base P2P 3D con azimut |
| **DISTO D410** | — | — | — | Manual | Sin Bluetooth; entrada manual en la app |

---

## Formatos de exportación

| Formato | Uso principal | Detalles |
| :--- | :--- | :--- |
| **`.DXF` R12 (`AC1009`)** | AutoCAD / CADCraft 2D (+ Z) | Capas `01_PERIMETRO`, `02_OBSTACULOS_SUELO`, `03_ELEMENTOS_AEREOS`, `03_AEREOS_ALERTA`, `04_ACCESOS_CARPINTERIAS`, `05_COTAS_TEXTOS`, `06_COTAS_DISTO`, `06_COTAS_ALERTA` |
| **`.DXF` 3D (`3DFACE`)** | AutoCAD / CADCraft 3D | Capas `01_MUROS_3D`, `02_OBSTACULOS_3D`, `03_AEREOS_3D`, `03_AEREOS_ALERTA_3D`, `04_ACCESOS_3D`, `05_SUELO_3D`, `06_DXF_BASE` |
| **`.OBJ` (Wavefront)** | Blender, SolidWorks, visores 3D | Malla agrupada por `g <grupo>` escalada en `mm` o `m` (excluye planos guía) |
| **`.SCR`** | AutoCAD | Script de comandos para dibujar el levantamiento automáticamente |
| **`.SVG`** | Lámina imprimible / informe | Plano vectorial con cotas y capa DXF importada |
| **`.CSV`** | Excel / control de tolerancias | Resumen del proyecto y tabla de desviaciones DXF |
| **`.JSON`** | Copia de seguridad | Proyecto completo exportable e importable entre equipos |
| **`.TXT`** | Soporte técnico / SAT | Informe técnico de diagnóstico BLE y códigos de error |

---

## Inicio rápido

**Requisitos:** **Node.js 18+** y **Chrome** o **Edge** (Windows o Android para Web Bluetooth).

```bash
# Opción 1: lanzador rápido en Windows
start.bat

# Opción 2: desde terminal
node server.js
```

Abre **`http://localhost:3456`** en Chrome o Edge.
Para más detalles paso a paso, consulta el **[Manual de usuario completo (ES)](docs/MANUAL_ES.md)**.

### Tests

```bash
node --test
```

Ejecuta las **44 pruebas unitarias** (`tests/`) cubriendo geometría, BLE/Yeti, modelos, diagnósticos, errores Leica, importación/exportación y reescalado DXF, puente CAD y motor 3D.

---

## Estructura del proyecto

```text
├── server.js               # Servidor HTTP local sin dependencias + puente de teclado CAD (Windows)
├── start.bat               # Lanzador directo para Windows
├── index.html              # Interfaz principal PWA
├── styles.css              # Tema oscuro y diseño responsive
├── app.js                  # Estado, eventos y coordinación de módulos
├── sw.js                   # Service Worker offline (disto-field-v11)
├── manifest.webmanifest    # Manifiesto PWA instalable
├── icon.svg                # Icono vectorial de la app
├── disto-ble.js            # Cliente Web Bluetooth + protocolo Leica Yeti
├── disto-models.js         # Catálogo de modelos DISTO + parser HID
├── disto-diagnostics.js    # Evaluadores de salud e informe técnico .TXT
├── disto-errors.js         # Índice de códigos de error oficiales Leica (156–340)
├── survey-geometry.js      # Motor geométrico 2D en metros
├── canvas-view.js          # Visor SVG 2D interactivo con LOD para DXF masivos
├── dxf-importer.js         # Parser DXF ASCII, acotación, snapping y reescalado en vivo
├── dxf-exporter.js         # Exportador DXF R12 (AC1009)
├── svg-exporter.js         # Exportador de lámina SVG
├── cad-bridge.js           # Formateo seguro para puente CAD y generador .SCR
├── mesh-3d.js              # Generador de escena 3D y exportadores .OBJ / DXF 3D
├── view-3d.js              # Visor orbital 3D en Canvas 2D HiDPI
├── project-store.js        # Persistencia en localStorage + IndexedDB, demos y CSV/JSON
├── docs/
│   ├── MANUAL_ES.md        # Manual de usuario en español
│   └── MANUAL_EN.md        # User manual in English
└── tests/                  # 44 pruebas unitarias con node:test
```

---

## Licencia

Distribuido bajo la licencia **[Apache License 2.0](LICENSE)**.

> *Nota: «Leica» y «DISTO» son marcas registradas de Leica Geosystems AG. Este proyecto es una herramienta independiente no afiliada oficialmente con Leica Geosystems.*
