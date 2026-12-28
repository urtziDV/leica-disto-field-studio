<div align="center">
  <img src="icon.svg" alt="Leica DISTO Field Studio" width="78" height="78">

  # Leica DISTO · Field Studio

  **Zero-dependency, 100% offline local PWA for Leica DISTO 2D/3D surveys, massive DXF dimensioning, and direct AutoCAD / CADCraft integration.**

  <p>
    <a href="README.md">🇪🇸 Español</a> ·
    <a href="README.en.md"><strong>🇬🇧 English</strong></a> ·
    <a href="docs/MANUAL_ES.md">📘 Manual (ES)</a> ·
    <a href="docs/MANUAL_EN.md">📗 Manual (EN)</a> ·
    <a href="CHANGELOG.md">📋 Changelog</a>
  </p>

  <p>
    <a href="CHANGELOG.md"><img src="https://img.shields.io/badge/Version-v1.2.0-0ea5e9.svg" alt="Version v1.2.0"></a>
    <a href="LICENSE"><img src="https://img.shields.io/badge/License-Apache%202.0-blue.svg" alt="Apache 2.0"></a>
    <img src="https://img.shields.io/badge/JavaScript-ES2022%20%C2%B7%20ESM-F7DF1E?logo=javascript&logoColor=black" alt="JavaScript ES2022 ESM">
    <img src="https://img.shields.io/badge/HTML5%20%7C%20CSS3-Native-E34F26?logo=html5&logoColor=white" alt="HTML5 & CSS3">
    <img src="https://img.shields.io/badge/Node.js-%E2%89%A5%2018.0.0-339933?logo=node.js&logoColor=white" alt="Node.js >= 18">
    <img src="https://img.shields.io/badge/Dependencies-0-brightgreen.svg" alt="Zero Dependencies">
  </p>
  <p>
    <img src="https://img.shields.io/badge/Web%20Bluetooth-BLE%20%2F%20Yeti%20%2F%20HID-0082FC?logo=bluetooth&logoColor=white" alt="Web Bluetooth">
    <img src="https://img.shields.io/badge/PWA-100%25%20Offline-5A0FC8" alt="Offline PWA">
    <img src="https://img.shields.io/badge/Tests-44%2F44%20OK-success" alt="44/44 Tests Passing">
    <a href="https://keepachangelog.com/en/1.1.0/"><img src="https://img.shields.io/badge/Changelog-Keep%20a%20Changelog%201.1.0-E05735" alt="Keep a Changelog"></a>
    <a href="https://semver.org/"><img src="https://img.shields.io/badge/Versioning-SemVer%202.0.0-38bdf8" alt="SemVer 2.0.0"></a>
  </p>
</div>

---

## Table of Contents

- [Overview](#overview)
- [Visual Demo & Screenshots](#visual-demo--screenshots)
- [Tech Stack & Standards](#tech-stack--standards)
- [Key Features](#key-features)
- [Supported Leica DISTO Models](#supported-leica-disto-models)
- [Export Formats](#export-formats)
- [Installation & Quick Start](#installation--quick-start)
- [Tests](#tests)
- [Project Structure](#project-structure)
- [Versioning & Changelog](#versioning--changelog)
- [Contributing](#contributing)
- [License](#license)

---

## Overview

**Leica DISTO · Field Studio** is a lightweight field workstation that runs directly in **Chrome or Edge** (**Windows and Android**) with zero npm packages and no internet connection required. Designed for both **residential floor plans** and **industrial engineering** (robotics cells, palletizing layouts, overhead clearance checks, and warehouse verification in **AutoCAD** or **CADCraft**).

<p align="center">
  <img src="docs/screenshots/01-studio-2d.png" alt="Leica DISTO · Field Studio 2D Workspace" width="100%">
</p>

```mermaid
flowchart LR
    A["Leica DISTO<br/>(BLE / Yeti / HID)"] --> B["Field Studio PWA<br/>(localhost:3456 · Offline)"]
    C[".DXF Drawings<br/>(AutoCAD / CADCraft)"] --> B
    B --> D["2D Plan + LOD<br/>(mm / m + DISTO dims)"]
    B --> E["3D Orbital Viewer<br/>(Iso / Wireframe / Z Plane)"]
    B --> F["Windows CAD Bridge<br/>(Direct keystrokes to cursor)"]
    D --> G["DXF R12 · SCR · SVG · CSV"]
    E --> H["DXF 3D (3DFACE) · OBJ"]
```

---

## Visual Demo & Screenshots

| 2D Survey Studio & Clearance Alerts | Zero-Dependency 3D Orbital Viewer |
| :---: | :---: |
| ![2D Studio](docs/screenshots/01-studio-2d.png)<br><sub>2D floor plan with perimeter, floor obstacles, openings, and `Z_min` clearance alert.</sub> | ![3D Viewer](docs/screenshots/02-visor-3d.png)<br><sub>Instant 2D → 3D conversion with `Z` clearance plane, wall opacity, `.OBJ`, and `DXF 3D`.</sub> |
| **DXF Import, Live Rescaling & Dimensioning** | **BLE → AutoCAD / CADCraft Bridge (Windows)** |
| ![DXF Plan](docs/screenshots/03-plano-dxf.png)<br><sub>Real-world DXF loading with live unit selector, `Calibrar` scaling, and nominal vs real check.</sub> | ![CAD Bridge](docs/screenshots/04-puente-cad.png)<br><sub>Direct keystroke forwarding from each BLE shot into CAD with live telemetry (`d / θ / H`).</sub> |
| **Connection, Health Diagnostics & BLE Commands** | **Button Guide & Leica Error Code Index** |
| ![BLE Diagnostics](docs/screenshots/05-diagnostico-ble.png)<br><sub>Live KPIs, guided traffic-light health checks, and clean grouped BLE command buttons.</sub> | ![Help & Errors](docs/screenshots/06-ayuda-errores.png)<br><sub>Hardware quick guide and searchable index of 17 official Leica error codes (`156`–`340`).</sub> |

---

## Tech Stack & Standards

| Layer | Technology / Standard | Details |
| :--- | :--- | :--- |
| **Primary language** | **JavaScript (ES2022 · ESM)** | `"type": "module"`, zero transpilation, zero bundler |
| **Markup & styling** | **Semantic HTML5 · CSS3** | Dark theme, CSS Grid/Flexbox, responsive, native `<details>` |
| **2D / 3D graphics** | **SVG · HiDPI 2D Canvas** | Bucketed SVG LOD and custom 3D orbital renderer (no Three.js) |
| **Local server** | **Node.js `>= 18.0.0`** | Built-in modules only (`node:http`, `node:fs`, `node:path`, `node:child_process`) |
| **Hardware link** | **Web Bluetooth (GATT) · HID** | Leica `3ab10100` service, **Yeti** protocol, and Bluetooth keyboard mode |
| **Offline storage** | **IndexedDB · localStorage · Service Worker** | Massive DXF persistence and 100% offline execution (`PWA`) |
| **CAD bridge (Windows)** | **PowerShell STA (`SendKeys`)** | Strict character whitelist enforced in `/api/type-cad` |
| **CAD standards** | **DXF R12 (`AC1009`) · Wavefront `.OBJ`** | CRLF line endings, organized layers, and `3DFACE` meshes |
| **Quality & testing** | **`node:test` + `node:assert/strict`** | 44 zero-dependency unit tests |
| **Repo standards** | **SemVer `2.0.0` · Keep a Changelog `1.1.0`** | **Conventional Commits** history |

---

## Key Features

- **Universal Leica DISTO Connectivity (BLE / Yeti / HID)**
  - Automatic model detection, battery readout, and DIS metadata (`0x180a`).
  - Full support for the Leica GATT service (`3ab10100`, `010d`, `010f`, `0110`–`0112`, `0120`–`0122`) and **Leica Yeti** serial-over-BLE commands (`getSoftwareVersion app`, `raiseEvent`).
  - **Bluetooth Keyboard (HID) mode** for any DISTO paired as a keyboard on Windows or Android.
- **BLE → AutoCAD / CADCraft Bridge (Windows)**
  - Local API inside `server.js` (`/api/bridge-status`, `/api/type-cad`) that types every BLE shot straight into the active CAD window in *horizontal*, *direct*, *vertical*, or *polar* (`@d<ang`) format, protected by strict character whitelisting.
- **2D Studio & Massive Real-World DXF Dimensioning**
  - Clean **`mm | m`** display toggle (internal geometry stored in meters, right-handed `+X` East, `+Y` North, `+Z` Up).
  - Direction pad, horizontal projection `d·cos(θ)`, polygon auto-close, diagonal triangulation, floor obstacles, wall openings/doors, and **overhead elements with minimum clearance (`Z_min`) alerts**.
  - **ASCII DXF importer** (`R12`–`R2018`) engineered for drawings with **hundreds of thousands of lines**: **IndexedDB** storage, outlier-resistant framing, **bucketed SVG LOD rendering**, and automatic focus when picking a line from the list.
  - **Live unit rescaling & calibration**: instantly fixes DXFs saved in inches (`$INSUNITS = 1`, `×25.4` factor) by switching to `mm`/`m` or calibrating the whole drawing from **one known line**.
- **Zero-Dependency 3D Orbital Viewer**
  - Instant 2D → 3D conversion on a HiDPI 2D Canvas with quick presets (**Iso**, **Top**, **Front**, **Side**), **Wireframe**, minimum clearance **Z Plane**, **Extrude DXF**, and wall opacity slider.
  - Controls: drag (orbit), `Shift + drag` / right-drag (pan), wheel (zoom).
- **Clean UI + Health Diagnostics & Leica Error Codes**
  - 3-cluster header, single-row project bar, card/accordion inspector, and **human-friendly BLE command buttons**.
  - Traffic-light checks (link, laser test, 360° inclinometer, 5-shot repeatability), `.TXT` service report, and searchable index of **official Leica DISTO error codes (`156`–`340`)**.

---

## Supported Leica DISTO Models

| Model | Range / Accuracy | 360° Tilt | Azimuth / P2P | Modes | Notes |
| :--- | :---: | :---: | :---: | :---: | :--- |
| **DISTO D2G** | 100 m / ±1.5 mm | Yes | — | BLE 6.0, NFC, HID | Green laser, 360° tilt sensor, flip-out endpiece |
| **DISTO D2 / D2-2** | 100 m / ±1.5 mm | — | — | BLE, HID | Distance only on classic D2 |
| **DISTO D1** | 40 m / ±2.0 mm | — | — | BLE | Basic distance measurement |
| **DISTO D110** | 60 m / ±1.5 mm | — | — | BLE | Compact indoor unit; distance only |
| **DISTO D5** | 200 m / ±1.0 mm | Yes | — | BLE, HID | Digital Pointfinder and 360° tilt |
| **DISTO D510 / E7500i** | 200 m / ±1.0 mm | Yes | — | BLE | Outdoor digital Pointfinder |
| **DISTO D810 touch** | 200 m / ±1.0 mm | Yes | — | BLE, HID | Touchscreen, camera, measure-in-picture |
| **DISTO X3 / X3-1** | 150 m / ±1.0 mm | Yes | P2P (DST 360) | BLE, HID | IP65 ruggedized |
| **DISTO X4 / X4-1** | 150 m / ±1.0 mm | Yes | P2P (DST 360) | BLE, HID | IP65, Pointfinder, Yeti protocol support |
| **DISTO X6** | 250 m / ±1.0 mm | Yes | P2P (DST 360) | BLE, HID | IP65 touchscreen with Pointfinder |
| **DISTO S910** | 300 m / ±1.0 mm | Yes | Yes (native 3D) | BLE, WLAN | Native 3D Smart Base P2P with azimuth |
| **DISTO D410** | — | — | — | Manual | No Bluetooth; manual input supported |

---

## Export Formats

| Format | Target Tool | Details |
| :--- | :--- | :--- |
| **`.DXF` R12 (`AC1009`)** | AutoCAD / CADCraft 2D (+ Z) | Layers `01_PERIMETRO`, `02_OBSTACULOS_SUELO`, `03_ELEMENTOS_AEREOS`, `03_AEREOS_ALERTA`, `04_ACCESOS_CARPINTERIAS`, `05_COTAS_TEXTOS`, `06_COTAS_DISTO`, `06_COTAS_ALERTA` |
| **`.DXF` 3D (`3DFACE`)** | AutoCAD / CADCraft 3D | Layers `01_MUROS_3D`, `02_OBSTACULOS_3D`, `03_AEREOS_3D`, `03_AEREOS_ALERTA_3D`, `04_ACCESOS_3D`, `05_SUELO_3D`, `06_DXF_BASE` |
| **`.OBJ` (Wavefront)** | Blender, SolidWorks, 3D viewers | Grouped mesh (`g <group>`) scaled to `mm` or `m` (excludes guide planes) |
| **`.SCR`** | AutoCAD | Command script to draw the surveyed geometry automatically |
| **`.SVG`** | Printable sheet / reports | Vector plan with dimensions and imported DXF overlay |
| **`.CSV`** | Excel / tolerance checks | Project summary and DXF deviation table |
| **`.JSON`** | Backup & transfer | Full project backup importable across devices |
| **`.TXT`** | Service / support | Technical BLE diagnostic report and error log |

---

## Installation & Quick Start

### Quick Windows Download (no Node.js required)

Download the standalone **`Leica-DISTO-Field-Studio-v1.2.0-win-x64.exe`** from **[GitHub Releases](https://github.com/urtziDV/leica-disto-field-studio/releases/latest)**, double-click to run, and your browser will open at **`http://localhost:3456`** (Chrome or Edge recommended for Web Bluetooth).

### Run from Source

**Requirements:** **Node.js `>= 18.0.0`** (`25+` to build the `.exe`) and **Chrome** or **Edge** (Windows or Android for Web Bluetooth). No `npm install` needed.

```bash
git clone https://github.com/urtziDV/leica-disto-field-studio.git
cd leica-disto-field-studio

# Option 1: Windows launcher
start.bat

# Option 2: command line (Node.js or npm)
node server.js
# or:
npm start

# Optional (Node.js 25+): build standalone Windows executable into dist/
npm run build:exe
```

Open **`http://localhost:3456`** in Chrome or Edge.
For step-by-step instructions, read the **[Complete User Manual (EN)](docs/MANUAL_EN.md)**.

---

## Tests

```bash
npm test
# or directly:
node --test
```

Runs **44 unit tests** (`tests/`) covering geometry, BLE/Yeti, models, diagnostics, Leica error codes, DXF import/export & live rescaling, CAD bridge, and the 3D engine.

---

## Project Structure

```text
├── package.json            # Package metadata (v1.2.0, ESM, 0 dependencies)
├── CHANGELOG.md            # Version history (Keep a Changelog 1.1.0)
├── LICENSE                 # Apache License 2.0
├── README.md               # Main documentation (Spanish)
├── README.en.md            # Main documentation (English)
├── .github/workflows/
│   └── release.yml         # CI/CD: test, build .exe (Node SEA) & GitHub Release
├── scripts/
│   ├── sea-server.cjs      # Self-contained embedded server for the executable
│   └── build-exe.mjs       # .exe builder + SHA256SUMS.txt generator
├── server.js               # Zero-dependency local HTTP server + Windows CAD bridge
├── start.bat               # Windows double-click launcher
├── index.html              # Main PWA interface
├── styles.css              # Dark theme, grids, accordions & responsive layout
├── app.js                  # State management, events & module orchestration
├── sw.js                   # Offline Service Worker (disto-field-v14)
├── manifest.webmanifest    # Installable PWA manifest
├── icon.svg                # Vector app icon
├── disto-ble.js            # Web Bluetooth client + Leica Yeti protocol
├── disto-models.js         # DISTO model catalog + HID keyboard parser
├── disto-diagnostics.js    # Health evaluators & .TXT service report builder
├── disto-errors.js         # Official Leica error code index (156–340)
├── survey-geometry.js      # 2D geometry engine (meters)
├── canvas-view.js          # Interactive 2D SVG viewport with LOD for huge DXFs
├── dxf-importer.js         # ASCII DXF parser, dimensioning, snapping & live rescaling
├── dxf-exporter.js         # DXF R12 (AC1009) exporter
├── svg-exporter.js         # Printable SVG sheet exporter
├── cad-bridge.js           # Safe CAD bridge formatter & .SCR generator
├── mesh-3d.js              # 3D scene builder & .OBJ / DXF 3D exporters
├── view-3d.js              # Zero-dependency HiDPI Canvas 3D orbital viewer
├── project-store.js        # localStorage + IndexedDB persistence, demos & CSV/JSON
├── docs/
│   ├── MANUAL_ES.md        # User manual in Spanish
│   ├── MANUAL_EN.md        # User manual in English
│   └── screenshots/        # Real demo screenshots (1440×900)
└── tests/                  # 44 unit tests using node:test
```

---

## Versioning & Changelog

- Current version: **`v1.2.0`** (defined in [`package.json`](package.json)).
- Versioning scheme: **[Semantic Versioning 2.0.0](https://semver.org/)**.
- Full release history: see **[`CHANGELOG.md`](CHANGELOG.md)**.

---

## Contributing

1. Fork the repository and create a branch (`git checkout -b feat/my-improvement`).
2. Keep the architecture **zero-dependency** and follow **Conventional Commits** (`feat:`, `fix:`, `docs:`, `test:`).
3. Run `npm test` and confirm all **44+ tests** pass.
4. Open a Pull Request describing the change and update `CHANGELOG.md` under `[Unreleased]`.

---

## License

Licensed under the **[Apache License 2.0](LICENSE)**.

> *Note: "Leica" and "DISTO" are registered trademarks of Leica Geosystems AG. This is an independent tool not officially affiliated with Leica Geosystems.*
