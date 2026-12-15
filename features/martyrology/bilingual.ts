// 殉道圣人录拉中配对数据（public/data/martyrology/bilingual/，由 scripts/martyrology/build-bilingual.mjs 与 build-frame.mjs 生成）的类型与加载。
// 每日条目只按“日期”配对；拉丁与中文的条目各自成列，不做逐条对齐（中文译本参考了西班牙语版）。
import { loadJson } from '../../utils/loadJson'
import type { LunaFile } from './luna'

const ROOT = '/data/martyrology/bilingual/'

/** 页脚脚注（多为“Quorum nomina: …”同伴名单）：n 是书里的脚注号（每月从 1 起），at 是脚注号在 text 里的位置（插在该位置之前） */
export interface EntryNote {
  n: number
  at: number
  la: string
}

export interface BilingualEntry {
  n: number
  star?: boolean
  text: string
  notes?: EntryNote[]
  /** 'paddle' = 拉丁条目是用 PaddleOCR 补回的（仅作数据来源标记） */
  src?: string
  /** 仅中文：该条只见于西班牙语版（拉丁 2004 版没有） */
  esOnly?: boolean
}

export interface BilingualDay {
  la?: { roman: string, entries: BilingualEntry[], absent?: Array<{ n: number, note: string }> }
  zh?: { heading: string, roman: string, luna: string[], entries: BilingualEntry[], notes?: string }
}

export interface MonthFile {
  month: number
  days: Record<string, BilingualDay>
}

export interface FramePair { la: string[], zh: string[] }
export interface FrameReading {
  n: number
  group: 'tempus' | 'sanctorum' | 'communia'
  date?: string
  title: { la: string, zh: string }
  variants: Array<{ cit: { la: string, zh: string }, la: string, zh: string }>
}
export interface Frame {
  luna: FramePair
  ordo: { intra: Array<FramePair & { n: number }>, extra: Array<FramePair & { n: number }> }
  movable: Array<{ n: number, title: { la: string, zh: string }, la: string[], zh: string[], note?: { la: string, zh: string } }>
  readings: FrameReading[]
  prayers: { head: FramePair, items: Array<FramePair & { n: number }> }
}

const cache = new Map<string, Promise<unknown>>()
function cached<T>(path: string): Promise<T> {
  if (!cache.has(path)) {
    const request = loadJson<T>(ROOT + path)
    request.catch(() => cache.delete(path)) // 失败不缓存，下次可重试
    cache.set(path, request)
  }
  return cache.get(path) as Promise<T>
}

export const loadFrame = () => cached<Frame>('frame.json')
export const loadLuna = () => cached<LunaFile>('luna.json')
export const loadMonth = (month: number) => cached<MonthFile>(`${String(month).padStart(2, '0')}.json`)

const MONTH_LA = ['ianuarii', 'februarii', 'martii', 'aprilis', 'maii', 'iunii', 'iulii', 'augusti', 'septembris', 'octobris', 'novembris', 'decembris']

/** "07-12" → "Die 12 iulii"（拉丁文宣报日期，书里的写法） */
export function latinDieLine(key: string): string {
  const [month, day] = key.split('-').map(Number)
  return `Die ${day} ${MONTH_LA[month - 1]}`
}

// 显示用的标记字符（私用区）：MrPair.vue 把脚注号渲染成上标、把脚注行渲染成小字附注
export const NOTE_MARK_OPEN = '\uE000'
export const NOTE_MARK_CLOSE = '\uE001'
export const NOTE_LINE_OPEN = '\uE002'
export const NOTE_LINE_CLOSE = '\uE003'

/** 条目 → 一行文字："6*. In civitate …"；正文里的脚注号用标记字符括起来 */
export function entryLine(entry: BilingualEntry): string {
  let text = entry.text
  for (const note of [...(entry.notes ?? [])].sort((a, b) => b.at - a.at))
    text = `${text.slice(0, note.at)}${NOTE_MARK_OPEN}${note.n}${NOTE_MARK_CLOSE}${text.slice(note.at)}`
  return `${entry.n}${entry.star ? '*' : ''}. ${text}`
}

/** 条目的页脚脚注，每条一行（书里排在该页底部，小字） */
export function entryNoteLines(entry: BilingualEntry): string[] {
  return (entry.notes ?? []).map(note => `${NOTE_LINE_OPEN}${note.n}${NOTE_LINE_CLOSE}${note.la}`)
}

/** 带日期的短读经（圣人庆日与 12 月 26–28 日）：'MM-DD' → 篇号 */
export function readingDates(frame: Frame): Record<string, number> {
  const out: Record<string, number> = {}
  for (const reading of frame.readings) {
    if (reading.date)
      out[reading.date] = reading.n
  }
  return out
}
