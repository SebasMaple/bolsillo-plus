/** Appearance mode: follows OS, or forced light/dark. */
export type ThemeMode = 'system' | 'light' | 'dark'

/**
 * Color palette id. Each palette has a light and dark variant applied via
 * `data-theme` + `data-palette` on `<html>`.
 */
export type ThemePalette =
  | 'forest'
  | 'cursor'
  | 'rose'
  | 'crimson'
  | 'coral'
  | 'wine'
  | 'rust'

export const THEME_PALETTES: readonly ThemePalette[] = [
  'forest',
  'cursor',
  'rose',
  'crimson',
  'coral',
  'wine',
  'rust',
] as const

export const DEFAULT_THEME_MODE: ThemeMode = 'system'
export const DEFAULT_THEME_PALETTE: ThemePalette = 'forest'

/** Swatch + chrome colors used by settings UI and `theme-color` meta. */
export type ThemeSwatch = {
  bg: string
  elevated: string
  accent: string
}

export const THEME_SWATCHES: Record<
  ThemePalette,
  { light: ThemeSwatch; dark: ThemeSwatch }
> = {
  forest: {
    light: { bg: '#f4ede1', elevated: '#fff8ee', accent: '#0e5c55' },
    dark: { bg: '#121916', elevated: '#1b2420', accent: '#5ddbd0' },
  },
  // Cursor-like: stacked greys and blacks, no hue accents.
  cursor: {
    light: { bg: '#cfcfcf', elevated: '#bfbfbf', accent: '#0a0a0a' },
    dark: { bg: '#0a0a0a', elevated: '#171717', accent: '#2a2a2a' },
  },
  rose: {
    light: { bg: '#faf0f4', elevated: '#fff7fa', accent: '#c2185b' },
    dark: { bg: '#160e12', elevated: '#22141a', accent: '#f472b6' },
  },
  crimson: {
    light: { bg: '#faf0f0', elevated: '#fff5f5', accent: '#b91c1c' },
    dark: { bg: '#160a0a', elevated: '#241010', accent: '#f87171' },
  },
  coral: {
    light: { bg: '#faf3ef', elevated: '#fff8f4', accent: '#c2410c' },
    dark: { bg: '#160e0a', elevated: '#241810', accent: '#fb923c' },
  },
  wine: {
    light: { bg: '#f7f0f3', elevated: '#fdf7fa', accent: '#7f1d3a' },
    dark: { bg: '#12080e', elevated: '#1e1018', accent: '#e879a9' },
  },
  rust: {
    light: { bg: '#f6f0ea', elevated: '#fbf6f0', accent: '#9a3412' },
    dark: { bg: '#140c08', elevated: '#201610', accent: '#ea8a5a' },
  },
}

export function isThemeMode(value: string | null | undefined): value is ThemeMode {
  return value === 'system' || value === 'light' || value === 'dark'
}

export function isThemePalette(value: string | null | undefined): value is ThemePalette {
  return (THEME_PALETTES as readonly string[]).includes(value ?? '')
}

/** Maps retired palette ids so upgrades keep a sensible choice. */
export function migrateThemePalette(value: string | null | undefined): ThemePalette {
  if (isThemePalette(value)) return value
  if (value === 'ocean') return 'cursor'
  if (value === 'ember') return 'rose'
  return DEFAULT_THEME_PALETTE
}

export function resolveDark(mode: ThemeMode): boolean {
  return (
    mode === 'dark' ||
    (mode === 'system' &&
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches)
  )
}

export function themeColorFor(mode: ThemeMode, palette: ThemePalette): string {
  const dark = resolveDark(mode)
  const swatch = THEME_SWATCHES[palette][dark ? 'dark' : 'light']
  return dark ? swatch.bg : swatch.accent
}
