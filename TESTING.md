# Validation record — 26 November 2026

Environment: Node 24 and Python/Pillow independent codec checks; actual cloud Chrome browser using both the local HTTP preview and the deployed HTTPS site. These are **not iPhone Safari results**. No real camera panorama supplied; image fixtures are synthetic textured scenes with known overlap and exposure changes.

## Deployed site verification

URL: https://scarletrain829.github.io/GR-Panorama/

Tested application commit: `8589a391d3fb41336e572a9679396dcba08facd1`. GitHub Actions run `45855356478` completed build and deployment successfully. The following checks used the actual deployed webpage, its native file chooser, and its download links:

- Three 6000 × 3750 synthetic stress photos imported with thumbnails; plane, MAX, exposure and crop produced **11225 × 3729 / 41.9 MP JPEG** in 35.1 s, 317/402 inliers. Downloaded file: 4,271,091 bytes; independently decoded as RGB JPEG at the expected dimensions.
- Three 1600 × 1000 synthetic rectilinear views of a cylindrical scene, 28 mm cylindrical mode, MAX: **2813 × 837 JPEG**, 284/369 inliers, 4.3 s. Downloaded 549,881-byte JPEG independently decoded successfully.
- Repeated cylindrical stitch with explicit BigTIFF: **2813 × 837**, 5.0 s. Downloaded 7,063,768-byte file independently decoded as RGB TIFF at the expected dimensions.

Timings describe this cloud browser only, not expected iPhone performance.

## Local and independent checks

Passed:

- Large-source browser test: three 6000 × 3750 synthetic images (upscaled stress fixtures), MAX → 11225 × 3729 / 41.9 MP JPEG, 33.5 s, 317/402 inliers. Downloaded and independently decoded. This exposed and led to a fix for source-cache thrashing on >4096 px source widths.

- Three files imported and thumbnails displayed; 1600 × 1000 each.
- Plane, MAX, exposure correction and crop: 2993 × 993 JPEG, 273/343 match inliers, 4.1 s in the tested cloud browser. Browser download completed and Pillow decoded the downloaded file.
- Native file chooser imported multiple images.
- EXIF orientation 6 fixture: encoded 600 × 900, displayed 900 × 600.
- Corrupt JPEG: per-file decode error and disabled stitch action; removal restored eligibility.
- Cancel during matching: processing stopped and controls restored. A misleading cancellation message was found and fixed to preserve the cancellation error.
- Retry after cancellation, explicit BigTIFF: 2294 × 994, 2.7 s; downloaded and independently decoded.
- JPEG encoder: 1 × 1, 9 × 17, 257 × 37, 65,500 × 8. Independent decode; mean absolute channel error 0–1.56/255 for fixtures. Incomplete/misaligned strips rejected.
- BigTIFF encoder: 70,000 × 9 and 23 × 29. Independent decode, exact RGB values including the final pixel. Demonstrates preservation beyond the JPEG edge limit.
- Numeric matching: forward and reverse order. Known 568.75 analysis-pixel translation recovered within 0.2 px; 297/351 inliers using Python-resized analysis fixtures.
- Crop rectangle known-mask regression.

Not yet validated:

- iPhone 17 Pro Max physical Safari: JPEG/HEIC import, Photos/iCloud chooser, orientation, original-resolution GR pictures, repeated memory pressure, background/resume and iOS share/download.
- Real-world handheld scenes, moving subjects, substantial roll/perspective and different focal lengths.
- Multi-gigabyte BigTIFF and platform Blob/storage limits.

The test suite and sample generator are included. Do not interpret a successful synthetic fixture as a guarantee for all photographs or a maximum device-supported panorama size.
