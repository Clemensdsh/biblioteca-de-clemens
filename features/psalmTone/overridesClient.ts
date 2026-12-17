// Browser side of the manual edit data: the site's file (public/data/psalm-tones/overrides.json, Latin and Chinese)
// and the edits made on this computer (localStorage), which are only for the person editing until exported into the file.
import { exportFile, mergeEntries, mergeZhEntries } from './overrides'
import type { OverrideEntry, OverrideFile, ZhOverrideEntry } from './overrides'

const SITE_URL = '/data/psalm-tones/overrides.json'
const LOCAL_KEY = 'liturgiaHorarum.psalmTone.edits.v2'
const OLD_LOCAL_KEY = 'liturgiaHorarum.psalmTone.edits.v1' // Latin entries only

export interface Overrides { latin: OverrideEntry[], zh: ZhOverrideEntry[] }

let site: Promise<Overrides> | null = null
export function siteOverrides(): Promise<Overrides> {
  return (site ??= fetch(SITE_URL)
    .then(response => (response.ok ? response.json() as Promise<OverrideFile> : { version: 2 as const, latin: [], zh: [] }))
    .then(file => ({ latin: file.latin ?? [], zh: file.zh ?? [] }))
    .catch(() => ({ latin: [], zh: [] })))
}

export function localOverrides(): Overrides {
  try {
    const stored = JSON.parse(localStorage.getItem(LOCAL_KEY) ?? 'null') as Overrides | null
    if (stored)
      return { latin: stored.latin ?? [], zh: stored.zh ?? [] }
    return { latin: JSON.parse(localStorage.getItem(OLD_LOCAL_KEY) ?? '[]') as OverrideEntry[], zh: [] }
  }
  catch {
    return { latin: [], zh: [] }
  }
}

export function saveLocalOverrides(edits: Overrides) {
  try {
    if (edits.latin.length || edits.zh.length)
      localStorage.setItem(LOCAL_KEY, JSON.stringify(edits))
    else
      localStorage.removeItem(LOCAL_KEY)
  }
  catch {}
}

/** The site's entries with this computer's edits over them. */
export async function allOverrides(): Promise<Overrides> {
  const [site, local] = [await siteOverrides(), localOverrides()]
  return { latin: mergeEntries(site.latin, local.latin), zh: mergeZhEntries(site.zh, local.zh) }
}

/** Download the whole file (site entries + local edits), ready to replace public/data/psalm-tones/overrides.json. */
export async function downloadOverrides() {
  const all = await allOverrides()
  const blob = new Blob([exportFile(all.latin, all.zh)], { type: 'application/json' })
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = 'overrides.json'
  link.click()
  URL.revokeObjectURL(link.href)
}