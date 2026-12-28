<div align="center">
  <img src="icon.svg" alt="Leica DISTO Field Studio" width="78" height="78">

  # Leica DISTO · Field Studio

  **PWA local, sin dependencias y 100 % offline para levantamientos 2D/3D con Leica DISTO, acotación de DXF masivos y puente directo a AutoCAD / CADCraft.**

  <p>
    <a href="README.md"><strong>🇪🇸 Español</strong></a> ·
    <a href="README.en.md">🇬🇧 English</a> ·
    <a href="docs/MANUAL_ES.md">📘 Manual (ES)</a> ·
    <a href="docs/MANUAL_EN.md">📗 Manual (EN)</a> ·
    <a href="CHANGELOG.md">📋 Changelog</a>
  </p>

  <p>
    <a href="CHANGELOG.md"><img src="https://img.shields.io/badge/Versi%C3%B3n-v1.2.0-0ea5e9.svg" alt="Version v1.2.0"></a>
    <a href="LICENSE"><img src="https://img.shields.io/badge/Licencia-Apache%202.0-blue.svg" alt="Apache 2.0"></a>
    <img src="https://img.shields.io/badge/JavaScript-ES2022%20%C2%B7%20ESM-F7DF1E?logo=javascript&logoColor=black" alt="JavaScript ES2022 ESM">
    <img src="https://img.shields.io/badge/HTML5%20%7C%20CSS3-Nativo-E34F26?logo=html5&logoColor=white" alt="HTML5 & CSS3">
    <img src="https://img.shields.io/badge/Node.js-%E2%89%A5%2018.0.0-339933?logo=node.js&logoColor=white" alt="Node.js >= 18">
    <img src="https://img.shields.io/badge/Dependencias-0-brightgreen.svg" alt="Zero Dependencies">
  </p>
  <p>
    <img src="https://img.shields.io/badge/Web%20Bluetooth-BLE%20%2F%20Yeti%20%2F%20HID-0082FC?logo=bluetooth&logoColor=white" alt="Web Bluetooth">
    <img src="https://img.shields.io/badge/PWA-100%25%20Offline-5A0FC8" alt="Offline PWA">
    <img src="https://img.shields.io/badge/Tests-44%2F44%20OK-success" alt="44/44 Tests Passing">
    <a href="https://keepachangelog.com/es-ES/1.1.0/"><img src="https://img.shields.io/badge/Changelog-Keep%20a%20Changelog%201.1.0-E05735" alt="Keep a Changelog"></a>
    <a href="https://semver.org/lang/es/"><img src="https://img.shields.io/badge/Versionado-SemVer%202.0.0-38bdf8" alt="SemVer 2.0.0"></a>
  </p>
</div>

---

## Tabla de contenidos

- [Descripción general](#descripción-general)
- [Galería y demo visual](#galería-y-demo-visual)
- [Stack técnico y estándares](#stack-técnico-y-estándares)
- [Características principales](#características-principales)
- [Modelos Leica DISTO compatibles](#modelos-leica-disto-compatibles)
- [Formatos de exportación](#formatos-de-exportación)
- [Instalación e inicio rápido](#instalación-e-inicio-rápido)
- [Tests](#tests)
- [Estructura del proyecto](#estructura-del-proyecto)
- [Versionado y Changelog](#versionado-y-changelog)
- [Contribuir](#contribuir)
- [Licencia](#licencia)

---

## Descripción general

**Leica DISTO · Field Studio** es una estación de campo ligera que se ejecuta directamente en **Chrome o Edge** (**Windows y Android**) sin instalar paquetes de npm ni depender de Internet. Está diseñada tanto para **planos de vivienda** como para **ingeniería industrial** (células de robótica, paletizado, control de gálibos aéreos y verificación de naves en **AutoCAD** o **CADCraft**).

<p align="center">
  <img src="docs/screenshots/01-studio-2d.png" alt="Estudio 2D de Leica DISTO · Field Studio" width="100%">
</p>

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

## Galería y demo visual

| Estudio 2D y control de gálibos | Visor 3D orbital sin dependencias |
| :---: | :---: |
| ![Estudio 2D](docs/screenshots/01-studio-2d.png)<br><sub>Levantamiento 2D con perímetro, obstáculos en suelo, accesos y alerta de gálibo `Z_min`.</sub> | ![Visor 3D](docs/screenshots/02-visor-3d.png)<br><sub>Conversión instantánea 2D → 3D con plano guía `Z`, opacidad de muros, `.OBJ` y `DXF 3D`.</sub> |
| **Importación, reescalado y acotación DXF** | **Puente BLE → AutoCAD / CADCraft (Windows)** |
| ![Plano DXF](docs/screenshots/03-plano-dxf.png)<br><sub>Carga de planos DXF reales con selector de escala en vivo, `Calibrar` y cota nominal vs real.</sub> | ![Puente CAD](docs/screenshots/04-puente-cad.png)<br><sub>Envío directo de cada disparo BLE al cursor del CAD con telemetría en vivo (`d / θ / H`).</sub> |
| **Conexión, Diagnóstico y Comandos BLE** | **Guía de botones y Códigos de error Leica** |
| ![Diagnóstico BLE](docs/screenshots/05-diagnostico-ble.png)<br><sub>KPIs en vivo, pruebas guiadas de salud y botones de comandos BLE en español claro.</sub> | ![Ayuda y Errores](docs/screenshots/06-ayuda-errores.png)<br><sub>Guía rápida del hardware e índice buscable de los 17 códigos oficiales Leica (`156`–`340`).</sub> |

---

## Stack técnico y estándares

| Categoría | Tecnología / Estándar | Detalle |
| :--- | :--- | :--- |
| **Lenguaje principal** | **JavaScript (ES2022 · ESM)** | `"type": "module"`, sin transpilación ni empaquetador |
| **Interfaz y estilos** | **HTML5 semántico · CSS3** | Tema oscuro, CSS Grid/Flexbox, responsive y `<details>` nativo |
| **Gráficos 2D / 3D** | **SVG · Canvas 2D HiDPI** | Motor LOD en SVG y renderizador orbital 3D propio (sin Three.js) |
| **Servidor local** | **Node.js `>= 18.0.0`** | Solo módulos nativos (`node:http`, `node:fs`, `node:path`, `node:child_process`) |
| **Conectividad** | **Web Bluetooth (GATT) · HID** | Servicio Leica `3ab10100`, protocolo **Yeti** y modo teclado Bluetooth |
| **Persistencia offline** | **IndexedDB · localStorage · Service Worker** | Soporte de planos DXF masivos y ejecución 100 % offline (`PWA`) |
| **Puente CAD (Windows)** | **PowerShell STA (`SendKeys`)** | Validación estricta por lista blanca en `/api/type-cad` |
| **Estándares CAD** | **DXF R12 (`AC1009`) · Wavefront `.OBJ`** | CRLF, capas normalizadas y caras `3DFACE` |
| **Calidad y testing** | **`node:test` + `node:assert/strict`** | 44 pruebas unitarias sin dependencias de terceros |
| **Estándares del repo** | **SemVer `2.0.0` · Keep a Changelog `1.1.0`** | Mensajes bajo **Conventional Commits** |

---

## Características principales

- **Conectividad universal Leica DISTO (BLE / Yeti / HID)**
  - Detección automática del modelo, lectura de batería y metadatos DIS (`0x180a`).
  - Soporte del servicio GATT Leica (`3ab10100`, `010d`, `010f`, `0110`–`0112`, `0120`–`0122`) y del protocolo serie **Leica Yeti** (`getSoftwareVersion app`, `raiseEvent`).
  - **Modo Teclado HID** compatible con cualquier DISTO emparejado como teclado Bluetooth en Windows o Android.
- **Puente BLE → AutoCAD / CADCraft (Windows)**
  - API local integrada en `server.js` (`/api/bridge-status`, `/api/type-cad`) que teclea cada disparo BLE directamente en la ventana activa del CAD en modo *horizontal*, *directa*, *desnivel* o *polar* (`@d<ang`), con validación estricta de caracteres.
- **Estudio 2D y acotación de DXF reales masivos**
  - Selector directo **`mm | m`** (geometría interna en metros `+X` Este, `+Y` Norte, `+Z` Arriba).
  - Rosa de direcciones, proyección horizontal `d·cos(θ)`, cierre automático, triangulación por diagonales, obstáculos en suelo, accesos/carpinterías y **elementos aéreos con alerta de gálibo `Z_min`**.
  - Importador **DXF ASCII** (`R12`–`R2018`) preparado para archivos de **cientos de miles de líneas**: persistencia en **IndexedDB**, encuadre resistente a atípicos, **renderizado LOD por tramos** en SVG y centrado automático al elegir cualquier raya.
  - **Reescalado en vivo y calibración**: corrige al vuelo DXF guardados en pulgadas (`$INSUNITS = 1`, factor `×25,4`) cambiando la unidad a `mm`/`m` o calibrando con **una sola cota conocida**.
- **Visor 3D orbital sin dependencias**
  - Conversión instantánea 2D → 3D sobre Canvas HiDPI con vistas rápidas (**Iso**, **Planta**, **Alzado**, **Perfil**), modo **Alambre**, **Plano Z** de gálibo mínimo, **Extruir DXF** y opacidad de muros ajustable.
  - Controles: arrastrar (orbitar), `Shift + arrastrar` / botón derecho (desplazar), rueda (zoom).
- **Interfaz clara + Diagnóstico y códigos de error Leica**
  - Cabecera en 3 grupos, barra de proyecto en una fila, inspector organizado en tarjetas y acordeones, y **botones de comandos remotos BLE en español claro**.
  - Semáforos de salud (enlace, test láser, inclinómetro 360°, repetibilidad 5 disparos), informe técnico `.TXT` e índice buscable con los **códigos oficiales Leica DISTO (`156`–`340`)**.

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

## Instalación e inicio rápido

### Opción rápida en Windows (sin instalar Node.js)

Descarga el ejecutable autónomo **`Leica-DISTO-Field-Studio-v1.2.0-win-x64.exe`** desde **[GitHub Releases](https://github.com/urtziDV/leica-disto-field-studio/releases/latest)**, haz doble clic y se abrirá automáticamente **`http://localhost:3456`** en tu navegador (Chrome o Edge recomendados para Web Bluetooth).

### Desde el código fuente

**Requisitos:** **Node.js `>= 18.0.0`** (`25+` para compilar el `.exe`) y **Chrome** o **Edge** (Windows o Android para Web Bluetooth). No requiere `npm install`.

```bash
git clone https://github.com/urtziDV/leica-disto-field-studio.git
cd leica-disto-field-studio

# Opción 1: lanzador rápido en Windows
start.bat

# Opción 2: desde terminal (Node.js o npm)
node server.js
# o bien:
npm start

# Opcional (Node.js 25+): compilar ejecutable autónomo Windows en dist/
npm run build:exe
```

Abre **`http://localhost:3456`** en Chrome o Edge.
Para una guía paso a paso completa, consulta el **[Manual de usuario (ES)](docs/MANUAL_ES.md)**.

---

## Tests

```bash
npm test
# o directamente:
node --test
```

Ejecuta las **44 pruebas unitarias** (`tests/`) cubriendo geometría, BLE/Yeti, modelos, diagnósticos, errores Leica, importación/exportación y reescalado DXF, puente CAD y motor 3D.

---

## Estructura del proyecto

```text
├── package.json            # Metadatos del paquete (v1.2.0, ESM, 0 dependencias)
├── CHANGELOG.md            # Historial de versiones (Keep a Changelog 1.1.0)
├── LICENSE                 # Licencia Apache 2.0
├── README.md               # Documentación principal (Español)
├── README.en.md            # Documentación principal (English)
├── .github/workflows/
│   └── release.yml         # CI/CD: test, build .exe (Node SEA) y GitHub Release
├── scripts/
│   ├── sea-server.cjs      # Servidor embebido autónomo para el ejecutable
│   └── build-exe.mjs       # Generador del .exe + SHA256SUMS.txt
├── server.js               # Servidor HTTP local sin dependencias + puente CAD (Windows)
├── start.bat               # Lanzador directo para Windows
├── index.html              # Interfaz principal PWA
├── styles.css              # Tema oscuro, rejillas, acordeones y diseño responsive
├── app.js                  # Estado, eventos y coordinación de módulos
├── sw.js                   # Service Worker offline (disto-field-v14)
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
│   ├── MANUAL_EN.md        # User manual in English
│   └── screenshots/        # Capturas reales de demo (1440×900)
└── tests/                  # 44 pruebas unitarias con node:test
```

---

## Versionado y Changelog

- Versión actual: **`v1.2.0`** (definida en [`package.json`](package.json)).
- Esquema de versionado: **[Semantic Versioning 2.0.0](https://semver.org/lang/es/)**.
- Historial detallado de cambios: consulta **[`CHANGELOG.md`](CHANGELOG.md)**.

---

## Contribuir

1. Haz *fork* del repositorio y crea una rama (`git checkout -b feat/mi-mejora`).
2. Mantén la arquitectura **sin dependencias externas** y el formato de commits **Conventional Commits** (`feat:`, `fix:`, `docs:`, `test:`).
3. Ejecuta `npm test` y asegúrate de que las **44+ pruebas** pasen en verde.
4. Abre un Pull Request describiendo claramente el cambio (y actualiza `CHANGELOG.md` bajo `[Unreleased]`).

---

## Licencia

Distribuido bajo la licencia **[Apache License 2.0](LICENSE)**.

> *Nota: «Leica» y «DISTO» son marcas registradas de Leica Geosystems AG. Este proyecto es una herramienta independiente no afiliada oficialmente con Leica Geosystems.*
