# Stitchboard

Design cross-stitch patterns, trace a photographed chart, and turn your design into a drilling template with dimensions in millimeters.

**[Open Stitchboard](https://pashawnn.github.io/stitchboard/)** · [User guide](docs/guide.md)

Stitchboard runs in your browser. Patterns and reference images stay on your device. Save a `.stitchproj` file to keep an editable copy, including the original image and its alignment points.

## What you can do

- **Draw a pattern.** Paint full and half crosses, connect grid intersections with lines, and assign a symbol to each DMC or Anchor color.
- **Trace an image.** Mark four grid intersections to correct perspective. Add points to straighten local distortions, then redraw the pattern in synchronized panes.
- **Fit a design.** Set the width and height of a rectangle or ellipse in millimeters and drag it over the chart.
- **Make a template.** Preview the holes and smoothed outer contour before exporting a DXF. Stitches that share a grid intersection share one hole.

## Export a design

Choose **Project → Export** and select a format.

| Format | Output |
| --- | --- |
| PDF | Printable A4 chart with symbols, a color key and stitch counts. Large charts span numbered pages. |
| SVG or PNG | A vector or raster image of the pattern. |
| DXF | A full-size drilling template with one circle per hole and a closed outer contour. |

New projects start with **3 mm** between hole centers and a **1.8 mm** hole diameter. Change these in **Edit → Document properties** for the current chart or **Edit → App settings** for future projects.

The interface follows your browser’s language preferences. Choose **English** or **Русский** under **Edit → App settings → Language** or **Правка → Настройки приложения → Язык**.

## Local development

Use Node.js 22.12 or later and npm.

```sh
git clone https://github.com/PashaWNN/stitchboard.git
cd stitchboard
npm ci
npm run dev
```

Open the URL Vite prints. Run `npm test` to check the editor logic and `npm run build` to generate the static site in `dist/`. The [Pages workflow](.github/workflows/deploy.yml) runs both checks and publishes successful builds from `main`.

The app uses React and TypeScript. [Core functions](src/core/) handle patterns, geometry and DXF generation. [Browser adapters](src/platform/) handle files, reference images and PDFs. [UI components](src/ui/) handle interaction and canvas rendering.

## Credits

The [DMC](https://flossgrid.app/dmc/) and [Anchor](https://flossgrid.app/anchor/) catalogs use approximate screen colors from FlossGrid. Russian PDF exports use [DejaVu Sans](public/DejaVu-LICENSE.txt).
