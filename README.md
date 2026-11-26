# GR Panorama v2.2 MAX

Continuation of GR Panorama v2.1 MAX. A static, browser-local panorama stitcher for ordered, overlapping photographs. Independent project; not affiliated with RICOH.

## Use

[Open GR Panorama](https://scarletrain829.github.io/GR-Panorama/)

Serve the directory over HTTP(S), import at least two photographs, arrange them in capture order, select a projection/focal length, and stitch. Keep the tab in the foreground. Download the JPEG or use the system share sheet where supported. The built-in sample button imports synthetic test pictures and selects plane projection.

- **MAX** retains the central reference photograph's native pixel density. No application-level total pixel cap or silent JPEG edge downscaling. Rectification, interpolation and optional cropping still occur; this is not lossless source-pixel copying.
- Optional 12–200 MP budgets are user-selected reductions, not MAX limits.
- JPEG uses quality-95 quantisation, 4:4:4 colour, incremental baseline coding and a dedicated worker when available. Single-edge compatibility limit is 65,500 pixels.
- Auto export selects uncompressed RGB **BigTIFF** if either JPEG edge is too large. Explicit JPEG mode reports an error instead of reducing the image. BigTIFF is also selectable for smaller images. BigTIFF requires a compatible reader; the iOS Photos app and Safari preview are not guaranteed to support it.
- JPEG, PNG and WebP use the browser's native decoder. HEIC/HEIF depends on browser support. DNG and other raw camera formats are not decoded.
- No third-party dependencies, analytics, uploads, CDN assets or server processing. Sample pictures are generated test patterns. Local photo bytes remain in the browser.

## Implementation

- `app.js`: sequential imports, object URL lifecycle, EXIF-aware browser decoding, UI state, overlap exposure estimation and pipeline.
- `core.js`: Harris/BRIEF features, mutual ratio matching, cancellable RANSAC, symmetric reprojection checks, affine/homography selection and crop rectangle solver.
- `geometry.js`: cylindrical projection, geometric crop mask and bounded original-resolution source tile cache.
- `render.js`: low-resolution dynamic-programming overlap seams, narrow smooth feathering, linear-light floating-point accumulation, original-resolution strip rendering, small preview.
- `codec.js`: incremental JPEG and 64-bit BigTIFF encoders.
- `encoder-worker.js` / `encoder-client.js`: transferable strips, worker cancellation and main-thread compatibility fallback.

Projection assumes an ordered, mostly horizontal or vertical sweep. Set the correct 35 mm equivalent focal length for cylindrical projection (28 mm GR III/IV; 40 mm GR IIIx). Overlap about 35–50%; lock exposure, focus and white balance where possible. Flat low-texture skies, strong parallax, moving objects, large perspective changes, mixed cameras and closed 360° panoramas can fail or produce artefacts. There is no global bundle adjustment or full multiband blending.

## Memory and compatibility

The output is never placed in a full-resolution canvas. Rendering normally uses about a one-megapixel strip, 32 cached 1024 × 128 source tiles (about 16 MiB), one decoded source image at a time and a small preview. Very wide rows may require more than the strip target. Native image decoder caches and the accumulated output Blob still consume memory/storage. This is **not** an unlimited-memory guarantee: Safari can terminate a tab under pressure, especially with very large sources/BigTIFF. Keep the page foregrounded; optionally choose a smaller output budget if necessary. Export is 8-bit sRGB, without copied EXIF/GPS; wide-gamut/HDR source range is not preserved.

No reliance on OffscreenCanvas, SharedArrayBuffer, File System Access API, cross-origin isolation or createImageBitmap. Canvas/context and decoder failures are surfaced. Native HEIC and iOS share-sheet behaviour need real-device validation.

## Development and tests

Node 20+ and Python 3 with Pillow and NumPy are required only for tests, not runtime.

```sh
python3 tests/make-fixtures.py
node tests/numerics.mjs
python3 tests/check-codecs.py
sh scripts-build.sh
```

`dist/` contains the deployable static site. Root `index.html` also works when served with its neighbouring scripts and samples. Opening an HTML attachment in Files/Quick Look is not equivalent to visiting an HTTPS page.

See [TESTING.md](TESTING.md) for observed checks and outstanding Safari/device tests.

## GitHub Pages

The included workflow builds `dist/` and publishes it through GitHub Pages. Enable **Settings → Pages → Build and deployment → GitHub Actions**. The workflow needs Pages write and OIDC permissions. All asset paths are relative, including the encoder worker, so `/GR-Panorama/` project hosting is supported.

No API keys or other secrets are required by this app.
