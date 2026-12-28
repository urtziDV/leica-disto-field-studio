# User Manual · Leica DISTO · Field Studio

<p>
  <a href="../README.en.md">← Back to README (EN)</a> ·
  <a href="MANUAL_ES.md">🇪🇸 Manual en español</a>
</p>

## Table of Contents

1. [Requirements & Quick Start](#1-requirements--quick-start)
2. [Connecting Your Leica DISTO](#2-connecting-your-leica-disto)
3. [2D Floor Plan Surveying](#3-2d-floor-plan-surveying)
4. [Importing, Rescaling & Dimensioning DXF Plans](#4-importing-rescaling--dimensioning-dxf-plans)
5. [3D Orbital Viewer & 3D Exports](#5-3d-orbital-viewer--3d-exports)
6. [BLE → AutoCAD / CADCraft Bridge (Windows)](#6-ble--autocad--cadcraft-bridge-windows)
7. [Exports & Backups](#7-exports--backups)
8. [BLE Monitor, Health Diagnostics & Leica Error Codes](#8-ble-monitor-health-diagnostics--leica-error-codes)
9. [Troubleshooting](#9-troubleshooting)

---

## 1. Requirements & Quick Start

- **Device:** **Windows** (10/11) PC or **Android** phone/tablet.
- **Browser:** **Google Chrome** or **Microsoft Edge** (required for Web Bluetooth).
- **Runtime:** **Node.js 18 or higher**.

### Starting the App
1. Double-click **`start.bat`** (Windows) or run `node server.js` in a terminal inside the project folder.
2. Open **`http://localhost:3456`** in Chrome or Edge.
3. *(Optional — Offline PWA)*: from the browser menu choose **Install app** to launch it as a standalone offline application in the field.
4. *(Updates)*: after updating project files, press **`Ctrl + F5`** to refresh the Service Worker cache.

> **Tip:** before heading onsite, click **`Cargar demo`** (Load demo) and **`Simular disparo`** (Simulate shot) to practice every workflow.

---

## 2. Connecting Your Leica DISTO

There are three ways to work with your laser meter:

### Option A — Web Bluetooth (BLE) *(recommended)*
1. Check the **Bluetooth icon on the DISTO screen**:
   - **Black:** free and ready for Web Bluetooth connection.
   - **Blue:** already paired to Windows or another app. **Remove it from Windows *Settings → Bluetooth*** until the icon turns black before connecting via BLE.
2. Click **`Conectar DISTO`** in the top bar. If your device is filtered out, use **`Todos BLE`**.
3. Once connected, the app automatically identifies the model (e.g., `D2G`, `X4-1`, `D5`, `S910`), reads the battery level, and subscribes to available GATT characteristics (including **Leica Yeti** serial commands on X4 units).
4. The live header pill (`d / θ / H`) updates on every laser shot.

### Option B — Bluetooth Keyboard (HID) *(universal)*
Use this if you prefer keeping the DISTO paired as a Bluetooth keyboard on Windows or Android:
1. Click **`Teclado HID`** in the top bar.
2. Choose the **default unit** (`m`, `mm`, or `cm`) in case your meter sends bare numbers.
3. Focus the input box in the `HID` bar and trigger a shot on the DISTO. The parser handles decimals, units (`mm`, `cm`, `m`), and tilt angles when included.

### Option C — Manual Input / Non-Bluetooth Devices (e.g., D410)
Type measurements directly into the **Perímetro**, **Plano DXF**, **Aéreos (Z)**, or **Suelo y Acc.** tabs, or use **`Simular disparo`** for testing.

### Routing Incoming Shots (`Destino DISTO`)
- **`Auto-trazar muro`**: each shot adds a wall segment in the selected direction.
- **`Raya DXF seleccionada`**: each shot updates the selected line from an imported DXF drawing.
- **`Solo lectura`**: logs readings in the BLE monitor without modifying the drawing.
- **`← DISTO` buttons**: click next to any numeric input field to arm it for the very next laser shot.

---

## 3. 2D Floor Plan Surveying

![2D Studio — Floor plan survey with perimeter, pillars, openings, and Z clearance alert](screenshots/01-studio-2d.png)

### Display Units
Switch cleanly between **`Milímetros (mm)`** and **`Metros (m)`** in the project bar. All internal geometry is stored in **meters** (`+X` East, `+Y` North, `+Z` Up); toggling units only changes display, input, and default export formatting.

### Perimeter
1. In the **`Perímetro`** sub-tab, pick a direction on the pad (`↑ 90°`, `← 180°`, `→ 0°`, `↓ 270°`) or enter an exact angle.
2. Keep **`Usar d·cos(θ)`** enabled to automatically project horizontal distance even on tilted shots.
3. With **`Auto-añadir disparo`** checked, every BLE shot draws the next wall segment; you can also type lengths and click **`Añadir tramo`**.
4. Click **`Cerrar polígono`** near `V0` to close the perimeter. **`Error cierre`** displays the closing gap.

### Diagonal Triangulation (Out-of-Square Walls)
For rooms or industrial bays that are not exact 90° rectangles:
1. Pick an **interior vertex** (`V1`, `V2`, …).
2. Measure the diagonal between the endpoints of the two adjacent walls (or click `← DISTO`).
3. Click **`Aplicar diagonal`**: the app solves the true interior angle via the law of cosines and rotates all following segments accordingly.

### Overhead Elements & Clearance Checks (`Aéreos (Z)`)
Track beams, overhead cranes, fire-protection pipes, HVAC ducts, and cable trays:
1. Set your **`Gálibo mín.`** threshold (e.g., `3500 mm`) and **`Techo/cubierta`** ceiling height (e.g., `6200 mm`).
2. Choose the **measurement mode**:
   - **Vertical directa:** straight-up shot (`Z_libre = h_ref + d`).
   - **Inclinada (Pointfinder):** computes `Z_libre = h_ref + d·sin(θ)` and horizontal offset `ΔXY = d·cos(θ)` along the entered **aim azimuth**.
3. Any element with `Z_libre < Gálibo mín.` is flagged in **red (`ALERTA`)** across the 2D plan, 3D viewer, **`Gálibo Z_min`** KPI, and the `03_AEREOS_ALERTA` DXF layer.

### Floor Obstacles & Wall Openings (`Suelo y Acc.`)
- **Floor obstacles:** rectangular or circular (`Ø`) columns, electrical cabinets, conveyors, or walkways placed by `(X, Y)` coordinates.
- **Openings / accesses:** dock doors, forklift entrances, conveyor line openings, or windows placed along any wall segment using offset + width.

---

## 4. Importing, Rescaling & Dimensioning DXF Plans

![DXF sub-tab — Import, live unit rescaling, calibration, and line dimensioning](screenshots/03-plano-dxf.png)

1. Click **`Cargar DXF`** in the project bar (or open the **`Plano DXF`** sub-tab).
2. Supports **ASCII DXF (`R12`–`R2018`)** entities: `LINE`, `LWPOLYLINE`, `POLYLINE`, `CIRCLE`, `ARC`, `TEXT`, and `MTEXT` (`BLOCKS` are skipped to avoid duplicate geometry).
3. **Massive drawings:** real-world drawings with hundreds of thousands of lines are persisted in **IndexedDB** (avoiding `localStorage` quota limits), framed using outlier-resistant bounds, and rendered via **length-bucketed SVG LOD** so panning and zooming stay smooth.

### Fixing DXF Scale Live
> **Common AutoCAD gotcha!** Default `acad.dwt` templates often leave `$INSUNITS = 1` (**inches**) in the DXF header even when the drawing was drafted in millimeters. A real **`650 mm`** column then imports as **`16510 mm`** (`650 × 25.4`).

Fix it instantly **without re-importing**:
- **Switch the DXF unit:** at the top of **`Plano DXF`**, change the dropdown from `in (pulg.)` to **`mm`** (or **`m`**). A yellow banner highlights drawings detected as inches or feet.
- **Calibrate from one known line:** click any line with a known real dimension (e.g., a `650 mm` column), type `650` in **`Medida manual`**, and click **`Calibrar escala`**. All lines, circles, arcs, and texts rescale immediately while preserving any real DISTO shots you already captured.

### Dimensioning & Checking Lines with the DISTO
1. Click a line directly on the canvas or pick it from the side list (offscreen lines auto-center in the viewport).
2. Under **`Al medir`**, choose:
   - **`Solo acotar / verificar`**: records the measured value and shows deviation `Δ = measured − nominal` in green (OK) or red (beyond **`Tolerancia alerta`**).
   - **`Redimensionar raya`**: resizes the geometry around anchor **`P1 (verde)`** or **`P2 (naranja)`** and propagates movement to connected corners (`2 mm` snap tolerance).
3. Use **`Restaurar geom.`** to revert to original coordinates, **`CSV cotas`** to export deviations, or **`Quitar DXF`** to remove the overlay.

---

## 5. 3D Orbital Viewer & 3D Exports

![3D orbital viewer showing translucent walls, overhead clearances, Z guide plane, and OBJ/DXF 3D exports](screenshots/02-visor-3d.png)

Click **`Visor 3D`** on the canvas toolbar to convert your 2D survey (and optional DXF overlay) into an interactive offline 3D scene.

### Camera Controls
- **Left-drag / touch drag:** orbit around the model.
- **`Shift + drag` or right-drag:** pan.
- **Mouse wheel:** zoom.
- **Quick views:** **`Iso`**, **`Planta`** (Top), **`Alzado`** (Front), **`Perfil`** (Side), and **`Encuadrar`** (Fit).

### 3D Controls
- **`Alambre` (Wireframe):** render edges only.
- **`Plano Z`:** toggle the translucent red minimum-clearance guide plane (`Z_min`).
- **`Extruir DXF`:** extrude imported DXF lines up to ceiling height (up to 400 lines, prioritizing measured ones).
- **`Muros` slider:** adjust wall opacity to inspect interiors clearly.
- **Quick exports:** **`.OBJ`** and **`DXF 3D`** (`3DFACE` by layer, ready for AutoCAD/CADCraft).

---

## 6. BLE → AutoCAD / CADCraft Bridge (Windows)

![Active CAD Bridge toolbar with live telemetry pill after a simulated shot](screenshots/04-puente-cad.png)

Streams every BLE measurement as keystrokes directly into the active **AutoCAD** or **CADCraft** command prompt:

1. Start the app on Windows via `start.bat` or `node server.js`.
2. Click **`Puente CAD`** in the top bar.
3. Configure:
   - **Output value:** *Horizontal `d·cos(θ)`*, *Direct `d`*, *Vertical `Δh`*, or *Polar `@d<ang`*.
   - **Units, decimals, and decimal separator:** use `.` for AutoCAD/CADCraft or `,` for Excel.
   - **Offset (mm):** add or subtract a fixed offset (e.g., reference plate thickness).
   - **Trailing key:** `Enter`, `Tab`, or `None`.
4. Click **`Probar en 3 s`**, switch focus to AutoCAD/CADCraft's command bar (or Notepad), and verify the test value types in.
5. Every subsequent BLE shot now types automatically into your CAD software.

> **Security:** the local `/api/type-cad` endpoint enforces a strict numeric/polar whitelist (`@ 0-9 . , + - < >` and space) and rejects arbitrary strings.

---

## 7. Exports & Backups

From the **`Exportar`** sub-tab (or quick toolbar buttons):

- **`.DXF` R12 (`AC1009`):** compatible with AutoCAD & CADCraft; choose `mm` or `m` and optionally elevate overhead elements to their **real Z coordinate**.
- **`.OBJ` / `DXF 3D (3DFACE)`:** 3D exports for CAD, robotics cell layout, or visualization tools.
- **`.SCR`:** AutoCAD command script to redraw the surveyed plan automatically.
- **`.SVG`:** printable vector sheet with dimensions and DXF overlay.
- **`.CSV`:** spreadsheet summary (area, perimeter, clearances, and deviations).
- **`.JSON`:** complete project backup portable across computers.

---

## 8. BLE Monitor, Health Diagnostics & Leica Error Codes

### BLE Monitor & Health Diagnostics

![Connection & Diagnostics — Live KPIs, health checks, and grouped BLE remote commands](screenshots/05-diagnostico-ble.png)

Open the **`Monitor BLE y Diagnóstico`** tab for:
- **Live telemetry:** direct distance, tilt angle, slope (`%`), horizontal distance, and vertical rise `Δh`.
- **Traffic-light diagnostic cards (`OK / AVISO / FALLO`):**
  1. **Link & Metadata:** model, serial number, firmware, BLE battery, and subscribed GATT channels.
  2. **Laser Test:** checks laser emitter/receiver response.
  3. **360° Inclinometer Test:** confirms live angular sensor variation while tilting the device.
  4. **Repeatability (5 shots):** computes average, max–min range, and deviation to validate accuracy.
- **Leica Fault History:** logs any error codes emitted during the session.
- **Remote Commands & Recovery:** quick buttons for Yeti commands (`getSoftwareVersion app`, `raiseEvent 300/10/11/12`), classic serial commands (`g`, `o`, `p`, `c`), direct reads (`010d`, `0110`), and **`Reconectar GATT`**.
- **`.TXT` Service Report:** downloadable or copyable report summarizing metadata, GATT channels, faults, and test results — ready to attach to Leica support tickets.

### Help & Leica Error Codes

![Help & Errors — Quick hardware button guide and searchable Leica error code index](screenshots/06-ayuda-errores.png)

Open **`Ayuda y Errores`** for:
- Quick hardware button guide (including unlocking the keypad via **`ON/DIST` + `=`**).
- Full Leica DISTO compatibility table.
- **Searchable, filterable index of official Leica error codes (`156`–`340`)** with causes and fixes (e.g., `204`, `220`, `240`, `252`, `255`, `256`, `260`, `301`, `330`).

---

## 9. Troubleshooting

| Issue | Likely Cause | Fix |
| :--- | :--- | :--- |
| **DISTO does not show up in `Conectar DISTO`** | Bluetooth icon is **blue** (paired to Windows) or browser lacks Web Bluetooth | Remove the DISTO from Windows *Bluetooth* settings until the icon turns **black**. Use **Chrome/Edge** at `http://localhost:3456`, try **`Todos BLE`**, or switch to **`Teclado HID`**. |
| **DXF dimensions are 25.4× too large** | AutoCAD exported `$INSUNITS = 1` (inches) | In **`Plano DXF`**, switch the unit dropdown from `in (pulg.)` to **`mm`**, or click **`Calibrar escala`** using one known line. |
| **Huge DXF does not appear or feels slow** | Stale Service Worker cache or distant outlier geometry | Hard-reload with **`Ctrl + F5`** (loads cache `v11`), click **`Encuadrar`**, or pick any line from the list to center on it. |
| **PC reports `3%` battery with fresh batteries** | Windows BLE cache, `1.2 V` NiMH rechargeables, or internal voltage drop | Try fresh `1.5 V` alkaline cells; if the DISTO screen shows full battery and `i255` persists, suspect an internal laser/power fault. |
| **Changes do not show after updating files** | Cached Service Worker | Press **`Ctrl + F5`** in Chrome/Edge to force-reload. |
| **Error `i255` (received signal too weak)** | Dark/glossy target, dirty lens, or faulty laser emitter | Clean the lenses, aim at a matte light surface (or target plate), and confirm a visible laser dot. If no dot appears, save the diagnostic `.TXT` report. |
