# Stitchboard guide

[Open Stitchboard](https://pashawnn.github.io/stitchboard/) · [Back to README](../README.md)

## Using the editor

**Project** contains New, Open, Save, Save as, and Export. **Edit** contains Undo, Redo, Import image, Document properties, and App settings.

- Set distance between hole centers (cross pitch) and hole diameter in **Edit → Document properties**. New projects default to 3 mm and 1.8 mm. **Edit → App settings** stores changed defaults in this browser's local storage.
- Paint, Erase, Fill, Eyedropper and Line show stitch types and the document palette below the tools. Pan hides these controls. Use the palette to add colors from the DMC or Anchor catalog. Selecting a palette color chooses it for painting. **↔** replaces a color throughout the project. An unused color can be removed. **Eyedropper** selects the color of an existing stitch. The symbol button beside each palette color shows its chart symbol and opens a picker to change it. Symbol choices are saved with the project.
- Paint full or half crosses on cells. The **Line** tool connects grid intersections. **Erase** removes a cell stitch or a line at the clicked location. Slide two fingers on a trackpad to pan, or drag with the Pan tool. Pinch or use Ctrl + scroll to zoom around the pointer. The bottom bar has + and − controls for zooming around the center. **Fit** recenters the canvas at 100% of its fitted size. The other three buttons toggle hole centers, the shape guide, and grid lines.
- Use **Render** above the canvas to switch between Cross (thread-like Xs), Pad (textured color cells), Flat (solid color cells), and Symbol (monochrome marks with a palette legend). Rendering is a view preference. The project geometry and DXF are the same in every mode.
- Select **Shape tool** to show shape settings below the tools. Choose a rectangle or ellipse, set its physical width and height, then drag inside its dashed outline. Hiding **Shape guide** only hides that outline. Choose **None** to deactivate the shape. The canvas pans independently. Stitches outside the shape remain in the project until you choose **Remove hidden stitches**.
- Open **Project → Export → DXF template** to review the outer contour and unique holes, then choose **Download DXF**. The export contains one smoothed, closed outer cut path and one circle per required hole, in millimeters. Preview and DXF use the same contour. It does not create internal cutouts. The outline offset and corner radius default to 2 mm plus the hole diameter. Use **Edit → Document properties** to unlink either measurement and type a custom value. **Edit → App settings** controls the defaults for new charts.
- **Open**, **Save**, and **Save as** use native file dialogs in supporting browsers. Other browsers use file upload/download. Project files use the `.stitchproj` JSON format. The app also keeps a local recovery copy of unsaved work.

## Redraw from an image

1. Choose **Edit → Import image** and select a PNG, JPEG, or WebP file. Set the number of chart columns and rows on the alignment screen. You can add rows or columns there without restarting the import.
2. Click the top-left, top-right, bottom-right and bottom-left grid intersections in that order. Each must sit on a crossing of grid lines. The four points initially represent the corners of the document grid. Edit their grid column and row values if the image shows only part of the chart. When you expand the chart, corner points on the previous right or bottom edge move to the new edge automatically.
3. To count cells automatically, place the four corners, then choose **Pick one-cell point** and click the grid intersection one column right and one row down from the top-left corner. The app estimates both dimensions, updates the fields, and keeps that point as an alignment anchor. Check the counts and adjust them if needed.
4. Inspect the blue grid preview on the image. Add further correction points at known grid intersections where the preview drifts. Set each point's grid column and row, then click its position in the image. Use the image zoom slider for precise placement.
5. Choose **Use alignment**. The image appears above the editor when the tracing area is taller than it is wide, and on the left otherwise. Both panes use the same cell scale. Hover an editor cell to highlight it on the image. Cells with drawn stitches have bright yellow outlines on the image. Both panes share their center and zoom. Drag the reference image or use Pan in the editor to move both. Trackpad pan and pinch work in either pane. Use **Edit alignment** to adjust the points later.

The first four points define a perspective transform. Extra points add a smooth local correction for curved or uneven distortion. The source image and alignment points are embedded in the `.stitchproj` file so the split view reopens with the project. Large image projects may exceed the browser's local recovery storage. Use **Save** for a portable copy.

## Print or share a chart

Choose **Project → Export → Download PDF** to save an A4 chart or **Print / view PDF** to open it in your browser’s PDF viewer. The chart uses the document symbols. Its key lists each visible color, swatch, code, name, and counts of full crosses, half crosses, and lines. Large charts are split into numbered sheets with row and column ranges. SVG and PNG are also available.

## Scope and limits

Image tracing is manual. Alignment places the source under a grid so you can redraw stitches in the editor. It does not automatically detect colors or stitches or restore detail lost to blur. The contour is sampled at 0.18–0.4 mm resolution. Very large layouts may exceed the preview limit. Screen thread colors are approximations. See the [DMC](https://flossgrid.app/dmc/) and [Anchor](https://flossgrid.app/anchor/) catalog sources. Verify physical dimensions and cut settings in the application you use with the DXF before making a template.
