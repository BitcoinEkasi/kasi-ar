# Kasi AR

Augmented-reality stories from our coast, by Bitcoin Ekasi. Live at **https://bitcoinekasi.github.io/kasi-ar/**

## Bartolomeu Dias's caravel, 1488 (`/dias/`)

Scan the compass token's QR code, or tap its NFC chip, to open **https://bitcoinekasi.github.io/kasi-ar/dias/**. No app is needed.

* **Sail on the compass token:** image tracking ([MindAR](https://github.com/hiukim/mind-ar-js)) puts the ship on the token's face. You can walk around it as long as the camera can see the token. It works in the browser on iPhone and Android.
* **Place it in your space:** [`<model-viewer>`](https://modelviewer.dev) hands the ship to ARKit Quick Look (iPhone) or ARCore / Scene Viewer (Android). It can sit on a table at 1:30 or stand full size (about 22 m). Once it is placed, no token is needed.
* There is also an interactive 3D viewer with 8 labelled parts and a timeline of the 1487–88 voyage.

The ship is an artist's reconstruction of a *caravela latina*, because no plans of Dias's ships survive.

### The token

| File | What it is |
|---|---|
| `dias/token/kasi-ar-compass-token.stl` | 3D print: Ø76 × 5 mm disc. The top has a Ø71 × 0.6 mm recess for the art sticker. In the floor of that recess is a Ø30.5 × 0.4 mm pocket for a 30 mm round NFC sticker, which the art covers. The bottom is flat, so it prints without supports. |
| `dias/token/kasi-ar-token-stickers-A4.pdf` | Six 70 mm art stickers. Print at 100% on **matte** sticker paper. |
| `dias/token/token-front.svg` / `.png` | The art. It is also the AR image target (`dias/token.mind`). |

**Assembly:** first stick the NFC tag in the centre pocket, then the art sticker over it.
**NFC:** use an NTAG213 or NTAG215 30 mm round sticker. Write one URL record, `https://bitcoinekasi.github.io/kasi-ar/dias/`, with the free *NFC Tools* app (iPhone or Android). Lock the tag only once you are sure, because locking can't be undone.
**No 3D printer?** Stick the art on thick card. Tracking and the QR code work the same.

### Rebuilding the assets (`tools/`)

```bash
npm i three@0.187 qrcode puppeteer-core
node tools/ship.mjs dias/models                                      # caravel GLBs (full size + 1:30)
node tools/token-art.mjs dias/token/token-front.svg https://bitcoinekasi.github.io/kasi-ar/dias/
node tools/render.mjs dias/token/token-front.svg dias/token/token-front.png 1200
node tools/stl.mjs dias/token/kasi-ar-compass-token.stl
```
If the art changes, recompile `dias/token.mind`. Either use the [MindAR compiler](https://hiukim.github.io/mind-ar-js-doc/tools/compile) with `token-front.png`, or serve `tools/compile-mind.html` next to the MindAR `dist/` folder and run `tools/compile-mind.mjs`. **Printed tokens are tied to this art and URL, so keep both stable.**

Vendored libraries: three.js r160 (MIT), MindAR 1.2.5 (MIT), model-viewer 4.4 (Apache-2.0). Their licences are in `vendor/`.
