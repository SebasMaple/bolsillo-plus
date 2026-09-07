/** True in `vite` DEV, or in builds with `VITE_ENABLE_DEMO=true` (e.g. preview:demo). */
export function demoToolsEnabled(): boolean {
  return import.meta.env.DEV || import.meta.env.VITE_ENABLE_DEMO === 'true'
}
