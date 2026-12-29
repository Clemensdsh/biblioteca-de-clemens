// 私人晨晚祷：按结构组装一天的内容。固定文本取 fixedTexts.json（由 scripts/oratio-privata/build-fixed-texts.mjs 生成），
// 每日部分取弥撒数据（读经、结束祷词）与浏览器里的 lh-engine（次日诵读日课、晚祷结束祷词）。
// 中文一律来自现有官方文本或任务书，不生成译文；缺则如实标明。
import type { BrowserLhClient } from '../liturgiaHorarum/engine/browser/client'
import { addCivilDays, resolveCalendarDay } from '../liturgiaHorarum/engine/calendar/calendar'
import { diffFromEaster } from '../liturgiaHorarum/engine/engine/assembler'
import type { ZhBlocks, ZhRow } from '../liturgiaHorarum/engine/schema'
import { describeCalendarDay } from '../liturgiaHorarum/engine/zh/titleZh'
import { alignPsalm, PSALM_KEY, splitZhPsalm, type AlignedGroup } from '../liturgiaHorarum/align'
import { formatZh } from '../liturgiaHorarum/zhFormat'
import { checkManual, latinUnits, manualGroups } from '../liturgiaHorarum/manualAlign'
import type { ManualGroup } from '../liturgiaHorarum/engine/schema'
import { choicesFor, resolveSection, type ProperChoice, type ProperLoader, type ZhLine } from '../missale/proper'
import { keysOf, massesFor, resolveReadings, type MassReadings, type ReadingEntry, type ReadingLatin, type ReadingLoader, type ReadingSlot, type ZhVersion } from '../missale/readings'
import { CHRISM_FORM, pickThursdayMass } from '../missale/triduum'
import fixedJson from './fixedTexts.json'
import { eveningDay, marianAntiphon, openingHasAlleluia, teDeumToday, type MarianAntiphon } from './rules'

export interface Title { la: string, zh: string }

export interface VersicleRow {
  role: '℣' | '℟'
  la: string
  zh: string
  /** 句中要突出的人名（已填的名字，或未填时的 N. /（某）） */
  hl?: { la?: string, zh?: string }
}

export type Block =
  | { kind: 'text', id: string, title?: Title, la?: string, manual?: ManualGroup[], /** 已配好的逐段对照（如答唱咏：叠句与各诗节） */ groups?: AlignedGroup[], /** 引擎原样的拉丁 html（时辰礼仪页的版式） */ laHtml?: string, /** 引擎行的键，用于中文分行格式（zhFormat）与逐节对齐 */ key?: string, zh?: string, ref?: string, note?: string, missing?: string, tags?: string[] }
  | { kind: 'versicles', id: string, title?: Title, rows: VersicleRow[], note?: string }
  /** 逐行对照（拉丁一行配中文一行），如垂怜经、天主经 */
  | { kind: 'pairs', id: string, title?: Title, rows: Array<{ la: string, zh: string }> }
  | { kind: 'fold', id: string, title: Title, blocks: Block[], open?: boolean }
  | { kind: 'rubric', id: string, zh: string, la?: string }
export interface Section { id: string, title: Title, blocks: Block[] }

export interface Office {
  type: 'morning' | 'evening'
  date: string
  /** 当天（晚祷为当晚所属那一天）的礼仪日名 */
  day: { zh: string, la: string, laTail: string, rank: string, psalter: string }
  sections: Section[]
  notes: string[]
}

export interface PrayerOptions {
  popeZh?: string
  popeLa?: string
  bishopZh?: string
  bishopLa?: string
}

export interface Sources {
  lh: BrowserLhClient
  proper: ProperLoader
  readings: ReadingLoader
}

interface FixedItem { la: string, laHtml?: string, key?: string, manual?: ManualGroup[], zh: string, status: string, needsUserConfirmation: boolean }
interface PrecesItem {
  n: number
  ref: string | null
  V: { la: string, zh: string, status: string }
  R: { la: string, zh: string, status: string }
  subst?: 'pope' | 'bishop'
  needsUserConfirmation: boolean
}
export const FIXED = fixedJson as unknown as {
  items: Record<'opening' | 'openingLent' | 'invOpening' | 'teDeum' | 'benedictus' | 'magnificat' | 'nuncDimittis' | 'pater' | 'blessingMorning' | 'noctemQuietam' | 'examen', FixedItem>
  marian: Record<MarianAntiphon, FixedItem>
  confiteor: Array<{ id: string, la: string, zh: string, rows: Array<{ la: string, laHtml: string, key: string, zh: string }> }>
  ps94: { rows: Array<{ la: string, laHtml: string, key: string, zh: string, manual?: ManualGroup[] }> }
  acclamations: Record<'verbum' | 'deoGratias' | 'gloriaTibi' | 'laudTibi', { la: string, zh: string }>
  paterLines: Array<{ la: string, zh: string }>
  kyrieLines: Array<{ la: string, zh: string }>
  kyrie: { la: string, zh: string }
  preces: PrecesItem[]
  credo: Array<{ id: string, la: string, zh: string, rows: Array<{ rubric: boolean, la: string, zh: string }> }>
  goodFridayCollect: FixedItem
}

/** 引擎的拉丁行 html → 文本（保留分行，去掉节号与标签） */
export function htmlLines(html: string): string[] {
  return html
    .replace(/<sup>[^<]*<\/sup>/g, '')
    .replace(/<br\s*\/?>/g, '\n')
    .replace(/<\/(p|div)>/g, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;|&#8239;/g, ' ')
    .replace(/&amp;/g, '&')
    .split('\n')
    .map(l => l.replace(/[ \t]+/g, ' ').trim())
    .filter(Boolean)
}

/**
 * 福音圣歌、序经圣咏、赞主诗：拉丁与中文逐节对齐（同时辰礼仪页 LhHour 的对照视图，features/liturgiaHorarum/align.ts）；
 * 对不齐时返回 null，页面整段并排显示。
 */
export function alignedGroups(b: { laHtml?: string, key?: string, zh?: string, manual?: ManualGroup[], groups?: AlignedGroup[] }): AlignedGroup[] | null {
  if (b.groups)
    return b.groups
  if (!b.laHtml || !b.key || !b.zh || !(PSALM_KEY.test(b.key) || b.key === 'FIX:TE_DEUM'))
    return null
  const formatted = formatZh(b.key, b.zh, b.laHtml)
  const { head, body } = splitZhPsalm(b.zh, formatted.filter(line => line.cls === 'body').length)
  const result = alignPsalm(b.laHtml, head, body)
  if (result.ok)
    return result.groups
  // 对不齐时用引擎数据里人工配好的分组（同 LhHour），仍须与现文相符
  if (b.manual) {
    const units = latinUnits(b.laHtml)
    if (units && checkManual(b.manual, units.units, body.join('\n')).length === 0)
      return manualGroups(b.manual, { la: units.head, zh: head }, units.units)
  }
  return null
}

const fixedBlock = (id: string, item: FixedItem, title?: Title, extra: Partial<Extract<Block, { kind: 'text' }>> = {}): Block =>
  ({ kind: 'text', id, title, la: item.la, laHtml: item.laHtml, key: item.key, manual: item.manual, zh: item.zh, ...extra })

const text = (l: ZhLine) => typeof l === 'string' ? l : l.t

const dayInfo = (date: string) => {
  const d = describeCalendarDay(date).find(x => x.isDefault) ?? describeCalendarDay(date)[0]
  const laTail = d.latin.startsWith(d.latinName) ? d.latin.slice(d.latinName.length).trim() : ''
  return { zh: d.name, la: d.latinName, laTail, rank: d.rank, psalter: d.psalter }
}

// ---------------------------------------------------------------- Preces

function precesBlocks(o: PrayerOptions): Block[] {
  // 教宗、主教的名字：填了就换入；没填时拉丁保留 N.，中文“某”加括号。页面把名字用斜体、另一颜色突出
  const subst = (kind: 'pope' | 'bishop' | undefined, la: string, zh: string): { la: string, zh: string, hl?: VersicleRow['hl'] } => {
    if (!kind)
      return { la, zh }
    const nameLa = (kind === 'pope' ? o.popeLa : o.bishopLa)?.trim() || 'N.'
    const nameZh = (kind === 'pope' ? o.popeZh : o.bishopZh)?.trim() || '（某）'
    return { la: la.replace(/N\.$/, nameLa), zh: zh.replace('某', nameZh), hl: { la: nameLa, zh: nameZh } }
  }
  const rows: VersicleRow[] = []
  for (const p of FIXED.preces) {
    const v = subst(p.subst, p.V.la, p.V.zh)
    rows.push({ role: '℣', la: v.la, zh: v.zh, ...(v.hl ? { hl: v.hl } : {}) })
    rows.push({ role: '℟', la: p.R.la, zh: p.R.zh })
  }
  return [
    { kind: 'pairs', id: 'kyrie', rows: FIXED.kyrieLines },
    { kind: 'pairs', id: 'pater', title: { la: 'Pater noster', zh: '天主经' }, rows: FIXED.paterLines },
    { kind: 'versicles', id: 'preces', rows },
  ]
}
// ---------------------------------------------------------------- 弥撒读经与结束祷词

type ReadingSlotKey = Extract<ReadingSlot, 'lectio-1' | 'psalmus' | 'lectio-2' | 'alleluia' | 'evangelium'>
const SLOT_TITLE: Record<ReadingSlotKey, Title> = {
  'lectio-1': { la: 'Lectio I', zh: '读经一' },
  'psalmus': { la: 'Psalmus responsorius', zh: '答唱咏' },
  'lectio-2': { la: 'Lectio II', zh: '读经二' },
  'alleluia': { la: 'Alleluia', zh: '福音前欢呼' },
  'evangelium': { la: 'Evangelium', zh: '福音' },
}

function readingLatin(l: ReadingLatin | undefined): string | undefined {
  if (!l)
    return undefined
  const out: string[] = []
  const head = l.head?.replace(/([A-Za-zæœ])(\d)/g, '$1 $2').replace(/\s+/g, ' ').trim()
  if (head)
    out.push(l.ref && !/\d/.test(head) ? `${head} ${l.ref}` : head)
  if (l.incipit)
    out.push(l.incipit)
  const form = l.forms?.find(f => f.id === 'short') ?? l.forms?.[0]
  if (form) {
    out.push(...(form.paras ?? form.lines ?? []).map(x => x.t))
  }
  else if (l.paras?.length) {
    out.push(...l.paras)
  }
  else if (l.stanzas?.length) {
    if (l.refrain)
      out.push(`℟. ${l.refrain}`)
    for (const s of l.stanzas)
      out.push(...s.lines)
  }
  else if (l.verse?.length) {
    out.push(`℟. ${l.refrain ?? ''}`.trim(), ...l.verse)
  }
  else if (l.lines?.length) {
    out.push(...l.lines)
  }
  return out.join('\n')
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

/** 弥撒读经的拉丁 → 与引擎相同的标记（出处红字、提要斜体、答唱咏按诗节、叠句为 ℟），页面照时辰礼仪页的样式显示 */
function readingHtml(l: ReadingLatin | undefined, part: 'all' | 'head' | 'body' = 'all'): string | undefined {
  if (!l)
    return undefined
  const out: string[] = []
  const head = l.head?.replace(/([A-Za-zæœ])(\d)/g, '$1 $2').replace(/\s+/g, ' ').trim()
  if (head)
    out.push(`<p class="bibleref">${esc(l.ref && !/\d/.test(head) ? `${head} ${l.ref}` : head)}</p>`)
  if (l.incipit)
    out.push(`<p class="psalm-title">${esc(l.incipit)}</p>`)
  const headCount = out.length
  const form = l.forms?.find(f => f.id === 'short') ?? l.forms?.[0]
  if (form) {
    out.push(...(form.paras ?? form.lines ?? []).map(x => `<p${x.rubric ? ' class="rubric"' : ''}>${esc(x.t)}</p>`))
  }
  else if (l.paras?.length) {
    out.push(...l.paras.map(p => `<p>${esc(p)}</p>`))
  }
  else if (l.stanzas?.length) {
    if (l.refrain)
      out.push(`<div class="respons"><p class="respR">${esc(l.refrain)}</p></div>`)
    for (const s of l.stanzas) {
      out.push('<div class="psalm">', ...s.lines.map(line => `<p class="verse start">${esc(line)}</p>`), '</div>')
      if (l.refrain)
        out.push(`<div class="respons"><p class="respR">${esc(l.refrain)}</p></div>`)
    }
  }
  else if (l.verse?.length) {
    const r = l.refrain ? `<p class="respR">${esc(l.refrain)}</p>` : ''
    out.push(`<div class="respons">${r}<p class="respV">${l.verse.map(esc).join('<br/>')}</p>${r}</div>`)
  }
  else if (l.lines?.length) {
    out.push(...l.lines.map(line => `<p>${esc(line)}</p>`))
  }
  const html = part === 'head' ? out.slice(0, headCount) : part === 'body' ? out.slice(headCount) : out
  return html.join('\n')
}

/** 答唱咏逐段对照：中文按叠句切成诗节，与拉丁诗节数相同时，叠句配叠句、诗节配诗节 */
function psalmGroups(l: ReadingLatin | undefined, zh: string[]): AlignedGroup[] | undefined {
  if (!l?.stanzas?.length || !l.refrain || zh.length < 3)
    return undefined
  const refrainZh = zh[0]
  const stanzas: string[][] = []
  for (let i = 1; i < zh.length; i++) {
    const line = zh[i]
    if (line === refrainZh)
      continue
    if (zh[i - 1] === refrainZh || !stanzas.length)
      stanzas.push([line])
    else
      stanzas[stanzas.length - 1].push(line)
  }
  if (stanzas.length !== l.stanzas.length)
    return undefined
  const refrain: AlignedGroup = { kind: 'verse', la: `<p class="respR">${esc(l.refrain)}</p>`, zh: [refrainZh] }
  const out: AlignedGroup[] = [refrain]
  l.stanzas.forEach((s, i) => {
    out.push({ kind: 'verse', la: s.lines.map(line => `<p class="verse start">${esc(line)}</p>`).join('\n'), zh: stanzas[i] }, refrain)
  })
  return out
}

function pickMass(masses: MassReadings[], date: string): MassReadings | undefined {
  if (date.slice(5) === '12-25')
    return masses[masses.length - 1] // 圣诞：日间弥撒（天明弥撒）
  return masses.find(m => !/前夕|守夜|前夜/.test(m.n ?? '')) ?? masses[0]
}

async function readingBlocks(date: string, src: Sources, notes: string[]): Promise<{ lectiones: Block[], gospel: Block[] }> {
  const cal = resolveCalendarDay(date)
  const sinceEaster = diffFromEaster(cal)
  const none = (why: string) => {
    const missing: Block = { kind: 'text', id: 'missing-readings', missing: why }
    return { lectiones: [missing], gospel: [] }
  }
  if (sinceEaster === -1) {
    notes.push('圣周六白天没有弥撒，读经与结束祷词从略。')
    return { lectiones: [], gospel: [] }
  }
  const day = await src.readings.day(date)
  if (!day)
    return none('这一天没有弥撒读经数据（本站弥撒数据只有 2021–2036 年）。')
  let mass: MassReadings | undefined
  let version: ZhVersion = 'wanyou'
  if (sinceEaster === -3) {
    // 圣周四：圣油弥撒（万有真原只有晚餐弥撒，取台湾本）
    const w = pickThursdayMass(day.wanyou ?? [], true)
    const t = pickThursdayMass(day.taiwan ?? [], true)
    mass = w ?? t
    version = w ? 'wanyou' : 'taiwan'
    notes.push('圣周四晨祷取圣油弥撒的读经与结束祷词。')
  }
  else {
    const m = massesFor(day, 'wanyou')
    mass = m && pickMass(m.masses, date)
    version = m?.from ?? 'wanyou'
  }
  if (!mass)
    return none('这一天没有读经表。')
  if (version !== 'wanyou')
    notes.push('万有真原没有这一天的读经表，中文改用台湾主教团版。')
  const entries = await src.readings.entries(keysOf([mass]))
  const resolved = resolveReadings(mass, entries)
  const extras = Object.values(resolved).reduce((n, list) => n + Math.max(0, (list?.length ?? 0) - 1), 0)
  if (extras > 0)
    notes.push(`本日弥撒读经另有 ${extras} 篇可选或并列的经文，这里只取第一篇（全部见弥撒页）。`)

  const A = FIXED.acclamations
  const build = (slot: ReadingSlotKey): Block[] => {
    const r = resolved[slot]?.[0]
    const title = SLOT_TITLE[slot]
    // 当日表里本来就没有这一位置（如圣周四圣油弥撒、圣诞日间弥撒没有福音前欢呼）：不显示空位
    if (!r && !mass.s.some(s => s.slot === slot) && (slot === 'alleluia' || slot === 'lectio-2'))
      return []
    if (!r)
      return [{ kind: 'text', id: slot, title, missing: '这一篇没有取到数据。' }]
    const zhPick = r.entry.zh[version] ?? r.entry.zh.wanyou ?? r.entry.zh.taiwan
    const zhVer: ZhVersion | undefined = r.entry.zh[version] ? version : r.entry.zh.wanyou ? 'wanyou' : r.entry.zh.taiwan ? 'taiwan' : undefined
    const zhForm = zhPick?.forms?.find(f => f.id === 'short') ?? zhPick?.forms?.[0]
    let zhLines = [zhPick?.intro, ...(zhForm ? (zhForm.lines ?? zhForm.paras ?? []).map(x => x.t) : (zhPick?.lines ?? []).map(text)), zhPick?.outro]
      .filter((x): x is string => !!x)
    const la = readingLatin(r.entry.la)
    const tags: string[] = []
    if (zhVer && zhVer !== 'wanyou')
      tags.push('中文取台湾主教团版')
    const isReading = slot === 'lectio-1' || slot === 'lectio-2' || slot === 'evangelium'
    if (!isReading) {
      return [{ kind: 'text', id: slot, title, la, laHtml: readingHtml(r.entry.la), groups: slot === 'psalmus' ? psalmGroups(r.entry.la, zhLines) : undefined, zh: zhLines.join('\n') || undefined, note: r.note, tags, missing: !la && !zhLines.length ? '这一篇暂无数据。' : undefined }]
    }
    // 读经末尾的“——上主的圣言。”“——基督的福音。”移到应答里（中文照原文；原文没有时用任务书的说法）
    let verbumZh = slot === 'evangelium' ? '基督的福音。' : '上主的圣言。'
    const last = zhLines[zhLines.length - 1]
    const m = last ? /\s*——\s*([^—]+)$/.exec(last) : null
    if (m) {
      verbumZh = /[。！]$/.test(m[1]) ? m[1] : `${m[1]}。`
      const rest = last.slice(0, m.index).trimEnd()
      zhLines = rest ? [...zhLines.slice(0, -1), rest] : zhLines.slice(0, -1)
    }
    const ending: Block = {
      kind: 'versicles',
      id: `${slot}-verbum`,
      rows: [
        { role: '℣', la: A.verbum.la, zh: verbumZh },
        slot === 'evangelium' ? { role: '℟', la: A.laudTibi.la, zh: A.laudTibi.zh } : { role: '℟', la: A.deoGratias.la, zh: A.deoGratias.zh },
      ],
    }
    if (slot !== 'evangelium') {
      return [
        { kind: 'text', id: slot, title, la, laHtml: readingHtml(r.entry.la), zh: zhLines.join('\n') || undefined, note: r.note, tags, missing: !la && !zhLines.length ? '这一篇暂无数据。' : undefined },
        ending,
      ]
    }
    // 福音：宣读福音书名后答“主，愿光荣归于你”
    const zhHead = zhLines.length && /^(?:恭读|恭讀)/.test(zhLines[0]) ? [zhLines[0]] : []
    const zhBody = zhLines.slice(zhHead.length)
    return [
      { kind: 'text', id: 'evangelium-head', title, la: undefined, laHtml: readingHtml(r.entry.la, 'head'), zh: zhHead.join('\n') || undefined, note: r.note, tags },
      { kind: 'versicles', id: 'evangelium-gloria', rows: [{ role: '℟', la: A.gloriaTibi.la, zh: A.gloriaTibi.zh }] },
      { kind: 'text', id: slot, la, laHtml: readingHtml(r.entry.la, 'body'), zh: zhBody.join('\n') || undefined, missing: !la && !zhBody.length ? '这一篇暂无数据。' : undefined },
      ending,
    ]
  }
  const lectiones = [...build('lectio-1'), ...build('psalmus'), ...build('lectio-2')]
  const gospel = [...build('alleluia'), ...build('evangelium')]
  return { lectiones, gospel }
}

async function massCollect(date: string, src: Sources, notes: string[]): Promise<Block | null> {
  const cal = resolveCalendarDay(date)
  const sinceEaster = diffFromEaster(cal)
  const title: Title = { la: 'Collecta', zh: '结束祷词' }
  if (sinceEaster === -1)
    return null
  if (sinceEaster === -2) {
    notes.push('圣周五没有弥撒，结束祷词取主受难日礼仪开始的祷词（一）。')
    return fixedBlock('collect', FIXED.goodFridayCollect, title)
  }
  const proper = await src.proper.day(date).catch(() => undefined)
  if (!proper)
    return { kind: 'text', id: 'collect', title, missing: '这一天没有弥撒专有经文数据（本站弥撒数据只有 2021–2036 年）。' }
  const cel = cal.celebrations[cal.defaultCelebration]
  let choice: ProperChoice | undefined
  if (sinceEaster === -3) {
    choice = { key: 'chrism', label: 'Missa chrismatis', id: CHRISM_FORM }
  }
  else {
    const choices = choicesFor(proper, cel.title_la)
    choice = choices.find(c => !/vigil|nocte|vesper/i.test(c.label)) ?? choices[0]
  }
  if (!choice)
    return { kind: 'text', id: 'collect', title, missing: '这一天的结束祷词拉丁文暂缺。' }
  const forms = await src.proper.forms([choice.id, choice.base].filter(Boolean) as string[])
  const sec = resolveSection(choice, forms, 'collect')
  if (!sec)
    return { kind: 'text', id: 'collect', title, missing: '这一天的结束祷词暂缺。' }
  const la = [...sec.la.lines, sec.la.conclFull ?? sec.la.concl].filter(Boolean).join('\n')
  const zhBlock = sec.wanyou ?? sec.taiwan
  const tags: string[] = []
  if (!sec.wanyou && sec.taiwan)
    tags.push('中文取台湾主教团版')
  return {
    kind: 'text',
    id: 'collect',
    title,
    la,
    zh: zhBlock ? zhBlock.lines.map(text).join('\n') : undefined,
    note: zhBlock ? undefined : '此节暂无对应官方中文。',
    tags,
  }
}

// ---------------------------------------------------------------- 晨祷

/** 信经：晨祷前加宗徒信经（credo-2），晚祷前加尼西亚—君士坦丁堡信经（credo-1），不做选项 */
function creedSection(id: 'credo-1' | 'credo-2'): Section {
  const c = FIXED.credo.find(x => x.id === id)!
  return {
    id: 'credo',
    title: { la: id === 'credo-2' ? 'Symbolum Apostolorum' : 'Symbolum Nicænum-Constantinopolitanum', zh: id === 'credo-2' ? '宗徒信经' : '大信经' },
    blocks: c.rows.map((r, i): Block => r.rubric
      ? { kind: 'rubric', id: `credo-${i}`, zh: r.zh, la: r.la }
      : { kind: 'text', id: `credo-${i}`, la: r.la, zh: r.zh }),
  }
}

export async function buildMorning(date: string, opts: PrayerOptions, src: Sources): Promise<Office> {
  const notes: string[] = []
  const sections: Section[] = []

  sections.push(creedSection('credo-2')) // 晨祷前加宗徒信经

  // 晨祷不用开端词，照时辰礼仪的序经：“上主，求你开启我的口”，接圣咏 94（不带对经）
  sections.push({
    id: 'invitatorium',
    title: { la: 'Invitatorium', zh: '序经' },
    blocks: [fixedBlock('inv-opening', FIXED.items.invOpening)],
  })
  sections.push({
    id: 'ps94',
    title: { la: 'Psalmus 94', zh: '圣咏 94' },
    // 节标题已写“圣咏 94”：去掉引擎首段里重复的篇名行（拉丁 Psalmus 94 (95)、中文“圣咏95(94)”），保留副题与引句
    blocks: FIXED.ps94.rows.map((r, i): Block => ({
      kind: 'text',
      id: `ps94-${i}`,
      la: r.la,
      laHtml: i === 0 ? r.laHtml.replace(/<div class="psalm-name">[^<]*<\/div>\n?/, '') : r.laHtml,
      key: r.key,
      manual: r.manual,
      zh: i === 0 ? r.zh.replace(/^(?:圣咏|聖詠)\s*\d+\s*[（(]\d+[）)]\n/, '') : r.zh,
    })),
  })

  const { lectiones, gospel } = await readingBlocks(date, src, notes)
  if (lectiones.length) {
    sections.push({ id: 'lectiones', title: { la: 'Liturgia verbi', zh: '读经' }, blocks: lectiones })
  }
  if (teDeumToday(date)) {
    sections.push({ id: 'te-deum', title: { la: 'Te Deum', zh: '赞主诗' }, blocks: [fixedBlock('te-deum', FIXED.items.teDeum)] })
  }
  if (gospel.length)
    sections.push({ id: 'evangelium', title: { la: 'Evangelium', zh: '福音' }, blocks: gospel })

  sections.push({ id: 'benedictus', title: { la: 'Canticum Zachariæ', zh: '赞主曲' }, blocks: [fixedBlock('benedictus', FIXED.items.benedictus)] })
  sections.push({ id: 'preces', title: { la: 'Preces', zh: '祷词' }, blocks: precesBlocks(opts) })

  const collect = await massCollect(date, src, notes)
  if (collect)
    sections.push({ id: 'collect', title: { la: 'Oratio', zh: '结束祷词' }, blocks: [{ ...collect, title: undefined } as Block] })

  sections.push({ id: 'benedictio', title: { la: 'Benedictio', zh: '降福' }, blocks: [fixedBlock('benedictio', FIXED.items.blessingMorning)] })

  return { type: 'morning', date, day: dayInfo(date), sections, notes }
}

// ---------------------------------------------------------------- 晚祷

const rowsOf = (blocks: ZhBlocks, id: string): ZhRow[] => (blocks[id] ?? []).filter(r => r.key !== '@title' && htmlLines(r.la).length > 0)

function engineRowBlock(id: string, row: ZhRow, title?: Title): Block {
  const la = htmlLines(row.la).join('\n')
  return {
    kind: 'text',
    id,
    title,
    la,
    laHtml: row.la,
    key: row.key ?? undefined,
    manual: row.manual,
    zh: row.zh ? row.zh[1] : undefined,
    note: row.zh?.[0] === 'm' ? '中文版本此处的文本与拉丁不对应。' : undefined,
    tags: row.zh?.[2] ? [`中文取自另一译本：${row.zh[2] === 'hkdlc' ? '香港教区礼仪委员会本（繁体）' : '万有真原'}`] : undefined,
    missing: row.zh ? undefined : '此段暂无对应官方中文。',
  }
}

type AnyPart = { title?: string | null, block?: string, choice?: string, default?: number, options?: Array<{ label: string, block: string }> }
const partBlockId = (p: AnyPart): string | undefined => p.block ?? p.options?.[p.default ?? 0]?.block

async function nextDayReadings(date: string, src: Sources): Promise<{ blocks: Block[], note?: string }> {
  const next = addCivilDays(date, 1)
  try {
    const [{ day }, zh] = await Promise.all([src.lh.loadDayWithRows(next), src.lh.loadChinese(next, 'wanyou')])
    const cel = day.celebrations[day.defaultCelebration]
    const version = cel.hours.find(h => h.code === 'mpc')?.versions[0]
    if (!version)
      return { blocks: [{ kind: 'text', id: 'ol', missing: '次日没有诵读日课。' }] }
    const out: Block[] = []
    const label: Record<string, Title> = {
      'LECTIO PRIOR': { la: 'Lectio prior', zh: '第一篇读经（长读经）' },
      'LECTIO ALTERA': { la: 'Lectio altera', zh: '第二篇读经（教父选读）' },
    }
    for (const part of version.parts as AnyPart[]) {
      const t = part.title ?? ''
      if (!label[t])
        continue
      const id = partBlockId(part)
      if (!id)
        continue
      rowsOf(zh, id).forEach((row, i) => {
        const isResp = /#R$/.test(row.key ?? '') || /^RESPONSORIUM/.test(htmlLines(row.la)[0] ?? '')
        const title = isResp ? { la: 'Responsorium', zh: '答唱咏' } : (i === 0 ? label[t] : undefined)
        out.push(engineRowBlock(`${t}-${i}`, row, title))
      })
    }
    return { blocks: out, note: `次日（${next}）：${dayInfo(next).zh}` }
  }
  catch {
    return { blocks: [{ kind: 'text', id: 'ol', missing: '取不到次日的诵读日课。' }] }
  }
}

async function eveningCollect(date: string, src: Sources): Promise<Block[]> {
  try {
    const [{ day }, zh] = await Promise.all([src.lh.loadDayWithRows(date), src.lh.loadChinese(date, 'wanyou')])
    const cel = day.celebrations[day.defaultCelebration]
    const version = cel.hours.find(h => h.code === 'mv')?.versions[0]
    const part = (version?.parts as AnyPart[] | undefined)?.find(p => p.title === 'ORATIO')
    const id = part && partBlockId(part)
    if (!id)
      return [{ kind: 'text', id: 'collect', missing: '取不到当晚的结束祷词。' }]
    const rows: ZhRow[] = []
    for (const r of rowsOf(zh, id)) {
      if (r.key === null || /^FIX:CONCLUSIO/.test(r.key ?? ''))
        break
      rows.push(r)
    }
    return rows.map((r, i) => engineRowBlock(`collect-${i}`, r))
  }
  catch {
    return [{ kind: 'text', id: 'collect', missing: '取不到当晚的结束祷词。' }]
  }
}

export async function buildEvening(date: string, opts: PrayerOptions, src: Sources): Promise<Office> {
  const e = eveningDay(date)
  const notes: string[] = []
  const sections: Section[] = []
  sections.push(creedSection('credo-1')) // 晚祷前加大信经（尼西亚—君士坦丁堡信经）
  if (e.date !== date)
    notes.push(`今晚是 ${e.date} 的第一晚祷。`)
  if (e.season === 'triduum')
    notes.push('圣三日期间，通常不另念晚祷（与当日礼仪合并）；这里仍照引擎给出。')

  sections.push({
    id: 'opening',
    title: { la: 'Introductio', zh: '开端词' },
    blocks: [fixedBlock('opening', openingHasAlleluia(e) ? FIXED.items.opening : FIXED.items.openingLent)],
  })

  sections.push({
    id: 'examen',
    title: { la: 'Brevis examen conscientiæ', zh: '简短省察' },
    blocks: [
      { kind: 'text', id: 'examen', la: FIXED.items.examen.la, zh: FIXED.items.examen.zh },
      ...FIXED.confiteor.map((c): Block => ({
        kind: 'fold',
        open: c.id === 'conf1', // 默认展开 Confíteor 忏悔词
        id: c.id,
        title: { la: c.la, zh: c.zh },
        blocks: c.rows.map((r, i): Block => ({ kind: 'text', id: `${c.id}-${i}`, la: r.la, laHtml: r.laHtml, key: r.key, zh: r.zh })),
      })),
    ],
  })

  const ol = await nextDayReadings(date, src)
  sections.push({
    id: 'lectiones',
    title: { la: 'Officium lectionis (cras)', zh: '次日诵读日课' },
    blocks: [...(ol.note ? [{ kind: 'rubric', id: 'ol-note', zh: ol.note } as Block] : []), ...ol.blocks],
  })

  sections.push({ id: 'magnificat', title: { la: 'Canticum Beatæ Mariæ Virginis', zh: '谢主曲' }, blocks: [fixedBlock('magnificat', FIXED.items.magnificat)] })
  sections.push({ id: 'preces', title: { la: 'Preces', zh: '祷词' }, blocks: precesBlocks(opts) })
  sections.push({ id: 'nunc', title: { la: 'Canticum Simeonis', zh: '西默盎赞主曲' }, blocks: [fixedBlock('nunc', FIXED.items.nuncDimittis)] })
  sections.push({ id: 'collect', title: { la: 'Oratio', zh: '结束祷词' }, blocks: await eveningCollect(date, src) })
  sections.push({ id: 'noctem', title: { la: 'Benedictio', zh: '夜祷降福' }, blocks: [fixedBlock('noctem', FIXED.items.noctemQuietam)] })

  const marian = marianAntiphon(date)
  if (marian) {
    const titles: Record<MarianAntiphon, Title> = {
      alma: { la: 'Alma Redemptoris Mater', zh: '圣母对经：Alma Redemptoris Mater' },
      ave: { la: 'Ave, Regina cælorum', zh: '圣母对经：Ave, Regina cælorum' },
      regina: { la: 'Regina cæli', zh: '圣母对经：Regina cæli' },
      salve: { la: 'Salve, Regina', zh: '圣母对经：Salve, Regina' },
    }
    sections.push({ id: 'marian', title: titles[marian], blocks: [fixedBlock('marian', FIXED.marian[marian])] })
  }
  else {
    notes.push('圣周四至周六不放圣母对经。')
  }

  return { type: 'evening', date, day: dayInfo(e.date), sections, notes }
}
