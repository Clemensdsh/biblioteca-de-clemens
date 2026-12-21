// Synced from officium-engine/src/structure/normalizeLatin.ts via tools/bundle/sync-to-site.ts.
export function normalizeLatinTechnical(value: string): string {
  return value
    .normalize('NFC')
    .replace(/\r\n?/g, '\n')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/[ \t]+$/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}
