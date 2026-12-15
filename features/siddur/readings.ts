// 每日读经卡片数据（public/data/siddur/，由 scripts/siddur/build-readings.mjs 生成）的类型与加载。
// 按月分文件：YYYY/MM.json，月文件内以 "MM-DD" 为键（与殉道录 bilingual 数据同样的做法）。
import { loadJson } from '../../utils/loadJson'

const ROOT = '/data/siddur/'

export interface LangText {
  version: string
  license: string
  /** 该版本的出处（Sefaria 返回的 versionSource） */
  source: string
  /** [["44:18", "…"], …] */
  verses: Array<[string, string]>
}

export interface SiddurText {
  ref: string
  source: 'Sefaria'
  url: string
  /** 从哪段全文截出（本周段落的第 1 段） */
  excerptOf?: string
  he: LangText
  en: LangText
}

export interface Reading {
  name: { en: string, he: string }
  type: string
  /** kind = 'week' 时为该安息日的日期 */
  date?: string
  /** kind = 'week' 时只有 @hebcal/leyning 分段的第 1 段 */
  torah: string[]
  /** kind = 'week' 时：全段在 Sefaria 的链接 */
  full?: Array<{ ref: string, url: string }>
  haftara: string[]
  megillah: string[]
}

export interface SiddurDay {
  hebrewDate: { en: string, he: string }
  /** 光明节另有 chanukah：day = 光明节第几天（前夕为 null），candles = 当晚点几支蜡烛（第 8 天为 null） */
  holidays: Array<{ en: string, he: string, chanukah?: { day: number | null, candles: number | null } }>
  /** today = 当天有读经；week = 当天没有，显示本周安息日的段落 */
  kind: 'today' | 'week'
  readings: Reading[]
  psalm: { ref: string, siddur: string }
}

export interface SiddurMonth {
  calendar: string
  days: Record<string, SiddurDay>
  texts: Record<string, SiddurText>
}

export interface SiddurManifest {
  from: string
  to: string
  generated: string
  calendar: string
  months: string[]
}

const cache = new Map<string, Promise<unknown>>()
function cached<T>(file: string): Promise<T> {
  if (!cache.has(file)) {
    const request = loadJson<T>(ROOT + file)
    request.catch(() => cache.delete(file)) // 失败不缓存，下次可重试
    cache.set(file, request)
  }
  return cache.get(file) as Promise<T>
}

export const loadManifest = () => cached<SiddurManifest>('manifest.json')

/** "2026-12-15" → 该月文件与该日条目（不在数据范围内时 day 为 undefined） */
export async function loadDay(isoDate: string) {
  const [year, month, day] = isoDate.split('-')
  const manifest = await loadManifest()
  if (!manifest.months.includes(`${year}/${month}`))
    return { manifest, month: undefined, day: undefined }
  const file = await cached<SiddurMonth>(`${year}/${month}.json`)
  return { manifest, month: file, day: file.days[`${month}-${day}`] }
}

/** 本机日期 → "YYYY-MM-DD" */
export function localIsoDate(date = new Date()) {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}
