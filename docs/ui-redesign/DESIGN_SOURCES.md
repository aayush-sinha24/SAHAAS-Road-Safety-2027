# SAHAAS — Field Operations Design Research & Sources

**Recorded:** 2026-12-25  
**Scope:** Official documentation, font licensing, icon licensing, and accessibility standards consulted for the Field Operations UI redesign.

---

## 1. Typography Research & Font Licensing

### Sources Consulted
1. **Expo Fonts Documentation (`expo-font` / `useFonts`):**  
   - URL: `https://docs.expo.dev/develop/user-interface/fonts/`  
   - Verified runtime font-loading patterns compatible with Expo Go (`useFonts` hook from `expo-font@~58.0.12`, static `.ttf` bundling without native-only config plugins, graceful startup handling).
2. **React Native Text & Android Font Behavior:**  
   - URL: `https://reactnative.dev/docs/text`  
   - URL: `https://reactnative.dev/docs/text-style-props`  
   - Verified `fontVariant: ['tabular-nums']` support, `allowFontScaling` accessibility preservation, and Android `sans-serif` / `sans-serif-medium` weight mapping.
3. **Inter Official Typeface Repository (Rasmus Andersson):**  
   - URL: `https://github.com/rsms/inter`  
   - Google Fonts mirror: `https://fonts.google.com/specimen/Inter`  
   - License: **SIL Open Font License 1.1 (OFL-1.1)** — permits free commercial and open-source bundling provided the license text accompanies bundled font binaries.
   - Distribution structure verified: static `.ttf` weights (`Inter-Regular.ttf`, `Inter-Medium.ttf`, `Inter-SemiBold.ttf`, `Inter-Bold.ttf`) located under `extras/ttf/` in the official GitHub release archive (`Inter-4.1.zip`), or via Expo's official `@expo-google-fonts/inter` package.
4. **Comparison Considered:**
   - **Inter:** Excellent small-size legibility, tall x-height, crisp tabular numerals (`tnum`), institutional neutrality.
   - **Source Sans 3 / IBM Plex Sans / Manrope:** Viable alternatives; Inter remains the strongest fit for compact mobile metadata tables and field forms.
   - **System-Native Roboto (Android) / SF Pro (iOS):** Zero startup latency, guaranteed offline Expo Go rendering, full Devanagari (`हिंदी`), Telugu (`తెలుగు`), and Gujarati (`ગુજરાતી`) script fallback with zero missing-glyph boxes.

### Shipped Implementation & Transparent Disclosure
- **What is shipped in this pass:** `src/theme/typography.js` uses Android's native **Roboto** (`sans-serif` / `sans-serif-medium`) and iOS **SF Pro** (`System`) with strictly bounded weights (`400`, `500`, `600`, `700`), sentence-case rhythm, tabular numerals, and full OS font-scaling support.
- **Why Inter static `.ttf` binaries were not bundled in this pass:** Bundling static `.ttf` binaries requires running `npx expo install @expo-google-fonts/inter` on the local machine; referencing nonexistent local `.ttf` files in `App.js` would fail Metro bundling.
- **Optional 2-minute Inter upgrade on the developer machine:**
  1. Run inside the project root directory:
     ```powershell
     npx expo install @expo-google-fonts/inter
     ```
  2. Load `Inter_400Regular`, `Inter_500Medium`, `Inter_600SemiBold`, `Inter_700Bold` once in `App.js` using `useFonts` (with system fallback if `error` occurs).
  3. Update the four `fontFamilies` entries in `src/theme/typography.js` — zero screen files require edits because all screens consume `AppText` and `typography`.

---

## 2. Iconography Source & Licensing

- **Library:** `Ionicons` via `@expo/vector-icons@^15.0.3` (already installed in `package.json`, zero new packages added).
- **Upstream Source:** `https://ionic.io/ionicons` / `https://github.com/ionic-team/ionicons`
- **License:** **MIT License**
- **Usage Rule:** Strictly `-outline` variants throughout light operational surfaces for consistent stroke weight and optical rhythm; zero `MaterialCommunityIcons`, zero `FontAwesome5`, zero emoji icons.

---

## 3. Mobile Design & Accessibility Standards

1. **WCAG 2.1 Level AA / AAA Contrast & Text Resize:**  
   - URL: `https://www.w3.org/WAI/WCAG21/Understanding/contrast-minimum.html`  
   - URL: `https://www.w3.org/WAI/WCAG21/Understanding/resize-text.html`  
   - Applied: `>= 4.5:1` minimum normal-text contrast across all canvas, card, badge, notice, and disabled surfaces; `allowFontScaling` preserved across every text component; `numberOfLines` never used to truncate emergency numbers, disclaimers, or full SHA-256 hashes.
2. **Material Design 3 (Android Mobile Ergonomics & Touch Targets):**  
   - URL: `https://m3.material.io/foundations/accessible-design/accessibility-basics`  
   - Applied: `>= 44×44` minimum touch targets (`48×48` for steppers/inputs, `52px` primary action buttons), predictable top-aligned scrolling forms, bottom action bars respecting Android system gesture insets via `react-native-safe-area-context`.
3. **Apple Human Interface Guidelines — Typography & Layout:**  
   - URL: `https://developer.apple.com/design/human-interface-guidelines/typography`  
   - Applied: Clear semantic typographic hierarchy (`26px` screen title -> `18px` section -> `15px` body -> `13px` metadata), tabular digits for clocks/counters/IDs, restrained weight progression (`400`/`500`/`600`), and generous line-height breathing room.
