import { isValidCivilDate } from './pageState'

export const OFFICIUM_ENGINE_MIN_DATE = '1900-01-01'
export const OFFICIUM_ENGINE_MAX_DATE = '2199-12-31'

export function isSupportedOfficiumEngineDate(date: string): boolean {
  return isValidCivilDate(date)
    && date >= OFFICIUM_ENGINE_MIN_DATE
    && date <= OFFICIUM_ENGINE_MAX_DATE
}

/**
 * Base URL for the 1960 flattened static JSON bundles (`officium-data/1960`).
 * Configure `VITE_OFFICIUM1960_DATA_URL` (e.g. "https://.../1960") to point at the external
 * static data repository; defaults to the local fallback copy under `data/officium1962/bundles/1960`.
 */
function viteEnv(): Record<string, string | undefined> | undefined {
  return (import.meta as { env?: Record<string, string | undefined> }).env
}

export function resolveOfficium1960BundleBaseUrl(basePath = viteEnv()?.BASE_URL ?? '/'): string {
  const configured = viteEnv()?.VITE_OFFICIUM1960_DATA_URL?.trim()
  if (configured)
    return configured.replace(/\/+$/u, '')
  const base = basePath === '/' ? '/' : `/${basePath.replace(/^\/+|\/+$/g, '')}/`
  return `${base}data/officium1962/bundles/1960`
}
