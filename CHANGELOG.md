# 2.2 MAX

- Fixed hidden JPEG edge downscaling; retain MAX reference density and select BigTIFF for oversized JPEG dimensions.
- Removed 20-photo import cap; actual capacity depends on the device.
- Avoided simultaneous original-image thumbnail decoding and base64 copies; sequential decoding and cleanup.
- Fixed result URL/Blob lifecycle on import, reorder, deletion, settings changes and clear.
- Added native decoder timeout/errors, EXIF-orientation coverage and unsupported-RAW messages.
- Made matching/RANSAC cancellable; symmetric reprojection checks and final-inlier refit.
- Increased analysis resolution from 1100 to 1300 pixels and added focal-length selection.
- Added robust overlap exposure gains in linear light, dynamic-programming seams, floating-point accumulation and sRGB output conversion.
- Changed square source tiles to a ~16 MiB cache of 32 short horizontal tiles to avoid wide-source scanline thrashing; reduced target output strips from 4 MP to 1 MP.
- Moved incremental encoding into a worker with transferable strips, cancellation and compatibility fallback.
- Added BigTIFF, JPEG dimension/row validation and independent decoder tests.
- Added sample inputs, reproducible tests, static build and Pages workflow.
