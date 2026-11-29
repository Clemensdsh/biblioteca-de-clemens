import { fixedLineKey, psalmLineKey } from './psalmKey.mjs'
import { fetchJson } from './runtime/http'
import type { RuntimeContext } from './runtime/types'

export const PSALMS_ZH_SCHEMA = 'officium1962.psalms-zh.v1'

export interface PsalmsZhLine {
  /** 中文；`**…**` 表示与思高原文不同、依武加大改动的部分 */
  z: string
  /** 注释编号（从 1 起），对应所在篇 notes[编号-1] */
  n?: number[]
}

export interface PsalmsZhPsalm {
  reviewed: boolean
  notes: string[]
  lines: Record<string, PsalmsZhLine>
}

export interface PsalmsZhData {
  schemaVersion: string
  source: string
  fixed: Record<string, string>
  /** 赞美天主、赞主曲、谢主曲、西默盎：整行拉丁 → 中文（含改动注释编号，注释在 canticleNotes） */
  canticles?: Record<string, PsalmsZhLine>
  canticleNotes?: string[]
  /** 时辰名（夜课经…晚经） */
  hourNames?: Record<string, string>
  /** 每日抬头中文：r 等级，t 当日礼仪名，c 当日纪念（来源 gCatholic，简体） */
  headings?: Record<string, { r: string, t: string, c?: string[] }>
  psalms: Record<string, PsalmsZhPsalm>
}

/**
 * 按需加载用的公共部分（psalms-zh/core.json，scripts/officium1962/psalms-zh-split.mjs 生成）：
 * 除各篇圣咏外的全部内容，另有每篇文件的 SHA-256。
 */
export const PSALMS_ZH_CORE_SCHEMA = 'officium1962.psalms-zh-core.v1'
export type PsalmsZhCore = Omit<PsalmsZhData, 'psalms' | 'schemaVersion'> & {
  schemaVersion: string
  psalmsSchemaVersion: string
  psalmFiles: Record<string, string>
}

export async function loadPsalmsZhCore(context: RuntimeContext): Promise<PsalmsZhCore> {
  const data = await fetchJson<PsalmsZhCore>(context, 'psalms-zh/core.json')
  if (data?.schemaVersion !== PSALMS_ZH_CORE_SCHEMA || data.psalmsSchemaVersion !== PSALMS_ZH_SCHEMA)
    throw new Error(`Unsupported psalms-zh core schema: ${data?.schemaVersion}`)
  return data
}

/** 一组块里出现的圣咏篇号（与渲染器 lookupPsalmLine 所查的行一致：text 与 verses 中「篇:节」开头的行）。 */
export function psalmNumbersIn(blocks: Array<{ text?: string[], verses?: string[] }>): string[] {
  const numbers = new Set<string>()
  for (const block of blocks) {
    for (const line of [...(block.text || []), ...(block.verses || [])]) {
      const match = /^(\d+):\d+/.exec(line)
      if (match)
        numbers.add(String(Number(match[1])))
    }
  }
  return [...numbers]
}

/** 只含给定篇目的 PsalmsZhData（其余部分取自 core）。 */
export function psalmsZhFrom(core: PsalmsZhCore, psalms: Record<string, PsalmsZhPsalm>): PsalmsZhData {
  const { psalmFiles: _files, psalmsSchemaVersion, ...rest } = core
  return { ...rest, schemaVersion: psalmsSchemaVersion, psalms }
}

export async function loadPsalmsZh(context: RuntimeContext): Promise<PsalmsZhData> {
  const data = await fetchJson<PsalmsZhData>(context, 'psalms-zh.json')
  if (data?.schemaVersion !== PSALMS_ZH_SCHEMA)
    throw new Error(`Unsupported psalms-zh schema: ${data?.schemaVersion}`)
  return data
}

export interface PsalmZhMatch {
  psalm: number
  line: PsalmsZhLine
}

/** 某一行拉丁圣咏节（"59:3 Deus, …"）对应的中文；没有则返回 undefined。 */
export function lookupPsalmLine(data: PsalmsZhData | undefined, line: string): PsalmZhMatch | undefined {
  if (!data)
    return undefined
  const key = psalmLineKey(line)
  if (!key)
    return undefined
  const psalm = Number(key.split(':')[0])
  const hit = data.psalms[String(psalm)]?.lines[key]
  return hit ? { psalm, line: hit } : undefined
}

/** 圣三光荣经、亡者结句等固定诵句的中文。 */
export function lookupFixedLine(data: PsalmsZhData | undefined, line: string): string | undefined {
  return data?.fixed[fixedLineKey(line)]
}

/** 颂歌（Te Deum、Benedictus、Magnificat、Nunc dimittis）某一行的中文。 */
export function lookupCanticleLine(data: PsalmsZhData | undefined, line: string): PsalmsZhLine | undefined {
  return data?.canticles?.[fixedLineKey(line)]
}

export interface ZhSegment {
  text: string
  changed: boolean
  /** 礼仪提示（对应拉丁行里的红色斜体，如“（捶胸）”）；中文里写作 `{（捶胸）}` */
  rubric?: boolean
}

/** 把含 `**粗体**` 与 `{礼仪提示}` 的中文切成片段，供模板逐段渲染（不使用 v-html）。 */
export function splitZhSegments(text: string): ZhSegment[] {
  const out: ZhSegment[] = []
  text.split('**').forEach((part, index) => {
    if (!part)
      return
    part.split(/\{([^}]*)\}/).forEach((piece, i) => {
      if (piece)
        out.push(i % 2 === 1 ? { text: piece, changed: false, rubric: true } : { text: piece, changed: index % 2 === 1 })
    })
  })
  return out
}