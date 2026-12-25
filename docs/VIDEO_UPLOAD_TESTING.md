# SAHAAS V3 — Video Recording, Playback, Cloudinary Upload & PDF Evidence Testing Report

## 1. Root Cause of Incomplete Video Playback

Auditing the full media lifecycle (`CaptureScreen.js` → `videoUploadService.js` → `QuestionnaireScreen.js` → `AnalysisScreen.js` → `FIRScreen.js` → `pdfService.js`) revealed three compounding causes:

1. **No In-App Video Player:** Both `CaptureScreen.js` and `FIRScreen.js` attempted to open private `file://` app-cache URIs using `Linking.openURL(videoUri)` instead of an Expo-compatible video player. On modern Android, external players frequently fail to read or seek private cache URIs cleanly.
2. **Competing Stop Calls & Unfinalized Recording Race:** `CaptureScreen.js` previously had both `CameraView.recordAsync({ maxDuration: 30 })` AND a JS `useEffect` calling `stopRecording()` at `elapsed >= 30`, while racing `stopRecording()` against a 5-second timeout and keeping `CameraView` mounted underneath the preview overlay. Additionally, `elapsed` was wall-clock timer time (which included Android CameraX encoder warm-up), not actual encoded media duration, and file existence / non-zero size were never checked before preview/upload.
3. **Incomplete Video Metadata Propagation:** Only `videoUri` and `videoUrl` were passed through navigation; actual encoded duration, file size, format, filename, Cloudinary `public_id`, and thumbnail frame were not propagated to the report model or PDF.

## 2. Actual Corrections Implemented

- **Installed Expo SDK 58 Bundled Media Modules:** Installed `expo-video@~58.0.14` and `expo-video-thumbnails@~58.0.3` via `npx expo install`, and promoted pure-JS `qrcode@1.5.4` to runtime `dependencies` for PDF SVG QR codes.
- **Built Full In-App Video Player (`src/components/IncidentVideoPlayer.js`):**
  - Uses `expo-video` (`useVideoPlayer` + `VideoView`) with `contentFit="contain"` (preserves aspect ratio without cropping) and `currentTime = 0` on load (never starts at a midpoint).
  - Displays live actual playback position and actual encoded duration (`player.duration`), play/pause, restart (`00:00`), `-5s`/`+5s` seek, interactive scrubber bar, loading state, error state, and clean unmount release.
  - Integrated directly in **both** `CaptureScreen.js` (post-recording preview) and `FIRScreen.js` (Preliminary Report screen), working for both Police and Citizen modes.
- **Repaired Camera Recording Lifecycle (`src/screens/CaptureScreen.js`):**
  - Awaits the single native `recordAsync({ maxDuration: 30 })` promise cleanly so Android MediaRecorder flushes the complete MP4 file before preview/upload.
  - Unmounts `CameraView` during preview so hardware codecs release cleanly for playback.
  - Verifies `file.exists === true` and `file.size > 0` via `inspectLocalVideoFile`, captures a genuine local frame via `expo-video-thumbnails`, and preserves the original `videoUri` untouched.
- **Upgraded Cloudinary Upload Service (`src/services/videoUploadService.js`):**
  - Reads `EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME` and `EXPO_PUBLIC_CLOUDINARY_UPLOAD_PRESET` from root `.env` (`.env` added to `.gitignore`).
  - Uploads original local video to `https://api.cloudinary.com/v1_1/{cloud_name}/video/upload` via multipart `FormData` (`file`, `upload_preset`, `folder`, non-sensitive `context`) without setting a manual multipart boundary.
  - Returns standardized `{ success, secureUrl, publicId, resourceType, bytes, duration, format, thumbnailUrl }`, supports genuine XHR progress, timeout, duplicate-upload protection, cancellation (`cancelActiveUpload`), and retry.
  - Displays `"Cloudinary is not configured. Original video preserved locally."` when `.env` credentials are absent.
- **Propagated Complete Video Metadata & Upgraded PDF (`firService.js`, `storageService.js`, `pdfService.js`):**
  - Preserves `videoUri`, `videoUrl`, `cloudinarySecureUrl`, `cloudinaryPublicId`, `videoThumbnailUrl`, `localThumbnailUri`, `videoDuration`, `videoFileSize`, `videoFormat`, `videoFileName`, `videoUploadStatus`, `videoSHA256`, `reportingMode`, `officerBadgeNumber`, `incidentReference`.
  - PDF cloud mode renders genuine video frame poster (if available), complete metadata, clickable **"Open Original Video Evidence"** hyperlink, and inline SVG QR code encoding the actual Cloudinary `secure_url`.
  - PDF local-only mode renders **"LOCAL VIDEO EVIDENCE — NOT CLOUD UPLOADED"** with local metadata and explicit notice that PDF recipients on other devices cannot access the local file (no cloud URL or QR code).

## 3. Cloudinary Configuration Instructions

1. Create a free Cloudinary account (https://cloudinary.com) and copy your **Cloud Name**.
2. In Cloudinary Dashboard → **Settings → Upload → Upload presets → Add upload preset**:
   - Signing Mode: **Unsigned**
   - Resource Type / Allowed Formats: allow **video** (`mp4`)
   - Folder (optional): `sahaas_road_safety`
3. Copy `.env.example` to `.env` in the project root directory:
   ```env
   EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME=your_actual_cloud_name
   EXPO_PUBLIC_CLOUDINARY_UPLOAD_PRESET=your_unsigned_video_preset
   ```
4. Restart Expo with cache cleared: `npx expo start --lan --clear`.
5. **Never** put a Cloudinary API Secret in `.env` or commit `.env` to Git (`.env` is now listed in `.gitignore`).

## 4. Upload Success Status & Automated Test Verification

- **Host Automated Tests (`npm test`):** Verified valid URI, empty 0-byte file rejection, missing config message, HTTP 400 / 401 / 500, malformed JSON, missing `secure_url`, network timeout, cancelled upload, mocked HTTP 200 success with real progress events, concurrent duplicate upload prevention, existing-URL deduplication, FIR metadata propagation, cloud PDF hyperlink + SVG QR code, and local-only PDF behavior.
- **Live Cloudinary Upload Status:** **Not executed against live Cloudinary servers** during this session because no real `.env` Cloudinary credentials exist in the workspace (`.env` is intentionally absent and unconfigured).

## 5. Video Duration Comparison & Physical Android Device Checklist

Because physical Android device recording cannot be automated from the host terminal, perform a **20–25 second** non-sensitive test recording on your Android phone in Expo Go and record the 5 readings below:

| Check | Measurement | Expected Consistency | Device Result |
|---|---|---|---|
| A. Actual recorded video duration | Media file length on device | ~20–25s | *Pending physical device test* |
| B. Duration displayed in `CaptureScreen` preview | `IncidentVideoPlayer` `duration` readout | Matches A (plays full `00:00` → end) | *Pending physical device test* |
| C. Cloudinary-reported duration | `Cloud Duration` shown after upload (when `.env` configured) | Matches A (±0.5s) | *Pending `.env` + device test* |
| D. External playback via Cloudinary `secure_url` | Browser/player opened from **Open Original Video Evidence** | Matches A & C | *Pending `.env` + device test* |
| E. Video reference in generated PDF | Duration, hyperlink, poster frame, and QR code in saved/shared PDF | Matches A–D (or shows `LOCAL VIDEO EVIDENCE — NOT CLOUD UPLOADED` if unconfigured) | *Pending physical device test* |

## 6. Remaining Limitations

- Live Cloudinary upload requires supplying real unsigned preset values in `.env` (never commit `.env`).
- Cloudinary URLs are accessible to anyone holding the link unless signed/authenticated delivery is configured on a dedicated backend; use only **non-sensitive demonstration footage** during hackathon demos.
- Physical Android hardware verification (20–25s camera recording, full playback scrub, live Cloudinary upload, Android SAF PDF save, and PDF hyperlink tap in an external PDF reader) remains to be performed on the user's Android device.
