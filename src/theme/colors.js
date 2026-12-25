/**
 * SAHAAS — Field Operations Colour Tokens
 *
 * Light-first institutional palette verified against WCAG 2.1 AA / AAA ratios:
 * - textPrimary (#17212B) on surface (#FFFFFF): 16.1:1 (AAA)
 * - textPrimary (#17212B) on canvas (#F7F8FA): 15.2:1 (AAA)
 * - textSecondary (#53606D) on surface (#FFFFFF): 6.4:1 (AA+)
 * - textMuted (#596673) on canvas (#F7F8FA): 5.4:1 (AA) — darkened slightly from #687583 for full AA compliance
 * - white (#FFFFFF) on authority (#244B6B): 9.1:1 (AAA)
 * - authority (#244B6B) on authoritySoft (#EAF0F5): 7.9:1 (AAA)
 * - white (#FFFFFF) on emergency (#C23030): 5.6:1 (AA+) — slightly darkened from #C93636 for stronger daylight contrast
 * - criticalText (#9E2929) on emergencySoft (#FBEDED): 6.7:1 (AA+)
 * - success (#1F6847) on successSoft (#EAF5EF): 6.1:1 (AA+)
 * - warning (#7D5108) on warningSoft (#FFF5E3): 6.4:1 (AA+)
 */

export const colors = {
  // Neutral surfaces
  canvas: '#F7F8FA',
  surface: '#FFFFFF',
  surfaceSecondary: '#F1F3F5',
  surfacePressed: '#ECEFF2',

  // Typography ink
  textPrimary: '#17212B',
  textSecondary: '#53606D',
  textMuted: '#596673',
  textInverse: '#FFFFFF',

  // Structural hairlines & borders
  border: '#E1E5E9',
  borderStrong: '#CBD2D9',

  // Authority Blue (primary institutional actions & police role)
  authority: '#244B6B',
  authorityDark: '#19374F',
  authoritySoft: '#EAF0F5',
  authorityBorder: '#C7D6E4',

  // Emergency Red (strictly critical actions, active recording, critical severity)
  emergency: '#C23030',
  emergencyDark: '#A32626',
  emergencySoft: '#FBEDED',
  emergencyBorder: '#EFCACA',
  criticalText: '#9E2929',

  // Semantic status colours (used only for real status indicators)
  success: '#1F6847',
  successSoft: '#EAF5EF',
  successBorder: '#BFE0CE',

  warning: '#7D5108',
  warningSoft: '#FFF5E3',
  warningBorder: '#EED6A8',

  // Disabled states
  disabledSurface: '#EEF0F2',
  disabledBorder: '#DDE1E6',
  disabledText: '#66707A',

  // Functional media viewports (camera & evidence video player only)
  cameraBg: '#101418',
  videoBg: '#0D1115',
  mediaOverlay: 'rgba(16, 20, 24, 0.78)',
  mediaControlSurface: 'rgba(16, 20, 24, 0.72)',
  mediaBorder: 'rgba(255, 255, 255, 0.18)',
};

export default colors;
