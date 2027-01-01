<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { formatZh } from '../../features/liturgiaHorarum/zhFormat'
import { carrySource } from '../../features/liturgiaHorarum/carrySource'
import { type RowRubrics, rubricsZh } from '../../features/liturgiaHorarum/rubricsZh'
import { nameSaint } from '../../features/liturgiaHorarum/nameSlots'
import { type AlignedGroup, alignPsalm, PSALM_KEY, splitZhPsalm } from '../../features/liturgiaHorarum/align'
import { checkManual, latinUnits, manualGroups } from '../../features/liturgiaHorarum/manualAlign'
import { alignLines, LINE_KEY, OMIT_ZH } from '../../features/liturgiaHorarum/lineAlign'
import { splitPsalms } from '../../features/psalmTone/psalmHtml'
import { latinEndings, pointedGroups, pointLatinPsalm } from '../../features/psalmTone/latinTone'
import { scoreWidth, startScoreWidth } from '../../features/psalmTone/scoreWidth'
import type { LatinPointed } from '../../features/psalmTone/latinTone'
import { pointBody, zhToneAllowed } from '../../features/psalmTone/zhPsalm'
import { ZH_TONES, zhToneGabc } from '../../features/psalmTone/zhTones'
import { applyZhOverrides } from '../../features/psalmTone/overrides'
import type { ZhOverrideEntry } from '../../features/psalmTone/overrides'
import ZhToneEditor from './ZhToneEditor.vue'
import PsalmTone from './PsalmTone.vue'
import { type Celebration, isBioRow, type Part, withoutBio, type ZhBlocks, type ZhRow, type ZhText, postureMarks } from '../../features/liturgiaHorarum/data'

const props = defineProps<{
  hour: Celebration['hours'][number]
  blocks: Record<string, string>
  zhBlocks: ZhBlocks
  display: 'latin' | 'chinese' | 'parallel'
  /** the Chinese version shown (for the manual edit data of Chinese psalm tones) */
  zhVersion?: 'hkdlc' | 'wanyou'
  showPosture: boolean
  /** show the saint's biographical note at the top of this hour (only its first hour) */
  showBio: boolean
  /** the day's saint ("圣克莱孟一世", traditional in the 香港本 view), put where the book's hymns print 聖○○ */
  saintName?: string | null
  /** 只显示这些部分（title 或选择名；晨祷等的第一块引言用 '@lead'）；日课与弥撒、诵读日课与晨祷合并时用 */
  only?: string[]
  /** 不显示这些部分 */
  omit?: string[]
  /** 不显示本时辰的版本选择（同一时辰分几段显示时，只在第一段显示） */
  noSelect?: boolean
  /** 显示时从后往前裁掉块末尾的“Et nunc oratiónem… Pater noster”（晨祷祷词代替弥撒的信友祷词时，天主经只在弥撒里念一次）；只裁显示，不动数据 */
  noPater?: boolean
  /**
   * 后面接圣人录时：结束祷词块只显示到第一个“Amen”（祷词本体），不显示后面的结束语
   * （晨祷的“Dóminus nos benedícat…”、小时辰的“Benedicámus Dómino”），那些改由圣人录的结尾承担
   * （《殉道圣人录》程序第 1、4、6 条）。只裁显示，不动数据。
   */
  trimEnd?: boolean
  /** 本时辰在页面上的先后（诵读日课与晨祷并排时：诵读日课 1、晨祷 2）；与 sourceEvent 一起，把前一时辰选的通用部分带到后一时辰 */
  order?: number
  /** 页面上最近一次“选了某个通用部分”：来自 order 更小的时辰时，本时辰的同来源选择跟着改 */
  sourceEvent?: { src: string, order: number, seq: number } | null
}>()
const emit = defineEmits<{ source: [src: string] }>()

/** the book prints "聖○○" in a hymn for any martyr, and the sources print one saint's name in other commons' texts (nameSlots.ts); the page names the day's saint there */
function named(text: string, latin: string) {
  return nameSaint(text, props.saintName, latin)
}

const PASCHAL_TAIL = /[。.]?\s*[（(]复[：:]\s*阿肋路亚[。.]?[）)]/g

/** the Chinese text of a row as shown: no 主祭/信友/全体 speaker labels in the penitential act (taken from the Mass text); the "（复：阿肋路亚）" tail of an antiphon becomes "，阿肋路亚。" where the Latin of this version of the hour has its allelúia (Eastertide), and is dropped elsewhere */
function zhBody(row: ZhRow) {
  let text = named(row.zh![1], row.la)
  if (row.zh![2]?.startsWith('弥撒忏悔词'))
    text = text.split('\n').map(line => line.replace(/^(?:主祭|信友|全体|众|会众)[：:]\s*/, '')).join('\n')
  const alleluias = (row.la.normalize('NFD').replace(/[̀-ͯ]/g, '').match(/allelu?ia/gi) ?? []).length
  const tail = alleluias ? `，${Array(Math.min(alleluias, 3)).fill('阿肋路亚').join('，')}。` : '。'
  return text.replace(PASCHAL_TAIL, tail).replace(/[ \t]+$/gm, '')
}
/** 同一时辰分段显示（合并时）时，各段共用同一个版本与选择 */
const version = defineModel<number>('version', { default: 0 })
const picked = defineModel<Record<string, number>>('picked', { default: () => reactive<Record<string, number>>({}) })

// A memorial's hour: its own parts with the common (the default) or with the weekday's (tags: version-tags.mjs),
// told apart from the other alternatives (another invitatory psalm, hymn, …).
const defaultIndex = computed(() => Math.max(0, props.hour.versions.findIndex(item => item.tag === 'default')))
const feriaAll = computed(() => props.hour.versions.findIndex(item => item.tag === 'feria:all'))
const feriaParts = computed(() => props.hour.versions.flatMap((item, index) => item.tag?.startsWith('feria:') && item.tag !== 'feria:all' ? [{ label: item.label.replace(/^纪念日：/, ''), index }] : []))
const hasSource = computed(() => feriaAll.value >= 0)
const alternatives = computed(() => props.hour.versions.flatMap((item, index) => hasSource.value ? (item.tag?.startsWith('alt:') ? [{ label: item.label, index }] : []) : [{ label: item.label, index }]))
const showSelect = computed(() => hasSource.value ? alternatives.value.length > 0 : props.hour.versions.length > 1)
const feriaPartValue = computed(() => feriaParts.value.some(p => p.index === version.value) ? version.value : -1)
const alternativeValue = computed(() => alternatives.value.some(p => p.index === version.value) ? version.value : defaultIndex.value)
// a choice standing for a titled section answers to that title (only/omit filters of the combined offices)
const partName = (part: Part) => 'choice' in part ? (part.title ?? part.choice) : (part.title ?? '@lead')
const parts = computed(() => props.hour.versions[version.value].parts.filter((part) => {
  const name = partName(part)
  return (!props.only || props.only.includes(name)) && !(props.omit && props.omit.includes(name))
}))
const postures = computed(() => postureMarks(props.hour.code, parts.value))

function chosen(part: Extract<Part, { choice: string }>) {
  return picked.value[part.choice] ?? part.default
}

// Options that come from a common (src: 殉道者通用部分、牧人通用部分…) are carried on down the page: pick one source in a
// choice and the choices after it that offer the same source take it too; what is picked further down never changes
// what is above. (Choices with the same name — a short reading and its responsory — still move together.)
function carryOn(src: string, after: number) {
  picked.value = carrySource(props.hour.versions[version.value].parts, picked.value, src, after)
}
function pick(part: Extract<Part, { choice: string }>, n: number) {
  picked.value = { ...picked.value, [part.choice]: n }
  const src = part.options[n].src
  if (!src)
    return
  carryOn(src, props.hour.versions[version.value].parts.indexOf(part))
  emit('source', src)
}
watch(() => props.sourceEvent, (event) => {
  if (event && event.order < (props.order ?? 0))
    carryOn(event.src, -1)
})

const CHINESE_TITLES: Record<string, string> = {
  HYMNUS: '赞美诗',
  PSALMODIA: '圣咏吟唱',
  'LECTIO BREVIS': '简短读经',
  'RESPONSORIUM BREVE': '短对答咏',
  PRECES: '祷词',
  ORATIO: '结束祷词',
  'ORATIO CONCLUSIVA': '结束祷词',
  'LECTIO PRIOR': '诵读一',
  'LECTIO ALTERA': '诵读二',
  'TE DEUM': '赞主诗',
  // 延长守夜（附录「圣歌与福音」）和复活守夜的诵读日课
  CANTICA: '圣歌',
  EVANGELIUM: '福音',
  EPISTOLA: '书信',
  'LECTIO TERTIA': '诵读三',
  'LECTIO QUARTA': '诵读四',
  'LECTIO QUINTA': '诵读五',
  'LECTIO SEXTA': '诵读六',
  'LECTIO SEPTIMA': '诵读七',
}

function chineseTitle(title: string | null, block: string) {
  if (texts(block).some(row => row.key === 'FIX:TE_DEUM'))      // the Latin heads the Te Deum "HYMNUS"
    return '赞主诗'
  if (title === 'CANTICUM EVANGELICUM')
    return ({ mrch: '赞主曲', mv: '谢主曲', mk: '西默盎赞主诗' } as Record<string, string>)[props.hour.code] || title
  return title ? CHINESE_TITLES[title] || title : ''
}

function blockId(part: Part) {
  return 'block' in part ? part.block : part.options[chosen(part)].block
}

const PATER = /Pater noster, qui es/
/** 从后往前裁：天主经那一行，连同前面的引入语与空行，直到祷词本体（class="preces"）或标题 */
function rowsWithoutPater(rows: ZhRow[]): ZhRow[] {
  const k = rows.findLastIndex(row => PATER.test(row.la))
  if (k < 0)
    return rows
  let start = k
  while (start > 0 && !/class="preces"|section-title/.test(rows[start - 1].la))
    start--
  return rows.slice(0, start)
}
function htmlWithoutPater(html: string): string {
  const k = html.lastIndexOf('Pater noster, qui es')
  const end = k < 0 ? -1 : html.lastIndexOf('</div>', k)
  return end < 0 ? html : html.slice(0, end + 6)
}

// A row whose own text in the chosen version does not correspond to the Latin, where the other version has a
// translation of it (row.alt, data.ts): the translation is shown, with a button for this row alone to show
// the version's own text instead. The version switch of the page and every other row are not touched.
const showOwn = reactive(new Set<string>())
const altKey = (block: string, n: number) => `${block}:${n}`
const VERSION_NAMES: Record<string, string> = { hkdlc: '香港本', wanyou: '万有真原' }
function toggleOwn(block: string, n: number) {
  const key = altKey(block, n)
  if (showOwn.has(key))
    showOwn.delete(key)
  else
    showOwn.add(key)
}
function altLabel(row: ZhRow, block: string, n: number) {
  const other = VERSION_NAMES[row.alt![2]!] ?? row.alt![2]
  const mine = row.alt![2] === 'hkdlc' ? VERSION_NAMES.wanyou : VERSION_NAMES.hkdlc
  return showOwn.has(altKey(block, n)) ? `改看${other}的对应译文` : `改看${mine}自己的文本（文本不对应）`
}

const AMEN_ROW = /class="respR"[^>]*>\s*Amen\.?\s*</
const ZH_DISMISSAL = /(阿们[。！.]?)\s*领[：:][\s\S]*$/
const ORATIO_BLOCK = /class="section-title"[^>]*>\s*ORATIO/
/** 结束祷词块：到第一个 Amen 为止（含）；不是结束祷词块或找不到 Amen 则原样（trimEnd） */
function rowsThroughAmen(rows: ZhRow[]): ZhRow[] {
  if (!rows.slice(0, 3).some(row => ORATIO_BLOCK.test(row.la)))
    return rows
  const k = rows.findIndex(row => AMEN_ROW.test(row.la))
  if (k < 0)
    return rows
  const kept = rows.slice(0, k + 1)
  // 中文译本把“阿们。领：…答：…”（结束语）写在祷词同一行里，拉丁则分开：这一行的中文也要截到“阿们”
  const last = kept[k]
  if (last.zh?.[1]) {
    const text = last.zh[1].replace(ZH_DISMISSAL, '$1')
    if (text !== last.zh[1])
      kept[k] = { ...last, zh: [last.zh[0], text, last.zh[2]] as ZhText }
  }
  return kept
}
function htmlThroughAmen(html: string): string {
  if (!ORATIO_BLOCK.test(html))
    return html
  const m = /<p class="respR">\s*Amen\.?\s*<\/p>/.exec(html)
  return m ? html.slice(0, m.index + m[0].length) : html
}

/**
 * A short reading whose Latin is two rows, the reference ("Rom 8, 3-4") and the text, has its Chinese in one row (the
 * reference line and the text), set against the reference row; the text row has none. Side by side that pushes the Latin
 * text far below the Chinese text. In the parallel view the Chinese reference line stays with the reference row and the
 * rest goes to the text row. (Same number of rows, so the notes and alternatives that go by row number are unchanged.)
 */
function refAndTextRows(rows: ZhRow[]): ZhRow[] {
  const isRef = (row?: ZhRow) => Boolean(row && /^<p class="bibleref">/.test(row.la))
  const isText = (row?: ZhRow) => Boolean(row && !row.zh && /^<p\b/.test(row.la) && !/bibleref|section-title/.test(row.la))
  return rows.map((row, i) => {
    const prev = rows[i - 1]
    if (isRef(row) && row.zh?.[0] === 't' && !row.alt && isText(rows[i + 1]) && row.zh[1].includes('\n'))
      return { ...row, zh: [row.zh[0], row.zh[1].split('\n')[0], ...row.zh.slice(2)] as ZhText }
    if (isText(row) && isRef(prev) && prev.zh?.[0] === 't' && !prev.alt && prev.zh[1].includes('\n'))
      return { ...row, zh: [prev.zh[0], prev.zh[1].split('\n').slice(1).join('\n'), ...prev.zh.slice(2)] as ZhText }
    return row
  })
}

function texts(block: string) {
  const rows = (props.zhBlocks[block] || []).map((row, n) => row.alt && !showOwn.has(altKey(block, n)) ? { ...row, zh: row.alt } : row)
  const trimmed = props.trimEnd ? rowsThroughAmen(rows) : rows
  const cut = props.noPater ? rowsWithoutPater(trimmed) : trimmed
  return props.display === 'parallel' ? refAndTextRows(cut) : cut
}

function latinHtml(part: Part, index: number) {
  const raw = props.blocks[blockId(part)] ?? ''
  const cut = props.trimEnd ? htmlThroughAmen(raw) : raw
  const html = props.noPater ? htmlWithoutPater(cut) : cut
  return index === 0 && !props.showBio ? withoutBio(html) : html
}

/** the Latin block cut into ordinary HTML and psalms (each psalm gets its tone select); null where the block has no psalm, which is shown exactly as before */
function latinSegments(part: Part, index: number) {
  const html = latinHtml(part, index)
  if (!html.includes('<div class="psalm">'))
    return null
  const segments = splitPsalms(html)
  return segments.some(segment => segment.kind === 'psalm') ? segments : null
}

// ---- Chinese psalm tones (every psalm; verses the rules cannot place are shown as they are, see features/psalmTone/zhReview.ts) ----
const ZH_TONE_STORE = 'liturgiaHorarum.zhTone.v1:'
const zhToneChoice = reactive<Record<string, string>>({})
const zhScore = reactive<Record<string, string>>({})
const zhStartEvery = ref(false)
const zhCheck = ref(false)
const zhOver = ref<ZhOverrideEntry[]>([])

async function loadZhOverrides() {
  const { allOverrides } = await import('../../features/psalmTone/overridesClient')
  zhOver.value = (await allOverrides()).zh
}

onMounted(() => {
  startScoreWidth()
  try {
    // every psalm's tone choice stored on this device (the keys are PSALM_KEYs: ZALM4, CHVAL_..., FIX:...)
    for (let i = 0; i < localStorage.length; i++) {
      const name = localStorage.key(i) ?? ''
      const key = name.slice(ZH_TONE_STORE.length)
      if (name.startsWith(ZH_TONE_STORE) && zhToneAllowed(key))
        zhToneChoice[key] = localStorage.getItem(name) ?? ''
    }
    zhStartEvery.value = localStorage.getItem(`${ZH_TONE_STORE}startEvery`) === '1'
    zhCheck.value = new URLSearchParams(location.search).has('zhToneCheck') || localStorage.getItem(`${ZH_TONE_STORE}check`) === '1'
  } catch {}
  for (const name of new Set(Object.values(zhToneChoice).filter(Boolean)))
    loadZhScore(name)
  if (Object.values(zhToneChoice).some(Boolean))
    loadZhOverrides()
})

function zhToneEligible(row: ZhRow) {
  return props.display === 'chinese' && row.zh?.[0] === 't' && zhToneAllowed(row.key)
}
const zhToneOf = (row: ZhRow) => (props.display === 'parallel' ? (parToneEligible(row) ? ZH_TONES[parNumber(row) - 1]?.name ?? '' : '') : zhToneEligible(row) ? linked.value.tone[row.key!] ?? '' : '')
/** the check mode and the start-of-every-verse flag belong to the Chinese view */
const zhCheckOn = computed(() => props.display === 'chinese' && zhCheck.value)

// the scores are laid out in the width of the hour (a longer one goes on to a second line); one per tone and width
const zhScoreKey = (name: string) => `${name}@${scoreWidth.value}`
const zhScoreOf = (name: string) => zhScore[zhScoreKey(name)] ?? ''
const zhScoreNames = new Set<string>()
async function loadZhScore(name: string) {
  const tone = ZH_TONES.find(t => t.name === name)
  const key = zhScoreKey(name)
  if (!tone || zhScore[key])
    return
  zhScoreNames.add(name)
  const { renderGabc } = await import('../../features/psalmTone/renderScore')
  zhScore[key] = await renderGabc(zhToneGabc(tone), { color: 'currentColor', width: scoreWidth.value })
}

// The tone choices are linked down the page: a psalm with no choice of its own takes the one of the psalm before it
// (what is chosen on the first psalm is the default of the ones below), and a choice of one's own, "不显示" included
// (stored as 'off'), stops that. A change never reaches the psalms above it.
const psalmOrder = computed(() => {
  const keys: string[] = []
  for (const part of parts.value) {
    for (const row of texts(blockId(part))) {
      if ((props.display === 'parallel' ? parToneEligible(row) : zhToneEligible(row)) && !keys.includes(row.key!))
        keys.push(row.key!)
    }
  }
  return keys
})
/** per psalm key of the page: the tone in force (parallel view: 1-8, Chinese view: I-VIII, '' for none) and the Latin termination */
const linked = computed(() => {
  const manual = props.display === 'parallel' ? parTone : zhToneChoice
  const tone: Record<string, string> = {}
  const ending: Record<string, string> = {}
  let curTone = ''
  let curEnding = ''
  for (const key of psalmOrder.value) {
    if (manual[key])
      curTone = manual[key] === 'off' ? '' : manual[key]
    if (parEnding[key])
      curEnding = parEnding[key]
    tone[key] = curTone
    ending[key] = curEnding
  }
  return { tone, ending }
})

function setZhTone(row: ZhRow, value: string) {
  zhToneChoice[row.key!] = value || 'off'
  try { localStorage.setItem(ZH_TONE_STORE + row.key, value || 'off') } catch {}
  if (value) {
    loadZhScore(value)
    loadZhOverrides()
  }
}

function setZhFlag(name: 'startEvery' | 'check', on: boolean) {
  if (name === 'startEvery')
    zhStartEvery.value = on
  else
    zhCheck.value = on
  try { localStorage.setItem(`${ZH_TONE_STORE}${name}`, on ? '1' : '0') } catch {}
}

/** the lines of a Chinese psalm with a tone: each body line's HTML (its characters marked), where the score goes, and what is to be told */
const zhLinesCache = new WeakMap<ZhRow, { sig: string, over: ZhOverrideEntry[], val: ReturnType<typeof zhToneLinesOf> }>()
function zhToneLines(row: ZhRow) {
  const sig = [zhToneOf(row), zhStartEvery.value, props.zhVersion].join('|')
  const hit = zhLinesCache.get(row)
  if (hit && hit.sig === sig && hit.over === zhOver.value)
    return hit.val
  const val = zhToneLinesOf(row)
  zhLinesCache.set(row, { sig, over: zhOver.value, val })
  return val
}
function zhToneLinesOf(row: ZhRow) {
  const tone = ZH_TONES.find(t => t.name === zhToneOf(row))!
  const formatted = formatZh(row.key ?? '', zhBody(row), row.la)
  const bodyAt = formatted.map((line, i) => (line.cls === 'body' ? i : -1)).filter(i => i >= 0)
  const body = bodyAt.map(i => formatted[i].text)
  const source = row.zh?.[2]
  const version = (source === 'hkdlc' || source === 'wanyou' ? source : props.zhVersion ?? 'wanyou') as 'hkdlc' | 'wanyou'
  const applied = applyZhOverrides(version, row.key ?? '', body, zhOver.value)
  const pointed = pointBody(body, tone, { startEveryVerse: zhStartEvery.value }, applied)
  for (const s of applied.stale)
    pointed.notes.push({ verse: 0, kind: 'issue', text: `手动数据与原文不符（原文已改？），未应用：第 ${s.entry.from}–${s.entry.to} 行` })
  return {
    version,
    body,
    lines: formatted.map((line, i) => {
      const b = bodyAt.indexOf(i)
      return { line, html: b >= 0 ? pointed.html[b] : null, score: b === 0 }
    }),
    notes: pointed.notes,
    rows: pointed.rows,
    /** per body line, its HTML (or null where it is shown as it is) */
    bodyHtml: pointed.html,
  }
}

// ---- the parallel view: one tone for the pair ----
// The reader chooses one tone (1-8) for a psalm; the Latin is pointed in that tone by jgabc's rules and the Chinese in the
// same tone of 《天路妙音》, each by its own text's verses. The two are not made to match: where the verse-by-verse pairing
// does not hold, the Latin block and the Chinese block stand side by side as they are, each pointed on its own.
const PAR_STORE = 'liturgiaHorarum.parallelTone.v1:'
const PAR_END_STORE = 'liturgiaHorarum.parallelTone.v1.ending:'
const parTone = reactive<Record<string, string>>({})
const parEnding = reactive<Record<string, string>>({})
const parEndings = reactive<Record<number, string[]>>({})
const parLatin = reactive<Record<string, LatinPointed>>({})
const parRows = new Map<string, ZhRow>()
const parInflight = new Set<string>()

onMounted(startScoreWidth)
// after a resize the scores are laid out again in the new width (the Chinese ones, and the Latin ones of the parallel view)
watch(scoreWidth, () => {
  for (const name of zhScoreNames)
    loadZhScore(name)
  for (const row of parRows.values()) {
    if (parNumber(row))
      prepareParallel(row)
  }
})

onMounted(() => {
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const name = localStorage.key(i) ?? ''
      if (name.startsWith(PAR_STORE) && zhToneAllowed(name.slice(PAR_STORE.length)))
        parTone[name.slice(PAR_STORE.length)] = localStorage.getItem(name) ?? ''
      else if (name.startsWith(PAR_END_STORE))
        parEnding[name.slice(PAR_END_STORE.length)] = localStorage.getItem(name) ?? ''
    }
  } catch {}
  for (const key of Object.keys(parTone)) {
    const row = parRows.get(key)
    if (row && parNumber(row))
      prepareParallel(row)
  }
})

/** a psalm row of the parallel view: a Latin psalm with its Chinese text */
function parToneEligible(row: ZhRow) {
  return props.display === 'parallel' && row.zh?.[0] === 't' && zhToneAllowed(row.key) && /^\s*<div class="psalm">/.test(row.la)
}
/** called by the template for each psalm row: remembers it so that a tone restored from this device is prepared once the page is up */
function parTouch(row: ZhRow) {
  parRows.set(row.key!, row)
  if (parNumber(row) && !parLatinOf(row))
    queueMicrotask(() => prepareParallel(row))
  return ''
}
const parNumber = (row: ZhRow) => Number(linked.value.tone[row.key!] ?? 0)
const hashOf = (s: string) => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36) }
/** the ending used: the reader's if the tone has it, else the tone's first */
function parEndingOf(row: ZhRow) {
  const list = parEndings[parNumber(row)]
  if (!list)
    return null
  const mine = linked.value.ending[row.key!]
  return mine && list.includes(mine) ? mine : list[0] ?? ''
}
function parLatinId(row: ZhRow) {
  const ending = parEndingOf(row)
  return ending === null ? '' : `${parNumber(row)}|${ending}|${row.key}|${hashOf(row.la)}|${scoreWidth.value}`
}
const parLatinOf = (row: ZhRow): LatinPointed | null => (parToneEligible(row) && parNumber(row) ? parLatin[parLatinId(row)] ?? null : null)

async function prepareParallel(row: ZhRow) {
  const num = parNumber(row)
  if (!num)
    return
  const flight = `${row.key}|${num}|${linked.value.ending[row.key!] ?? ''}|${scoreWidth.value}`
  if (parInflight.has(flight))
    return
  parInflight.add(flight)
  const tone = ZH_TONES[num - 1]
  loadZhScore(tone.name)
  loadZhOverrides()
  try {
    if (!parEndings[num])
      parEndings[num] = await latinEndings(num)
    const id = parLatinId(row)
    if (id && !parLatin[id])
      parLatin[id] = await pointLatinPsalm(row.la, num, parEndingOf(row) ?? '', scoreWidth.value)
  } catch (error) {
    const id = parLatinId(row)
    if (id)
      parLatin[id] = { html: null, svg: '', problem: `拉丁调式无法显示：${String(error)}` }
  } finally {
    parInflight.delete(flight)
  }
}

function setParTone(row: ZhRow, value: string) {
  parTone[row.key!] = value || 'off'
  try { localStorage.setItem(PAR_STORE + row.key, value || 'off') } catch {}
  if (value)
    prepareParallel(row)
}
function setParEnding(row: ZhRow, value: string) {
  parEnding[row.key!] = value
  try { localStorage.setItem(PAR_END_STORE + row.key, value) } catch {}
  prepareParallel(row)
}

const parGroupCache = new Map<string, string[] | null>()
/** the Latin of group g of the verse-by-verse pairing, pointed, or null (show it as it is) */
function parLatinGroup(row: ZhRow, g: number): string | null {
  const pointed = parLatinOf(row)?.html
  const groups = aligned(row)
  if (!pointed || !groups)
    return null
  const id = parLatinId(row)
  if (!parGroupCache.has(id))
    parGroupCache.set(id, pointedGroups(pointed, groups.map(x => x.la)))
  return parGroupCache.get(id)?.[g] ?? null
}
const parLatinWhole = (row: ZhRow) => parLatinOf(row)?.html ?? null

const parZhCache = new WeakMap<ZhRow, { lines: ReturnType<typeof zhToneLines>, map: Array<Array<string | null>> }>()
/** per group of the pairing, per Chinese line: its pointed HTML (the whole psalm is pointed once, then cut where the pairing cut it) */
function parZhGroup(row: ZhRow, g: number): Array<string | null> {
  const groups = aligned(row)
  if (!groups || !zhToneOf(row))
    return []
  const lines = zhToneLines(row)
  let hit = parZhCache.get(row)
  if (!hit || hit.lines !== lines) {
    let at = 0
    const map = groups.map(group => (group.kind === 'verse' || group.kind === 'doxology'
      ? group.zh.map((text) => {
          for (let i = at; i < lines.body.length; i++) {
            if (lines.body[i].trim() === text.trim()) {
              at = i + 1
              return lines.bodyHtml[i]
            }
          }
          return null
        })
      : []))
    hit = { lines, map }
    parZhCache.set(row, hit)
  }
  return hit.map[g] ?? []
}

/** the biographical note's rows, at the top of the hour's first block, when not shown here */
function hiddenRow(part: Part, index: number, n: number) {
  if (index !== 0 || props.showBio)
    return false
  const rows = texts(blockId(part))
  const firstKeyed = rows.findIndex(row => row.key)
  return (firstKeyed < 0 || n < firstKeyed) && isBioRow(rows[n].la)
}

// Psalms and canticles in the parallel view: verse by verse where the pairing is certain
// (features/liturgiaHorarum/align.ts), otherwise the whole text as one block as before.
const alignCache = new WeakMap<ZhRow, AlignedGroup[] | null>()
function aligned(row: ZhRow): AlignedGroup[] | null {
  if (props.display !== 'parallel' || !row.key || row.zh?.[0] !== 't')
    return null
  const lineKey = LINE_KEY.test(row.key)
  if (!lineKey && !PSALM_KEY.test(row.key))
    return null
  if (!alignCache.has(row)) {
    let groups: AlignedGroup[] | null = null
    if (lineKey) {
      // the Lord's Prayer and the Te Deum: fixed line pairings (lineAlign.ts)
      groups = alignLines(row.key, row.la, row.zh[1])
    }
    else {
      const formatted = formatZh(row.key, row.zh[1], row.la)
      const { head, body } = splitZhPsalm(row.zh[1], formatted.filter(line => line.cls === 'body').length)
      // a hand-made pairing of this exact text comes first, if it still fits the text
      if (row.manual) {
        const units = latinUnits(row.la)
        if (units && checkManual(row.manual, units.units, body.join('\n')).length === 0)
          groups = manualGroups(row.manual, { la: units.head, zh: head }, units.units)
      }
      if (!groups) {
        const result = alignPsalm(row.la, head, body)
        groups = result.ok ? result.groups : null
      }
    }
    alignCache.set(row, groups)
  }
  return alignCache.get(row) ?? null
}

/** a line after a mediant (※, or * in some 香港本 psalms) or flex (†, ＋) line is the verse's second half: indent it like the Latin */
function zhContinues(lines: string[], i: number) {
  return i > 0 && /[※†*＋]\s*$/.test(lines[i - 1])
}

/** the Chinese of the Latin row's rubrics (rubricsZh.ts): a row of rubrics only when it has no Chinese of its own, else the rubric beside its text */
function rubricOf(row: ZhRow): RowRubrics | null {
  const rubrics = rubricsZh(row.la)
  if (!rubrics)
    return null
  // the Chinese prints the direction itself ("（以下数节可以省略）" in the Te Deum): no second one of ours
  if (row.zh?.[0] === 't' && row.zh[1].split('\n').some(line => OMIT_ZH.test(line.trim())))
    return null
  if (rubrics.alone)
    return row.zh ? null : rubrics
  return row.zh && row.zh[0] !== 'm' ? rubrics : null
}

/** a hymn whose Chinese did not correspond to this Latin hymn was removed from the data (scripts/liturgia-horarum/repair-hymns.mjs) */
function hymnWithoutChinese(row: ZhRow) {
  return !row.zh && row.la.includes('<div class="hymn"')
}

function note(zh: ZhText | null) {
  if (!zh) return ''
  if (zh[0] === 'm') return '中文本此处所配为另一篇圣咏，不予显示'
  if (zh[0] === 's' || zh[0] === 'o') return '文本不对应'
  if (zh[0] === 'c') return '后半篇取自圣咏集'
  if (zh[2]) return `取自${({ hkdlc: '香港本', wanyou: '万有真原' } as Record<string, string>)[zh[2]] || zh[2]}`
  return ''
}

// a note is shown once over a run of rows that share it (the Confiteor's rows all come from one Mass text)
function noteBefore(block: string, n: number) {
  const rows = texts(block)
  const here = note(rows[n].zh)
  const previous = rows.slice(0, n).reverse().find(row => row.zh)
  return here && here !== note(previous?.zh ?? null) ? here : ''
}

</script>

<template>
  <div class="lh-hour" :class="`is-${display}`" :lang="display === 'latin' ? 'la' : 'zh-Hans'">
    <div v-if="hasSource && !noSelect" class="lh-choice no-print" lang="zh-CN">
      <span>可选部分取自</span>
      <button type="button" class="lh-source" :class="{ 'is-on': version === defaultIndex }" @click="version = defaultIndex">通用部分</button>
      <button type="button" class="lh-source" :class="{ 'is-on': version === feriaAll }" @click="version = feriaAll">平日部分</button>
      <select v-if="feriaParts.length" :value="feriaPartValue" @change="version = Number(($event.target as HTMLSelectElement).value) >= 0 ? Number(($event.target as HTMLSelectElement).value) : defaultIndex">
        <option :value="-1">仅个别部分取自平日…</option>
        <option v-for="item in feriaParts" :key="item.index" :value="item.index">{{ item.label }}</option>
      </select>
    </div>
    <label v-if="showSelect && !noSelect" class="lh-choice no-print" lang="zh-CN">
      <span>{{ hasSource ? '其他可选' : '本时辰可选' }}</span>
      <select :value="hasSource ? alternativeValue : version" @change="version = Number(($event.target as HTMLSelectElement).value)">
        <option v-if="hasSource" :value="defaultIndex">不改用</option>
        <option v-for="item in alternatives" :key="item.index" :value="item.index">{{ item.label }}</option>
      </select>
    </label>

    <template v-for="(part, index) in parts" :key="`${version}-${index}`">
      <p v-if="showPosture && postures[index]" class="lh-posture">{{ postures[index] }}</p>
      <label v-if="'choice' in part" class="lh-choice no-print" lang="zh-CN">
        <span>{{ display !== 'latin' && part.choice === '圣母歌' ? '圣母对经' : part.choice }}</span>
        <select :value="chosen(part)" @change="pick(part, ($event.target as HTMLSelectElement).selectedIndex)">
          <option v-for="(option, n) in part.options" :key="n" :value="n">{{ option.label }}</option>
        </select>
      </label>
      <div v-if="display === 'latin' && latinSegments(part, index)" class="lh-text">
        <template v-for="(segment, s) in latinSegments(part, index)!" :key="s">
          <PsalmTone v-if="segment.kind === 'psalm'" :html="segment.html" :name="segment.name" />
          <div v-else class="lh-text-run" v-html="segment.html" />
        </template>
      </div>
      <div v-else-if="display === 'latin'" class="lh-text" v-html="latinHtml(part, index)" />
      <template v-else-if="texts(blockId(part)).some(row => row.zh || rubricOf(row))">
        <template v-for="(row, n) in texts(blockId(part))" :key="n">
          <!-- the parallel view: one tone for the pair (Latin and Chinese each pointed on their own), the two scores in a row of their own -->
          <div v-if="parToneEligible(row)" class="lh-choice lh-tone-bar no-print" lang="zh-CN" :data-par="parTouch(row)">
            <span>圣咏调式</span>
            <select :value="parNumber(row) ? String(parNumber(row)) : ''" @change="setParTone(row, ($event.target as HTMLSelectElement).value)">
              <option value="">不显示</option>
              <option v-for="(tone, i) in ZH_TONES" :key="tone.name" :value="String(i + 1)">第{{ tone.name }}调</option>
            </select>
            <template v-if="parNumber(row) && (parEndings[parNumber(row)]?.length ?? 0) > 1">
              <span>拉丁终止式</span>
              <select :value="parEndingOf(row) ?? ''" @change="setParEnding(row, ($event.target as HTMLSelectElement).value)">
                <option v-for="ending in parEndings[parNumber(row)]" :key="ending" :value="ending">{{ ending }}</option>
              </select>
            </template>
            <span v-if="parLatinOf(row)?.problem" class="lh-tone-note">{{ parLatinOf(row)!.problem }}</span>
          </div>
          <div v-if="parToneEligible(row) && parNumber(row) && (parLatinOf(row)?.svg || zhScoreOf(zhToneOf(row)))" class="lh-pair-score no-print">
            <div v-if="parLatinOf(row)?.svg" class="lh-tone-score" lang="la" v-html="parLatinOf(row)!.svg" />
            <div v-if="zhScoreOf(zhToneOf(row))" class="lh-zh-score" v-html="zhScoreOf(zhToneOf(row))" />
          </div>
          <template v-if="hiddenRow(part, index, n)" />
          <!-- a psalm paired verse by verse: one grid row per verse (stacked on a phone) -->
          <template v-else-if="aligned(row)">
            <div v-for="(group, g) in aligned(row)!" :key="g" class="lh-parallel lh-pair" :class="`lh-pair-${group.kind}`">
              <div class="lh-text" lang="la" v-html="parLatinGroup(row, g) ?? group.la" />
              <div class="lh-zh-column">
                <p v-if="g === 0 && noteBefore(blockId(part), n)" class="lh-zh-note">〔{{ noteBefore(blockId(part), n) }}〕</p>
                <p v-for="(text, k) in (g === 0 ? rubricOf(row)?.before : [])" :key="`rb${k}`" class="lh-zh-rubric">{{ text }}</p>
                <template v-if="group.kind === 'head' || group.kind === 'section'">
                  <p v-for="(line, lineNo) in formatZh(row.key!, group.zh.join('\n'), group.la)" :key="lineNo" :class="`lh-zh-${line.cls === 'label' ? 'body' : line.cls}`">{{ line.text }}</p>
                </template>
                <template v-else-if="group.kind === 'rubric'">
                  <p v-for="(line, lineNo) in group.zh" :key="lineNo" class="lh-zh-rubric">{{ line }}</p>
                </template>
                <template v-else>
                  <template v-for="(line, lineNo) in group.zh" :key="lineNo">
                    <p v-if="parZhGroup(row, g)[lineNo]" class="lh-zh-body lh-zh-tone" :class="{ 'lh-zh-cont': zhContinues(group.zh, lineNo) }" v-html="parZhGroup(row, g)[lineNo]" />
                    <p v-else class="lh-zh-body" :class="{ 'lh-zh-cont': zhContinues(group.zh, lineNo) }">{{ line }}</p>
                  </template>
                </template>
                <p v-for="(text, k) in (g === aligned(row)!.length - 1 ? rubricOf(row)?.after : [])" :key="`ra${k}`" class="lh-zh-rubric">{{ text }}</p>
              </div>
            </div>
          </template>
          <div v-else-if="display === 'parallel' || row.zh || row.key === '@title' || rubricOf(row) || hymnWithoutChinese(row)" :class="[display === 'parallel' ? 'lh-parallel' : '', { 'lh-title-row': row.key === '@title' }]">
            <div v-if="display === 'parallel'" class="lh-text" lang="la" v-html="parLatinWhole(row) ?? row.la" />
            <div class="lh-zh-column">
              <p v-if="row.key === '@title' && 'title' in part" class="lh-zh-title">{{ chineseTitle(part.title, blockId(part)) }}</p>
              <p v-else-if="row.zh && row.zh[0] === 'm'" class="lh-zh-note">〔{{ note(row.zh) }}〕</p>
              <p v-else-if="hymnWithoutChinese(row)" class="lh-zh-note">〔此处暂无与拉丁文对应的中文赞美诗〕</p>
              <template v-else-if="!row.zh && rubricOf(row)">
                <p v-for="(text, k) in rubricOf(row)!.before" :key="k" class="lh-zh-rubric">{{ text }}</p>
              </template>
              <div v-else-if="row.zh" class="lh-zh-item" :class="{ 'lh-zh-bio': isBioRow(row.la) }">
                <p v-if="noteBefore(blockId(part), n)" class="lh-zh-note">〔{{ noteBefore(blockId(part), n) }}〕</p>
                <p v-for="(text, k) in rubricOf(row)?.before" :key="`rb${k}`" class="lh-zh-rubric">{{ text }}</p>
                <div v-if="zhToneEligible(row)" class="lh-choice no-print" lang="zh-CN">
                  <span>圣咏调式（试用）</span>
                  <select :value="zhToneOf(row)" @change="setZhTone(row, ($event.target as HTMLSelectElement).value)">
                    <option value="">不显示</option>
                    <option v-for="tone in ZH_TONES" :key="tone.name" :value="tone.name">第{{ tone.name }}调</option>
                  </select>
                  <template v-if="zhToneOf(row)">
                    <label><input type="checkbox" :checked="zhStartEvery" @change="setZhFlag('startEvery', ($event.target as HTMLInputElement).checked)"> 每节起始</label>
                    <label><input type="checkbox" :checked="zhCheck" @change="setZhFlag('check', ($event.target as HTMLInputElement).checked)"> 检查</label>
                  </template>
                </div>
                <template v-if="zhToneOf(row)">
                  <div class="lh-zh-tone" :class="{ 'is-check': zhCheckOn }">
                    <template v-for="(item, lineNo) in zhToneLines(row).lines" :key="lineNo">
                      <div v-if="item.score && display === 'chinese' && zhScoreOf(zhToneOf(row))" class="lh-zh-score" v-html="zhScoreOf(zhToneOf(row))" />
                      <p v-if="item.html !== null" class="lh-zh-body" v-html="item.html" />
                      <p v-else :class="item.line.cls === 'label' ? 'lh-zh-body' : `lh-zh-${item.line.cls}`"><template v-if="item.line.cls === 'label'"><span class="lh-zh-label">{{ item.line.text }}</span><span>{{ item.line.content }}</span></template><template v-else>{{ item.line.text }}</template></p>
                    </template>
                    <ol v-if="zhCheckOn" class="lh-zh-check-list">
                      <li v-for="r in zhToneLines(row).rows" :key="r.verse">
                        {{ r.lines.join(' / ') }}<br>
                        <template v-if="r.parts">起始「{{ r.parts.start || '—' }}」折转「{{ r.parts.flex || '—' }}」中止「{{ r.parts.mediant }}」终止「{{ r.parts.term }}」</template>
                        <template v-else>未点：{{ r.issues.join('；') }}</template>
                      </li>
                    </ol>
                    <ZhToneEditor v-if="zhCheckOn" :version="zhToneLines(row).version" :psalm="row.key!" :body="zhToneLines(row).body" :rows="zhToneLines(row).rows" @saved="loadZhOverrides" />
                  </div>
                </template>
                <template v-else>
                  <p v-for="(line, lineNo) in formatZh(row.key ?? '', zhBody(row), row.la)" :key="lineNo" :class="line.cls === 'label' ? 'lh-zh-body' : `lh-zh-${line.cls}`"><template v-if="line.cls === 'label'"><span class="lh-zh-label">{{ line.text }}</span><span>{{ line.content }}</span></template><template v-else>{{ line.text }}</template></p>
                </template>
                <p v-for="(text, k) in rubricOf(row)?.after" :key="`ra${k}`" class="lh-zh-rubric">{{ text }}</p>
                <button v-if="row.alt" type="button" class="lh-alt no-print" @click="toggleOwn(blockId(part), n)">{{ altLabel(row, blockId(part), n) }}</button>
              </div>
            </div>
          </div>
        </template>
      </template>
      <div v-else :class="display === 'parallel' ? 'lh-parallel' : ''">
        <div v-if="display === 'parallel'" class="lh-text" lang="la" v-html="latinHtml(part, index)" />
        <div class="lh-zh-column">
          <p v-if="'title' in part && part.title" class="lh-zh-title">{{ chineseTitle(part.title, blockId(part)) }}</p>
          <p class="lh-zh-missing">中文本无此部分</p>
        </div>
      </div>
    </template>
  </div>
</template>

<style scoped>
.lh-posture {
  margin: 1.6rem 0 0;
  color: var(--lh-red);
  font-family: var(--va-font-sans, system-ui, sans-serif);
  font-size: 0.75rem;
  letter-spacing: 0.04em;
}

.lh-posture + .lh-text > :deep(:first-child) {
  margin-top: 0.2rem;
}

.lh-choice {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem 0.6rem;
  align-items: center;
  margin: 1rem 0;
  padding: 0.45rem 0.7rem;
  border: 1px solid var(--va-c-divider);
  border-radius: 4px;
  background: color-mix(in srgb, var(--lh-red) 5%, var(--va-c-bg));
  color: var(--va-c-text-light);
  font-family: var(--va-font-sans, system-ui, sans-serif);
  font-size: 0.82rem;
}

.lh-choice select {
  min-height: 2.1rem;
  /* a flex item is at least as wide as its longest option unless allowed to shrink */
  min-width: 0;
  max-width: 100%;
  border: 1px solid var(--va-c-divider);
  border-radius: 4px;
  background: var(--va-c-bg);
  color: var(--va-c-text);
  font: inherit;
}

.lh-source {
  min-height: 2.1rem;
  padding: 0 0.8rem;
  border: 1px solid var(--va-c-divider);
  border-radius: 4px;
  background: var(--va-c-bg);
  color: var(--va-c-text);
  font: inherit;
  cursor: pointer;
}

.lh-source.is-on {
  border-color: var(--lh-red);
  background: color-mix(in srgb, var(--lh-red) 12%, var(--va-c-bg));
  color: var(--lh-red);
}

.lh-text {
  line-height: 1.7;
  overflow-wrap: break-word;
}

/* the runs of HTML around the psalms lay out as if they were still direct children of .lh-text */
.lh-text-run { display: contents; }

.lh-zh-column {
  line-height: 1.8;
  font-size: calc(1.04rem * var(--lh-zh-font-scale, 1));
  overflow-wrap: break-word;
}

.lh-zh-column > p,
.lh-zh-item p {
  margin: 0.35rem 0;
}

.lh-zh-title {
  margin-top: 1.8rem !important;
  color: var(--lh-heading);
  font-weight: 700;
}

.lh-title-row .lh-text :deep(p),
.lh-title-row .lh-zh-title {
  margin: 1.8rem 0 0.5rem !important;
  line-height: 1.7;
}
.lh-title-row .lh-text :deep(.section-title) { margin: 0; }
.lh-title-row .lh-text :deep(p:empty) { display: none; }
.lh-zh-item .lh-zh-title, .lh-zh-ref, .lh-zh-label { color: var(--lh-red); }
.lh-zh-item .lh-zh-title { margin-top: 0.35rem !important; }
.lh-zh-subtitle, .lh-zh-idea { font-style: italic; }

.lh-zh-rubric {
  color: var(--lh-red);
  font-style: italic;
  font-size: 0.85em;
}

/* a saint's note, small like the Latin one */
.lh-zh-bio {
  font-size: 0.85em;
}

.lh-zh-note {
  color: var(--va-c-text-light);
  font-family: var(--va-font-sans, system-ui, sans-serif);
  font-size: 0.78em;
}

.lh-alt {
  margin: 0.2rem 0 0;
  padding: 0;
  border: 0;
  background: none;
  color: var(--va-c-text-light);
  font-family: var(--va-font-sans, system-ui, sans-serif);
  font-size: 0.78em;
  text-decoration: underline;
  text-underline-offset: 0.2em;
  cursor: pointer;
}

/* Chinese psalm tone (trial): termination characters bold, two-note characters underlined; the check mode shows every part */
.lh-zh-tone :deep(.zt-term) { font-weight: 700; }
.lh-zh-tone :deep(.zt-two) { text-decoration: underline; text-underline-offset: 0.2em; }
.lh-zh-tone.is-check :deep(.zt-start) { background: color-mix(in srgb, #3b82f6 28%, transparent); }
.lh-zh-tone.is-check :deep(.zt-flex) { background: color-mix(in srgb, #22c55e 30%, transparent); }
.lh-zh-tone.is-check :deep(.zt-mediant) { background: color-mix(in srgb, #f59e0b 32%, transparent); }
.lh-zh-tone.is-check :deep(.zt-term) { background: color-mix(in srgb, #ef4444 22%, transparent); }
.lh-zh-score { max-width: 100%; margin: 0.4rem 0 0.8rem; overflow-x: auto; -webkit-overflow-scrolling: touch; line-height: 0; }
.lh-zh-score :deep(svg) { max-width: none; fill: currentColor; }
/* the parallel view's tone bar and its two scores, the Latin above the Chinese, each as wide as the page (the Latin score as in PsalmTone.vue) */
.lh-tone-bar { flex-wrap: wrap; gap: 0.4rem 0.6rem; align-items: center; }
.lh-tone-bar .lh-tone-note { color: var(--lh-red); }
.lh-pair-score { margin: 0.2rem 0 0.8rem; }
.lh-pair-score .lh-tone-score { max-width: 100%; margin: 0.4rem 0 0.8rem; overflow-x: auto; -webkit-overflow-scrolling: touch; line-height: 0; }
.lh-pair-score .lh-tone-score :deep(svg) { max-width: none; fill: currentColor; }
.lh-zh-check-list { margin: 0.4rem 0; padding-left: 1.6rem; font-size: 0.82em; color: var(--va-c-text-light); }

.lh-zh-missing {
  color: var(--va-c-text-light);
  font-family: var(--va-font-sans, system-ui, sans-serif);
  font-size: 0.78em;
}

.lh-parallel {
  display: grid;
  grid-template-columns: minmax(0, var(--lh-column-width, 50%)) minmax(0, 1fr);
  column-gap: 0;
  align-items: start;
}

.lh-parallel > .lh-text { padding-right: 0.75rem; }
.lh-parallel > .lh-zh-column { padding-left: 0.75rem;
}

/* A psalm paired verse by verse: Chinese lines sit tight like the Latin verse lines, and the
   second half of a verse is indented as in the Latin. */
.lh-pair-verse .lh-zh-column > p,
.lh-pair-doxology .lh-zh-column > p {
  margin: 0;
}
.lh-pair-verse .lh-zh-column > p.lh-zh-cont,
.lh-pair-doxology .lh-zh-column > p.lh-zh-cont {
  padding-left: 1.5em;
}
.lh-pair-verse,
.lh-pair-doxology {
  margin-bottom: 0.55rem;
}
.lh-pair .lh-text :deep(.verse.last) {
  margin-bottom: 0;
}

@media (max-width: 42rem) {
  .lh-parallel {
    grid-template-columns: 1fr;
    gap: 0.5rem;
  }
  .lh-parallel > .lh-text, .lh-parallel > .lh-zh-column { padding: 0; }
  /* on a phone each verse is Latin then Chinese; keep the pair together, the next one apart */
  .lh-pair {
    gap: 0.2rem;
  }
  .lh-pair-verse,
  .lh-pair-doxology {
    margin-bottom: 0.9rem;
  }
}

.lh-text :deep(p) {
  margin: 0.35rem 0;
}

.lh-text :deep(.red),
.lh-text :deep(.redsmall),
.lh-text :deep(.rubric),
.lh-text :deep(.rubric-always-display),
.lh-text :deep(.section-title),
.lh-text :deep(.psalm-name),
.lh-text :deep(.bibleref),
.lh-text :deep(.respV)::before,
.lh-text :deep(.respR)::before,
.lh-text :deep(.resprep)::before,
.lh-text :deep(.preces .partV)::before {
  color: var(--lh-red);
}

.lh-text :deep(.redsmall),
.lh-text :deep(.rubric),
.lh-text :deep(.rubric-always-display),
.lh-text :deep(.small),
.lh-text :deep(.note) {
  font-size: 0.85em;
}

.lh-text :deep(.redsmall),
.lh-text :deep(.rubric),
.lh-text :deep(.rubric-always-display),
.lh-text :deep(.red) {
  font-style: italic;
}

.lh-text :deep(.rubric .normal),
.lh-text :deep(.rubric-always-display .normal) {
  font-style: normal;
}

.lh-text :deep(.note) {
  color: var(--va-c-text-light);
}

/* the engine's internal assembly warning (装配状态：needs_review …) sits in a few blocks; not for the reader */
.lh-text :deep(.warn) {
  display: none;
}

.lh-text :deep(.section-title) {
  margin: 1.8rem 0 0.5rem;
  color: var(--lh-heading);
  font-variant: small-caps;
  font-weight: 700;
  letter-spacing: 0.05em;
}

.lh-text :deep(.uppercase) {
  text-transform: uppercase;
  letter-spacing: 0.08em;
}

.lh-text :deep(.center) {
  text-align: center;
}

.lh-text :deep(.bold),
.lh-text :deep(.strong) {
  font-weight: normal;
}

.lh-text :deep(.psalm) {
  margin: 0.6rem 0 1rem;
}

.lh-text :deep(.psalm-name) {
  font-weight: 700;
}

.lh-text :deep(.psalm-subtitle),
.lh-text :deep(.psalm-title) {
  font-style: italic;
}

.lh-text :deep(.psalm-idea) {
  margin: 0.2rem 0 0.6rem;
  font-size: 0.9em;
}

/* Psalm lines: verse numbers in a left gutter, the second half-line indented,
   and lines too long for the screen wrapped with a hanging indent. */
.lh-text :deep(.verse) {
  position: relative;
  margin: 0;
  padding-left: 3em;
  text-indent: -1em;
}

.lh-text :deep(.verse.cont) {
  padding-left: 4em;
}

.lh-text :deep(.verse.start) {
  margin-top: 0.15rem;
}

.lh-text :deep(.verse.last) {
  margin-bottom: 0.6rem;
}

.lh-text :deep(sup) {
  margin-right: 0.2em;
  color: var(--va-c-text-light);
  font-size: 0.65em;
}

.lh-text :deep(.verse sup) {
  position: absolute;
  top: 0.45em;
  left: 0;
  width: 1.6em;
  margin: 0;
  text-align: right;
  text-indent: 0;
  line-height: 1;
}

.lh-text :deep(.lh-cross) {
  color: var(--lh-red);
}

/* The responsory after a reading in the Office of Readings */
.lh-text :deep(.reading .resp) {
  margin: 1.4rem 0 0;
  padding-bottom: 0.3rem;
  color: var(--lh-red);
  font-variant: small-caps;
  font-weight: 700;
  letter-spacing: 0.05em;
}

.lh-text :deep(.reading .resp),
.lh-text :deep(.reading .resp ~ p) {
  padding-left: 0.9rem;
  border-left: 2px solid var(--va-c-divider);
}

.lh-text :deep(.reading .resp ~ p) {
  margin: 0;
  padding-block: 0.2rem;
}

.lh-text :deep(.hymn p) {
  margin: 0;
}

.lh-text :deep(.hymn p.last) {
  margin-bottom: 0.7rem;
}

.lh-text :deep(.respV)::before {
  content: '℣. ';
}

.lh-text :deep(.respR)::before,
.lh-text :deep(.resprep)::before {
  content: '℟. ';
}

.lh-text :deep(.respons p),
.lh-text :deep(.preces p) {
  margin: 0.2rem 0;
}

.lh-text :deep(.preces .resp) {
  font-style: italic;
}

.lh-text :deep(.preces .partV) {
  padding-left: 1.5em;
}

.lh-text :deep(.preces .partV)::before {
  content: '– ';
}

.lh-text :deep(.patka) {
  display: none;
}
</style>
