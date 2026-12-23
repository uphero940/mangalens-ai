MangaLens AI — A V1 (iPad Air 4 prototype)

WHAT IT DOES
- Lets you select a manga page image/screenshot.
- Runs Tesseract OCR in the browser.
- Runs NLLB-200 translation locally in the browser (no inference API).
- Displays Thai translation overlays and a text list.

IMPORTANT LIMITATIONS
- This is a standalone web app, not a Safari extension. Safari web apps cannot inspect another Safari tab's MangaDex DOM or image pixels. For now, take a screenshot / save an image from MangaDex and select it here.
- First use requires internet to download JavaScript libraries and model weights. The browser cache is used for reuse, but iPadOS may evict cached data. A truly offline package requires bundling all runtime files and model weights locally.
- NLLB-200 distilled 600M is not a tiny model. Its ONNX files can be large (hundreds of MB to >1 GB depending on quantization). iPad Air 4 has limited memory; Safari may terminate the tab. This prototype intentionally uses WASM CPU for compatibility, not guaranteed speed.
- OCR grouping is basic; manga speech bubbles, vertical text, stylized fonts, and sound effects may be detected imperfectly.
- Text overlays cover detected line boxes only; they do not erase original lettering cleanly. This is a first prototype, not polished typesetting.

HOW TO RUN
1. Upload the folder contents to a static HTTPS host (for example GitHub Pages).
2. Open the HTTPS page in Safari on iPad.
3. Add to Home Screen if desired.
4. Select a Manga screenshot, tap OCR, then Translate.
5. Keep internet on for first model download.

No API key is used. Translation inference is performed on-device after model download.
