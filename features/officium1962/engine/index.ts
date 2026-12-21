// Synced from officium-engine/src/index.ts via tools/bundle/sync-to-site.ts.
// Public entry point of officium-engine (1960 Roman Divine Office in pure TypeScript).
export { HOURS, Office, type HourResult, type OfficeData, runHour, VERSION } from './engine/office'
export {
  buildOffice1962DayFromExport,
  normalizeExportText,
  parseExportedOfficeHour,
  runStructuredHour,
  toExportedOfficeHour,
  UPSTREAM_COMMIT,
} from './structure/exportHour'
export { isFirstVespersOfNextDay, collectOf } from './structure/eve'
export * from './structure/schema'
export {
  extractLaudesCommemorations,
  type HeadingZh,
  type ResolveHeadingInput,
  resolveHeadingZh,
  resolveRankClassZh,
  resolveTemporalOrLatinZh,
} from './zh/headings'
export {
  BrowserOfficeClient,
  type BrowserDaySummary,
  type BrowserHourOutput,
  type BrowserOfficeClientOptions,
  type BundleManifest,
} from './browser/client'
