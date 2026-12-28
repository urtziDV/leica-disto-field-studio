# Changelog

Todos los cambios notables de **Leica DISTO · Field Studio** se documentan en este archivo.

El formato está basado en [Keep a Changelog 1.1.0](https://keepachangelog.com/es-ES/1.1.0/) y este proyecto sigue [Semantic Versioning 2.0.0](https://semver.org/lang/es/).

## [Unreleased]

## [1.2.0] - 2026-12-28

### Added
- **Ejecutable autónomo de Windows (`.exe`) sin instalar Node.js** (`scripts/sea-server.cjs`, `scripts/build-exe.mjs`, `npm run build:exe`):
  - Empaquetado nativo con **Node.js 25 SEA** (`--build-sea`) incluyendo los 19 recursos web/PWA embebidos en memoria.
  - Apertura automática del navegador en `http://localhost:3456` (salta automáticamente a puertos `3457`–`3465` si está ocupado), puente CAD de Windows integrado y generación de `SHA256SUMS.txt`.
- **Pipeline automatizado de GitHub Releases** (`.github/workflows/release.yml`): al publicar cualquier tag `v*`, ejecuta los tests, compila el `.exe`, realiza un *smoke test* HTTP y publica la Release oficial con el binario y `SHA256SUMS.txt`.

## [1.1.0] - 2026-12-28

### Added
- **Reescalado DXF en vivo y calibración de escala** (`dxf-importer.js`, `index.html`, `app.js`):
  - Exportación de `UNIT_TO_METERS` y nueva función `rescaleCadPlan({ targetUnit, factor })` que reescala líneas, círculos, arcos, textos y `boundingBox` preservando las mediciones reales ya tomadas con el DISTO.
  - Opciones `in (pulg.)` y `ft (pies)` en el selector de unidad DXF con aviso visual (`#cadScaleInfo`) para archivos AutoCAD con `$INSUNITS = 1` (`×25,4`) o `$INSUNITS = 2` (`×304,8`).
  - Botón **`Calibrar`** para ajustar la escala de todo el DXF tomando como referencia una sola raya conocida.
  - Nuevo test unitario para `$INSUNITS = 1` (`16,51 m → 0,65 m`) y calibración por factor (`tests/dxf-importer.test.mjs`).
- **Documentación bilingüe y metadatos estándar**:
  - `README.en.md` (espejo completo en inglés de `README.md`).
  - Manuales de usuario completos: `docs/MANUAL_ES.md` y `docs/MANUAL_EN.md`.
  - `package.json` (`v1.1.0`, `"type": "module"`, sin dependencias, `engines.node >= 18`).
  - `CHANGELOG.md` siguiendo *Keep a Changelog 1.1.0* y *SemVer 2.0.0*.
  - 6 capturas reales de demostración (`1440×900`) en `docs/screenshots/` integradas en `README.md`, `README.en.md`, `docs/MANUAL_ES.md` y `docs/MANUAL_EN.md`.

### Changed
- **Reorganización completa de la interfaz** (`index.html`, `styles.css`):
  - Cabecera superior estructurada en 3 grupos claros (telemetría/estado, conectar/desconectar y modos secundarios `Todos BLE`, `Teclado HID`, `Puente CAD`, `Simular`).
  - Pestañas principales renombradas a **Estudio 2D / 3D**, **Conexión y Diagnóstico** y **Ayuda y Errores**.
  - Barra de proyecto consolidada en una sola fila con selector de proyectos en línea única (`ellipsis`).
  - Leyenda movida debajo del lienzo para que las barras 2D y 3D quepan limpiamente en una fila.
  - Inspector lateral organizado en tarjetas (`.ui-section`), rejillas uniformes de botones (`.btn-grid-2` / `.btn-grid-3`) y acordeones `<details>` para opciones secundarias.
  - Botones de **Comandos remotos y recuperación BLE** renombrados en español claro y agrupados por función (**Láser y disparo** / **Lectura y control avanzado X4 / Yeti**), manteniendo el comando crudo en el tooltip.
  - **Índice de códigos de error Leica** reubicado justo debajo de la guía rápida de botones en **Ayuda y Errores**.
  - Paneles **Log crudo BLE** y **Guía rápida de conexión** convertidos en desplegables `<details>`.
- **Visor 3D optimizado para DXF masivos** (`view-3d.js`, `mesh-3d.js`):
  - Rejilla del suelo 3D con paso adaptativo 1-2-5, trazado agrupado en un solo `stroke()` y tope de `60` líneas por eje.
  - Mayor contraste visual en aristas DXF sin medir sobre `Z = 0` (`#94a3b8`, grosor `1.1`).
- **`manifest.webmanifest`** actualizado al nombre y descripción completos de **Leica DISTO · Field Studio**.
- **Service Worker (`sw.js`)** actualizado hasta `disto-field-v14`.

### Fixed
- **Visibilidad del Visor 3D** (`app.js`, `styles.css`): `#surveySvg` (`SVGSVGElement`) no implementaba la propiedad `.hidden`, por lo que permanecía visible y empujaba `#survey3dCanvas` fuera de `.canvas-wrap`. Se corrigió usando `toggleAttribute('hidden')`, `.is-hidden`, `style.display` y posicionamiento absoluto superpuesto dentro de `.canvas-wrap`.
- **Salto de línea en etiquetas de formulario** (`.field-label`) para evitar que `Tolerancia alerta (mm)` y `Medida manual (mm)` se partieran en 3 líneas.
- **Acordeones `<details>` en columnas flex** (`flex: 0 0 auto` en `.ui-section` y `.ui-details`) para evitar que quedaran colapsados al expandirse.
- **Píldora vacía `#modelBadge`** en **Conexión y Diagnóstico** cuando no hay dispositivo conectado (`.model-badge[hidden] { display: none !important; }`).

## [1.0.0] - 2026-12-28

### Added
- **Lanzamiento inicial de Leica DISTO · Field Studio** (PWA local sin dependencias, offline en Windows y Android):
  - Servidor HTTP local en Node.js (`server.js`, `127.0.0.1:3456`) con puente de teclado opcional hacia **AutoCAD / CADCraft** (`/api/bridge-status`, `/api/type-cad`) y lanzador `start.bat`.
  - Cliente **Web Bluetooth** (`disto-ble.js`) compatible con servicio Leica `3ab10100`, metadatos DIS (`0x180a`), paquete compuesto `010d`, P2P `010f`, IMU `0110`–`0111` y protocolo serie **Leica Yeti** (`0120`–`0122`).
  - Catálogo de modelos **Leica DISTO** (`disto-models.js`: `D2G`, `D2`, `D1`, `D110`, `D5`, `D510`, `D810`, `X3`, `X4/X4-1`, `X6`, `S910`) y parser para **modo Teclado HID**.
  - Motor geométrico 2D (`survey-geometry.js`) y lienzo SVG interactivo con **LOD por longitud**, caché `WeakMap`, encuadre robusto resistente a atípicos y `focusLineIfOffscreen()` (`canvas-view.js`) para DXF de cientos de miles de líneas.
  - Importador **DXF ASCII** (`dxf-importer.js`, `R12`–`R2018`) con persistencia en **IndexedDB** (`project-store.js`), acotación y redimensionado con propagación de `2 mm`.
  - Generador de escenas y mallas 3D (`mesh-3d.js`: `.OBJ` y `DXF 3D` con `3DFACE`) + visor orbital 3D en Canvas HiDPI (`view-3d.js`).
  - Exportadores **DXF R12** (`dxf-exporter.js`), **SVG** (`svg-exporter.js`), **SCR** (`cad-bridge.js`), **CSV** y **JSON**.
  - Panel de **Diagnóstico y Salud del DISTO** (`disto-diagnostics.js`) e **Índice de códigos de error oficiales Leica `156`–`340`** (`disto-errors.js`).
  - Suite inicial de **43 pruebas unitarias** con `node:test` (`tests/`).
  - Licencia **Apache 2.0** (`LICENSE`).

[Unreleased]: https://github.com/urtziDV/leica-disto-field-studio/compare/v1.2.0...HEAD
[1.2.0]: https://github.com/urtziDV/leica-disto-field-studio/compare/v1.1.0...v1.2.0
[1.1.0]: https://github.com/urtziDV/leica-disto-field-studio/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/urtziDV/leica-disto-field-studio/releases/tag/v1.0.0
