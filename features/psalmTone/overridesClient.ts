// Browser side of the manual edit data: the site's file (public/data/psalm-tones/latin-overrides.json) and the
// edits made on this computer (localStorage), which are only for the person editing until exported into the file.
import { exportFile, mergeEntries } from './overrides'
import type { OverrideEntry, OverrideFile } from './overrides'

const SITE_URL = '/data/psalm-tones/latin-overrides.json'
const LOCAL_KEY = 'liturgiaHorarum.psalmTone.edits.v1'

let site: Promise<OverrideEntry[]> | null = null
export function siteOverrides(): Promise<OverrideEntry[]> {
  return (site ??= fetch(SITE_URL)
    .then(response => (response.ok ? response.json() as Promise<OverrideFile> : { version: 1 as const, latin: [] }))
    .then(file => file.latin ?? [])
    .catch(() => []))
}

export function localOverrides(): OverrideEntry[] {
  try {
    return JSON.parse(localStorage.getItem(LOCAL_KEY) ?? '[]') as OverrideEntry[]
  }
  catch {
    return []
  }
}

export function saveLocalOverrides(entries: OverrideEntry[]) {
  try {
    if (entries.length)
      localStorage.setItem(LOCAL_KEY, JSON.stringify(entries))
    else
      localStorage.removeItem(LOCAL_KEY)
  }
  catch {}
}

/** The site's entries with this computer's edits over them. */
export async function allOverrides(): Promise<OverrideEntry[]> {
  return mergeEntries(await siteOverrides(), localOverrides())
}

/** Download the whole file (site entries + local edits), ready to replace public/data/psalm-tones/latin-overrides.json. */
export async function downloadOverrides() {
  const blob = new Blob([exportFile(await allOverrides())], { type: 'application/json' })
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = 'latin-overrides.json'
  link.click()
  URL.revokeObjectURL(link.href)
}