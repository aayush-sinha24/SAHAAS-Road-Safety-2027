# SAHAAS — Field Operations Design System

**Version:** 3.0.0 — Field Operations Redesign  
**Authoritative Token Modules:** `src/theme/`  
**Shared Component Primitives:** `src/components/ui/`

---

## 1. Visual Character & Restraint Rules

SAHAAS — Field Operations is a light-first, institutional mobile design system engineered for field legibility under outdoor sunlight, calm comprehension during stressful road incidents, and reliable rendering on low-end Android devices.

- **Zero decorative media:** No looping background videos, no photographic wallpapers, no SVG blobs, no floating particles, no mesh gradients, and no translucent glassmorphism cards.
- **Functional media exceptions only:** Live camera viewfinder (`#101418`), recorded incident evidence player (`#0D1115`), genuine evidence thumbnails, and generated report artifacts.
- **Structural clarity over shadow depth:** Flat crisp white surfaces (`#FFFFFF`) over a cool light neutral canvas (`#F7F8FA`) separated by `1px` neutral hairlines (`#E1E5E9`).
- **Restrained semantic colour:** Authority blue (`#244B6B`) for primary institutional actions and Police authority attribution; Emergency red (`#C23030`) reserved strictly for critical incident actions, active recording indicators, national emergency `112`, and critical severity statuses.

---

## 2. Colour Tokens & WCAG 2.1 Contrast Verification

All foreground/background pairings in `src/theme/colors.js` meet or exceed WCAG 2.1 Level AA (`>= 4.5:1` for normal text, `>= 3.0:1` for large text / UI controls). Two tokens from the initial draft were darkened slightly after contrast checking (`#687583` -> `#596673`, `#C93636` -> `#C23030`, `#277A55` -> `#1F6847`, `#94620C` -> `#7D5108`) to guarantee outdoor readability.

| Token | Hex | Usage | Verified Contrast Pairing |
|---|---|---|---|
| `canvas` | `#F7F8FA` | Primary screen canvas | Base surface |
| `surface` | `#FFFFFF` | Cards, headers, inputs, sheets | Base elevated surface |
| `surfaceSecondary` | `#F1F3F5` | Nested hash boxes, segmented tracks, metadata checklist | Subtle inset |
| `surfacePressed` | `#ECEFF2` | Active/pressed row feedback | Neutral press |
| `textPrimary` | `#17212B` | Headings, labels, primary body | `16.1:1` on `#FFFFFF` (AAA), `15.2:1` on `#F7F8FA` (AAA) |
| `textSecondary` | `#53606D` | Supporting copy, subtitles | `6.4:1` on `#FFFFFF` (AA+), `6.0:1` on `#F7F8FA` (AA) |
| `textMuted` | `#596673` | Captions, metadata labels, timestamps | `5.7:1` on `#FFFFFF` (AA), `5.4:1` on `#F7F8FA` (AA) |
| `textInverse` | `#FFFFFF` | Text on solid Authority/Emergency/Success buttons | `9.1:1` on `#244B6B`, `5.6:1` on `#C23030` |
| `border` | `#E1E5E9` | Default `1px` card/header/list hairlines | Non-text divider |
| `borderStrong` | `#CBD2D9` | Inputs, secondary buttons, interactive outlines | Interactive boundary |
| `authority` | `#244B6B` | Primary actions, active tabs, Police mode accent | `9.1:1` with `#FFFFFF` (AAA) |
| `authorityDark` | `#19374F` | Info notice foreground text | `10.5:1` on `#EAF0F5` (AAA) |
| `authoritySoft` | `#EAF0F5` | Police badge tint, active selection row fill | `7.9:1` with `#244B6B` (AAA) |
| `authorityBorder` | `#C7D6E4` | Police option card & info notice border | Accent divider |
| `emergency` | `#C23030` | Critical actions, active record shutter, `112` dialler | `5.6:1` with `#FFFFFF` (AA+) |
| `emergencyDark` | `#A32626` | Pressed destructive state | `7.1:1` with `#FFFFFF` (AAA) |
| `emergencySoft` | `#FBEDED` | Error notice & critical status background | `6.7:1` with `#9E2929` (AA+) |
| `criticalText` | `#9E2929` | Critical priority label, validation errors | `7.2:1` on `#FFFFFF` (AAA) |
| `success` | `#1F6847` | Verified hashes, completed upload, reviewed reports | `6.1:1` on `#EAF5EF` (AA+) |
| `successSoft` | `#EAF5EF` | Success badge and notice surface | Semantic surface |
| `warning` | `#7D5108` | Pending review, local fallback, caution notices | `6.4:1` on `#FFF5E3` (AA+) |
| `warningSoft` | `#FFF5E3` | Warning badge and notice surface | Semantic surface |
| `disabledSurface` | `#EEF0F2` | Disabled button background | `4.5:1` with `#66707A` |
| `disabledText` | `#66707A` | Disabled button/control label | Accessible muted contrast |
| `cameraBg` | `#101418` | Live camera viewfinder viewport only | High-contrast white HUD |
| `videoBg` | `#0D1115` | Recorded incident video player viewport only | High-contrast controls |

---

## 3. Typography System (`src/theme/typography.js`)

- **Family:** Single coherent neo-grotesque sans-serif (`Roboto` via Android `sans-serif` / `sans-serif-medium`, `SF Pro` on iOS; structured for drop-in `Inter` static TTF upgrade via `expo-font` — see `DESIGN_SOURCES.md`).
- **Allowed weights:** Strictly `400`, `500`, `600`, and `700`. Zero `800` or `900` weights exist anywhere in `src/screens/`, `src/components/`, or `src/theme/`.
- **Casing & tone:** Sentence case across all headings, labels, badges, and buttons. No ALL-CAPS status banners, no marketing slogans, no exclamation marks.
- **Numerals & technical values:** `fontVariant: ['tabular-nums']` applied to timers, counts, GPS coordinates, reference numbers, and helpline numbers. Monospace (`monospace` / `Menlo`) strictly reserved for SHA-256 hashes, vehicle plates, and technical reference codes.
- **Accessibility scaling:** OS `allowFontScaling` remains enabled globally across all `AppText` instances.

| Role | Size / Line Height | Weight | Usage |
|---|---|---|---|
| `brand` | `28 / 34` | `700` | Large dial numbers / brand focal displays |
| `screenTitle` | `26 / 34` | `600` | Primary top-of-screen titles |
| `headerTitle` | `17 / 22` | `600` | Top navigation bar titles |
| `sectionHeading` | `18 / 24` | `600` | Document headings and step headings |
| `subsection` | `16 / 22` | `600` | Section headers inside screens and reports |
| `cardTitle` | `16 / 22` | `600` | Interactive card headings |
| `body` | `15 / 22` | `400` | Report prose, descriptions, form values |
| `bodyMedium` | `15 / 22` | `500` | List row titles, metadata values |
| `formLabel` | `14 / 20` | `500` | Persistent field labels, notice titles |
| `button` | `15 / 20` | `600` | Button labels |
| `supporting` | `14 / 20` | `400` | Secondary descriptions, disclaimers |
| `meta` | `13 / 18` | `500` | Field labels, timestamps, auxiliary info |
| `status` | `12 / 16` | `600` | Compact status badges |
| `mono` | `12 / 18` | `400` | Selectable SHA-256 digests |
| `monoStrong` | `13 / 18` | `600` | Incident references, evidence IDs, vehicle plates |

---

## 4. Spacing, Geometry & Elevation

### Spacing Scale (`src/theme/spacing.js`)
Strict 4/8-point progression: `0, 4, 8, 12, 16, 20, 24, 32, 40, 48, 64`.

- Default screen horizontal padding: `20px` (compact operational lists) or `24px` (entry, login, processing).
- Section vertical gap: `24px`.
- Card internal padding: `16px` (`20px` on focused auth form).
- Label-to-input gap: `8px`; input-to-helper gap: `6px`.

### Radii (`src/theme/radii.js`)
- `badge` / `sm`: `6px`
- `input`: `10px`
- `button` / `card`: `12px`
- `cardLarge`: `14px`
- `sheet`: `20px`

### Touch Targets & Layout (`src/theme/layout.js`)
- Minimum interactive target: `44 × 44 pt` (`minTouchTarget: 44`).
- Standard button height: `52px` (`compact`: `44px`).
- Input minimum height: `48px`.
- Header bar height: `56px` plus safe-area top inset (`useSafeAreaInsets()`).

---

## 5. Iconography

- **Single library:** `Ionicons` from `@expo/vector-icons` (outline variants only: `shield-outline`, `person-outline`, `videocam-outline`, `location-outline`, `document-text-outline`, `shield-checkmark-outline`, `call-outline`, `download-outline`, `share-outline`, `time-outline`, `cloud-upload-outline`, `arrow-back-outline`).
- **Removed libraries:** `MaterialCommunityIcons` and `FontAwesome5` have been completely removed from every screen and component.
- **Zero emoji UI:** Replaced emoji insurer logos in `INSURANCE_PROVIDERS` with concise institutional text codes (`LIC`, `BAJ`, `HDFC`, `NIC`, `ICICI`, `STAR`).

---

## 6. Reusable UI Primitives (`src/components/ui/`)

| Component | Purpose |
|---|---|
| `AppScreen` | Safe-area aware light-neutral screen wrapper with optional `scroll`, `keyboard` (`KeyboardAvoidingView`), `header`, `footer`, and `refreshControl`. |
| `AppHeader` | Crisp white top navigation bar with hairline border, `44×44` back hit target, title/subtitle, and optional right slot. |
| `AppText` | Semantic text primitive enforcing typography scale, ink hierarchy, `tabular` numerals, and OS font scaling. |
| `AppCard` | Flat white surface container with `1px` `#E1E5E9` border and `12px` radius. |
| `PrimaryButton` / `SecondaryButton` / `DestructiveButton` / `SuccessButton` / `TextButton` / `IconButton` | Solid-fill / hairline buttons with `52px` height (`44px` compact), built-in `ActivityIndicator` loading state, disabled palette, and accessibility state. |
| `FormField` | Persistent-label text input with focus/error border transitions, password visibility toggle, multiline support, and helper/error copy. |
| `StatusBadge` | Compact sentence-case status badge supporting `neutral`, `authority`, `success`, `warning`, and `critical` semantic tones. |
| `Notice` | Calm bordered disclosure/alert block for legal disclaimers, demo notices, local-fallback alerts, and upload states. |
| `SectionHeader` / `MetadataRow` / `ListRow` / `Divider` / `EmptyState` | Structural layout primitives for consistent lists, key-value document sheets, and empty states. |
