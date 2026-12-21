// Synced from officium-engine/src/structure/exportHour.ts via tools/bundle/sync-to-site.ts.
// Turn a TS engine runHour() result into the exact ExportedOfficeHour / Office1962Day
// produced by biblioteca-de-clemens/scripts/officium1962/do-export.pl + parseDoOutput.ts.
import { HOURS, type HourResult, type OfficeData, runHour, VERSION } from '../engine/office'
import { buildOffice1962DayFromExport, parseExportedOfficeHour } from './parseDoOutput'
import type { ExportedOfficeHour, Office1962Day, OfficeHour, OfficeHourName } from './schema'

export const UPSTREAM_COMMIT = '515a213f79951c563be4f599ca591c63aa63bb6d'

export function normalizeExportText(value: string): string {
  return value
    .replace(/\r\n?/gu, '\n')
    .replace(/[ \t]+$/gmu, '')
    .replace(/\n{3,}/gu, '\n\n')
}

export function toExportedOfficeHour(
  date: string,
  hour: OfficeHourName,
  res: HourResult,
  upstreamCommit = UPSTREAM_COMMIT,
): ExportedOfficeHour {
  const canonicalLower = HOURS[hour].toLowerCase()
  return {
    schemaVersion: '0.1.0',
    engineVersion: VERSION,
    language: 'la',
    date,
    hour,
    liturgicalTitle: normalizeExportText(res.headline),
    rank: normalizeExportText(res.rank),
    upstreamCommit,
    sourceRefs: [{
      upstreamCommit,
      path: 'web/cgi-bin/horas/horas.pl',
      section: 'getordinarium/specials/getunit/resolve_refs',
      transformation: ['Divinum Officium internal script array exported before print_content'],
    }],
    warnings: res.error ? [{ code: 'upstream-error-text', message: normalizeExportText(res.error) }] : [],
    units: res.units.map(([raw, html], i) => ({
      id: `do-1962-${date}-${canonicalLower}-${String(i + 1).padStart(3, '0')}`,
      raw: normalizeExportText(raw),
      html: normalizeExportText(html),
    })),
  }
}

export function runStructuredHour(
  data: OfficeData,
  date: string,
  hour: OfficeHourName,
): { raw: HourResult, exported: ExportedOfficeHour, day: Office1962Day, officeHour: OfficeHour } {
  const raw = runHour(data, date, hour)
  const exported = toExportedOfficeHour(date, hour, raw)
  const day = buildOffice1962DayFromExport(exported)
  return { raw, exported, day, officeHour: day.hours[hour]! }
}

export { buildOffice1962DayFromExport, parseExportedOfficeHour }
