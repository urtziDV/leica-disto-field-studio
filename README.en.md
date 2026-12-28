<div align="center">
  <img src="icon.svg" alt="Leica DISTO Field Studio" width="76" height="76">

  # Leica DISTO · Field Studio

  **Zero-dependency, 100% offline local PWA for Leica DISTO 2D/3D surveys, massive DXF dimensioning, and direct AutoCAD / CADCraft integration.**

  <p>
    <a href="README.md">🇪🇸 Español</a> ·
    <a href="README.en.md"><strong>🇬🇧 English</strong></a> ·
    <a href="docs/MANUAL_ES.md">📘 Manual de usuario (ES)</a> ·
    <a href="docs/MANUAL_EN.md">📗 User Manual (EN)</a>
  </p>

  <p>
    <img src="https://img.shields.io/badge/License-Apache%202.0-blue.svg" alt="Apache 2.0">
    <img src="https://img.shields.io/badge/Dependencies-0-brightgreen.svg" alt="Zero Dependencies">
    <img src="https://img.shields.io/badge/Node.js-18%2B-339933?logo=node.js&logoColor=white" alt="Node.js 18+">
    <img src="https://img.shields.io/badge/Web%20Bluetooth-BLE%20%2F%20HID-0082FC?logo=bluetooth&logoColor=white" alt="Web Bluetooth">
    <img src="https://img.shields.io/badge/PWA-100%25%20Offline-5A0FC8" alt="Offline PWA">
    <img src="https://img.shields.io/badge/Tests-44%2F44%20OK-success" alt="44/44 Tests Passing">
  </p>
</div>

---

## What is Leica DISTO · Field Studio?

A lightweight field workstation that runs directly in **Chrome or Edge** (**Windows and Android**) with zero npm packages and no internet connection required. Designed for both **residential floor plans** and **industrial engineering** (robotics cells, palletizing layouts, overhead clearance checks, and warehouse verification in **AutoCAD** or **CADCraft**).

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

## Key Features

- **Universal Leica DISTO Connectivity (BLE / Yeti / HID)**
  - Automatic model detection, battery readout, and DIS metadata (`0x180a`).
  - Full support for the Leica GATT service (`3ab10100`, `010d`, `010f`, `0110`–`0112`, `0120`–`0122`) and **Leica Yeti** serial-over-BLE commands (`getSoftwareVersion app`, `raiseEvent`).
  - **Bluetooth Keyboard (HID) mode** for any DISTO paired as a keyboard on Windows or Android.
- **BLE → AutoCAD / CADCraft Bridge (Windows)**
  - Local API inside `server.js` (`/api/bridge-status`, `/api/type-cad`) that types every BLE shot straight into the active CAD window in *horizontal*, *direct*, *vertical*, or *polar* (`@d<ang`) format, protected by strict character whitelisting.
- **2D Studio & Massive Real-World DXF Dimensioning**
  - Clean **`Millimeters (mm)` | `Meters (m)`** display toggle (internal geometry stored in meters, right-handed `+X` East, `+Y` North, `+Z` Up).
  - Direction pad, horizontal projection `d·cos(θ)`, polygon auto-close, diagonal triangulation, floor obstacles, wall openings/doors, and **overhead elements with minimum clearance (`Z_min`) alerts**.
  - **ASCII DXF importer** (`R12`–`R2018`) engineered for drawings with **hundreds of thousands of lines**: **IndexedDB** storage, outlier-resistant framing, **bucketed SVG LOD rendering**, and automatic focus when picking a line from the list.
  - **Live unit rescaling & calibration**: instantly fixes DXFs saved in inches (`$INSUNITS = 1`, `×25.4` factor) by switching to `mm`/`m` or calibrating the whole drawing from **one known line**.
- **Zero-Dependency 3D Orbital Viewer**
  - Instant 2D → 3D conversion on a HiDPI 2D Canvas (no Three.js, no CDN).
  - Quick presets (**Iso**, **Top**, **Front**, **Side**), **Wireframe**, minimum clearance **Z Plane**, **Extrude DXF**, and wall opacity slider.
  - Controls: drag (orbit), `Shift + drag` / right-drag (pan), wheel (zoom).
- **DISTO Health Diagnostics & Leica Error Code Index**
  - Traffic-light checks for link/metadata, laser firing test, 360° inclinometer test, 5-shot repeatability test, BLE recovery commands, and an exportable `.TXT` service report.
  - Searchable, filterable index of **official Leica DISTO error codes (`156`–`340`)**.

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

## Quick Start

**Requirements:** **Node.js 18+** and **Chrome** or **Edge** (Windows or Android for Web Bluetooth).

```bash
# Option 1: Windows launcher
start.bat

# Option 2: command line
node server.js
```

Open **`http://localhost:3456`** in Chrome or Edge.
For step-by-step instructions, read the **[Complete User Manual (EN)](docs/MANUAL_EN.md)**.

### Running Tests

```bash
node --test
```

Runs **44 unit tests** (`tests/`) covering geometry, BLE/Yeti, models, diagnostics, Leica error codes, DXF import/export & live rescaling, CAD bridge, and the 3D engine.

---

## Project Structure

```text
├── server.js               # Zero-dependency local HTTP server + Windows CAD keystroke bridge
├── start.bat               # Windows double-click launcher
├── index.html              # Main PWA interface
├── styles.css              # Dark theme & responsive layout
├── app.js                  # State management, events & module orchestration
├── sw.js                   # Offline Service Worker (disto-field-v11)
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
│   └── MANUAL_EN.md        # User manual in English
└── tests/                  # 44 unit tests using node:test
```

---

## License

Licensed under the **[Apache License 2.0](LICENSE)**.

> *Note: "Leica" and "DISTO" are registered trademarks of Leica Geosystems AG. This is an independent tool not officially affiliated with Leica Geosystems.*
