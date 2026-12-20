# T-NGON NiimBlue design pilot

Editor engine based on NiimBlue, MIT, upstream commit
[937200ff498653d74924ca30d473318dfaf91bd9](https://github.com/MultiMote/niimblue/tree/937200ff498653d74924ca30d473318dfaf91bd9).
The app uses NiimBlue CustomCanvas, TextboxExt and Barcode with a separate T-NGON toolbar and a constrained template adapter. It does not import NiimBlue printer transports. See LICENSES.txt.

To rebuild, obtain that source version, put vite.tngon.ts in the repository root and tngon-designer.ts in src, install the pinned dependencies via npm ci --ignore-scripts, and run node_modules/.bin/vite build --config vite.tngon.ts. Publish the resulting niimblue-editor.js under the pilot asset directory.

The pilot page keeps its own saved layouts and named templates. Catalogue reads, PDF printing and MUNBYN Bluetooth packet format remain on the parent app. Editing or saving is not a print action. The production label page is not replaced by the pilot.

Open the pilot at https://tngon462.github.io/QR/intem-mavach-niim.html. Choose Thiết kế mẫu, check Xem bản in, then Lưu & dùng mẫu. Test a physical print and scan before using an altered layout at checkout.
