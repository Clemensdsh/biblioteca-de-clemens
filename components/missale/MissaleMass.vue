<script setup lang="ts">
import { useHead } from '@unhead/vue'
import { computed, onBeforeUnmount, onMounted, provide, reactive, ref, watch } from 'vue'
import DayChoice from './DayChoice.vue'
import OrdoItems from './OrdoItems.vue'
import ProperText from './ProperText.vue'
import ReadingText from './ReadingText.vue'
import SequenceText from './SequenceText.vue'
import LhHour from '../liturgiaHorarum/LhHour.vue'
import { type Celebration as LhCelebration, type Day as LhDay, LiturgiaHorarumLoader, type ZhBlocks as LhZhBlocks, type ZhVersion as LhZhVersion } from '../../features/liturgiaHorarum/data'
import { saintNameZh } from '../../features/liturgiaHorarum/titleZh'
import { combinationNotes, defaultOpening, type HourFilter, LAUDES_IN_MASS, olFilter, type OpeningMode, unavailableReason } from '../../features/coniunctio/rules'
import { massWithHours } from '../../features/coniunctio/massHours'
import { SequenceLoader, sequenceFor, type SequenceData } from '../../features/missale/sequentia'
import PassionText from '../../components/missale/PassionText.vue'
import { type SabbatoTab, CHRISM_FORM, cenaSections, chrismSections, isCenaDomini, triduumKind, triduumSections, triduumTitle } from '../../features/missale/triduum'
import { pickThursdayMass } from '../../features/missale/triduum'
import { evangelistaOf, keysOf, massesFor, READING_SLOTS, VIGIL_SLOTS, ReadingLoader, resolveReadings, type DayReadings, type ReadingEntry, type ReadingSlot, type ResolvedReading, type ZhVersion } from '../../features/missale/readings'
import { choicesFor, type ProperChoice, type ProperDay, type ProperForm, ProperLoader, resolveSection, SLOT_SECTION } from '../../features/missale/proper'
import { celebrationNameZh, RANK_ZH, titleZh } from '../../features/liturgiaHorarum/titleZh'
import { blessingsFor } from '../../features/missale/benedictio'
import { type CalendarDay, MissaleCalendar, seasonDay, seasonLabelZh } from '../../features/missale/calendar'
import { dayFlags, eucharisticWarnings, evalWhen, MISSALE_CTX, type MissaleCtx, saintVars } from '../../features/missale/dayContext'
import type { OrdoData, OrdoPart } from '../../features/missale/ordo'
import { prefacesFor } from '../../features/missale/praefatio'
import benedictionesJson from '../../features/missale/benedictiones.json'
import ordoJson from '../../features/missale/ordoMissae.json'
import ordoTriduumJson from '../../features/missale/ordoTriduum.json'
import praefationesJson from '../../features/missale/praefationes.json'

const ordo = ordoJson as unknown as OrdoData
const triduumOrdo = ordoTriduumJson as unknown as OrdoData
const praefationes = praefationesJson as unknown as OrdoData
const benedictiones = benedictionesJson as unknown as OrdoData

/**
 * embedded：嵌在别的页面（时辰礼仪页）里用——日期、庆典、显示方式由父页面给，不读写网址，不显示页头与日期栏。
 * hours：在弥撒里嵌入晨祷（与诵读日课）；不给时由本页的“加晨祷”勾选项决定。
 */
const props = defineProps<{
  embedded?: boolean
  date?: string
  cel?: number
  display?: 'parallel' | 'latin' | 'chinese'
  hours?: { ol?: boolean, laudes?: boolean }
  /** 前面加序经（嵌入时由父页面给；单独的弥撒页用自己的勾选项） */
  inv?: boolean
}>()

const description = '新礼弥撒礼仪（据 2002 年拉丁第三版《罗马弥撒经书》）弥撒常规与感恩经第一至第四式，拉丁文与《感恩祭典》中文对照。'
if (!props.embedded) {
  useHead({
    title: '弥撒礼仪',
    htmlAttrs: { lang: 'zh-CN' },
    link: [{ rel: 'canonical', href: 'https://clemensdsh.xyz/missale-romanum/' }],
    meta: [
      { name: 'description', content: description },
      { name: 'robots', content: 'index,follow' },
      { property: 'og:title', content: '弥撒礼仪' },
      { property: 'og:description', content: description },
      { property: 'og:type', content: 'website' },
      { property: 'og:url', content: 'https://clemensdsh.xyz/missale-romanum/' },
    ],
  })
}

const displayLocal = ref<'parallel' | 'latin' | 'chinese'>('parallel')
const display = computed({
  get: () => props.display ?? displayLocal.value,
  set: (v) => { displayLocal.value = v },
})
const showRubrics = ref(true)
const fontScale = ref(1)
const chosen = ref<Record<string, string>>({})
/** 有执事参礼：福音前后、平安礼、遣散词的“执事或主祭”读作执事；否则读作主祭 */
const deacon = ref(false)
/** 不按礼仪日取舍，列出所有可变经文（感恩经第一式的各节日插句、追思弥撒专用段等） */
const showAll = ref(false)

onMounted(() => {
  try {
    const savedDisplay = localStorage.getItem('missale.display')
    if (savedDisplay === 'latin' || savedDisplay === 'chinese')
      displayLocal.value = savedDisplay
    showRubrics.value = localStorage.getItem('missale.rubrics') !== 'false'
    deacon.value = localStorage.getItem('missale.deacon') === 'true'
    showAll.value = localStorage.getItem('missale.showAll') === 'true'
    fontScale.value = Math.min(1.35, Math.max(0.9, Number(localStorage.getItem('missale.font')) || 1))
    chosen.value = JSON.parse(localStorage.getItem('missale.chosen') || '{}')
  }
  catch {}
})

function remember(key: string, value: string) {
  try {
    localStorage.setItem(`missale.${key}`, value)
  }
  catch {}
}

watch(displayLocal, value => remember('display', value))
watch(showRubrics, value => remember('rubrics', String(value)))
watch(fontScale, value => remember('font', String(value)))
watch(deacon, value => remember('deacon', String(value)))
watch(showAll, value => remember('showAll', String(value)))

function choose(group: string, option: string) {
  chosen.value = { ...chosen.value, [group]: option }
  remember('chosen', JSON.stringify(chosen.value))
}

// ---- 日期 → 礼仪日（礼历取自时辰礼仪数据），挂钩颂谢词与隆重降福 ----
let calendar: MissaleCalendar | undefined
let sequence = 0
const date = ref('')
const range = ref<{ from: string, to: string }>()
const day = ref<CalendarDay>()
const celebration = ref(0)
const dayError = ref('')
const RANK_WORD = /^(.*?),?\s+(sollemnitas|festum|memoria(?: ad libitum)?|pro commemoratione|Hebdomada \d+ Psalterii)$/

function localDate(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
function addDays(value: string, n: number) {
  const [y, m, d] = value.split('-').map(Number)
  return localDate(new Date(y, m - 1, d + n, 12))
}

const season = computed(() => date.value ? seasonDay(date.value) : undefined)
const current = computed(() => day.value?.celebrations[celebration.value])
// 圣周五、圣周六（含复活前夕守夜礼）不是普通弥撒：换用专门的礼仪结构（features/missale/triduum.ts、ordoTriduum.json）
const triduum = computed(() => triduumKind(season.value))
const sabbatoTab = ref<SabbatoTab>('vigilia')
/** 圣周四有两台弥撒：晚间的“主的晚餐弥撒”（默认）与上午（主教座堂）的“圣油弥撒”（专有经文格式 tempore:97）；由“弥撒格式”下拉选择 */
const holyThursday = computed(() => isCenaDomini(season.value))
const chrismMass = computed(() => holyThursday.value && properChoice.value?.id === CHRISM_FORM)
const cena = computed(() => holyThursday.value && !chrismMass.value)
/** 圣周四切换按钮：选中圣油弥撒或晚间的主的晚餐弥撒（即换用相应的专有经文格式） */
function pickThursday(chrism: boolean) {
  const c = properChoices.value.find(x => (x.id === CHRISM_FORM) === chrism)
  if (c)
    properKey.value = c.key
}
const massSections = computed(() => triduum.value ? triduumSections(triduum.value, sabbatoTab.value, triduumOrdo, ordo) : cena.value ? cenaSections(triduumOrdo, ordo) : chrismMass.value ? chrismSections(triduumOrdo, ordo) : ordo.sections)
const triduumHead = computed(() => triduum.value ? triduumTitle(triduum.value, sabbatoTab.value) : undefined)
/** 复活前夕的光荣颂沿用弥撒常规里的那一段 */
const gloriaPart = computed(() => ordo.sections.flatMap(section => section.parts).find(part => part.id === 'gloria'))
const titleParts = computed(() => {
  const title = current.value?.title_la || ''
  const m = RANK_WORD.exec(title)
  return m ? [m[1], m[2]] : [title, '']
})
function nameZh(title: string) {
  const main = RANK_WORD.exec(title)?.[1] ?? title
  return celebrationNameZh(main) ?? titleZh(main, date.value) ?? ''
}
// ---- 当日专有经文（拉丁 + 两家中文）----
const zhVersion = ref<'taiwan' | 'wanyou'>('taiwan')
/** 福音前欢呼的标题随季节：四旬期、圣周与圣周四不唱阿肋路亚（Ordo Lectionum Missae 事前规定），其余日子唱阿肋路亚 */
const noAlleluia = computed(() => ['quadragesima', 'hebdomada-sancta'].includes(season.value?.season ?? '') || (season.value?.season === 'triduum' && season.value?.weekday === 4))
const slotLa = (id: string, la: string) => id === 'alleluia' ? (noAlleluia.value ? 'Versus ante Evangelium' : 'Allelúia') : la
const slotZh = (id: string, zh: string) => id === 'alleluia' ? (noAlleluia.value ? '福音前欢呼' : '阿肋路亚') : zh
const OWN_NAMES: Record<string, string> = { introit: '进堂咏', collect: '集祷经', offertory: '献礼祷词', communion: '领主咏', postcommunion: '领主后经' }
/** 2002 年版之后新增的纪念日：说明哪几节是专有文本、来源是否为梵蒂冈官方 */
function post2002Note(n?: { source?: { status?: string }, own?: string[] }) {
  if (!n) return undefined
  const own = (n.own?.length ? n.own : ['collect']).map(k => OWN_NAMES[k] ?? k).join('、')
  const src = n.source?.status === 'secondary' ? '，据捷克主教团礼仪委员会网站（liturgie.cz）转录，未取得梵蒂冈原件' : ''
  return `拉丁文：2002 年版之后新增的纪念日，仅${own}为该纪念日专有文本${src}；其余各节取自所列共同篇。`
}
const properLoader = new ProperLoader()
const properDay = ref<ProperDay>()
const properForms = ref(new Map<string, ProperForm>())
const properError = ref('')
const properKey = ref('')
const properChoices = computed<ProperChoice[]>(() => properDay.value && current.value ? choicesFor(properDay.value, current.value.title_la) : [])
const properChoice = computed(() => properChoices.value.find(c => c.key === properKey.value) ?? properChoices.value[0])
const COMMUNE_ZH: Record<string, string> = { 'MARTYRUM': '殉道者', 'PASTORUM': '牧者', 'DOCTORUM ECCLESIÆ': '教会圣师', 'VIRGINUM': '贞女', 'SANCTORUM ET SANCTARUM': '圣人圣女', 'BEATÆ MARIÆ VIRGINIS': '圣母', 'DEDICATIONIS ECCLESIÆ': '教堂奉献' }
function choiceText(c: ProperChoice) {
  const form = properForms.value.get(c.id)
  if (c.id.startsWith('commune:')) {
    const name = form?.name?.name ?? ''
    const fam = COMMUNE_ZH[name.split(' | ')[0]] ?? ''
    return `${fam}共同篇 · ${c.common ?? name}${form?.name && form.name.n > 1 ? ` · 第 ${form.name.n} 式` : ''}`
  }
  if (holyThursday.value && c.id.startsWith('tempore:'))
    return c.id === CHRISM_FORM ? '圣油弥撒（上午，主教座堂）' : '主的晚餐弥撒（晚间）'
  if (c.id.startsWith('tempore:'))
    return c.label === 'alt' ? '当日另一台弥撒' : '当日（时期）弥撒'
  if (c.id.startsWith('post2002:'))
    return '圣人专有集祷经（官方）'
  return c.label === 'main' ? '仅圣人专有部分（其余各节不列）' : `仅圣人专有部分 · ${c.label}`
}
const properSections = computed(() => {
  const choice = properChoice.value
  if (!choice)
    return {}
  return Object.fromEntries(Object.entries(SLOT_SECTION).map(([slot, section]) => [slot, resolveSection(choice, properForms.value, section)]))
})
const pendingTitle = computed(() => properDay.value?.c.find(c => c.t === current.value?.title_la)?.pending)
let properSeq = 0
watch([date, celebration, day], async () => {
  const mine = ++properSeq
  properError.value = ''
  if (!date.value || !current.value)
    return
  try {
    const result = await properLoader.day(date.value)
    if (!result)
      throw new Error('无此日数据')
    const choices = choicesFor(result, current.value.title_la)
    const ids = [...new Set(choices.flatMap(c => [c.id, c.base].filter(Boolean) as string[]))]
    const forms = await properLoader.forms(ids)
    if (mine !== properSeq)
      return
    properDay.value = result
    properForms.value = forms
    // 默认选能凑齐最多节的选项（圣人纪念日多数只有集祷经，需配共同篇）；并列时取排在前面的
    const coverage = (c: ProperChoice) => Object.values(SLOT_SECTION).filter(s => resolveSection(c, forms, s)).length
    // 圣周四默认晚间的主的晚餐弥撒（圣油弥撒由下拉选择）
    const candidates = holyThursday.value ? choices.filter(c => c.id !== CHRISM_FORM) : choices
    properKey.value = candidates.reduce<ProperChoice | undefined>((best, c) => !best || coverage(c) > coverage(best) ? c : best, undefined)?.key ?? ''
  }
  catch (error) {
    if (mine === properSeq) {
      properDay.value = undefined
      properError.value = `当日专有经文加载失败：${(error as Error).message}`
    }
  }
})
watch(zhVersion, value => remember('zhv', value))
onMounted(() => {
  try {
    // 新键 missale.zhv：旧的 missale.zhVersion 默认存的是“两家并列”（已取消），不沿用
    const v = localStorage.getItem('missale.zhv')
    if (v === 'taiwan' || v === 'wanyou')
      zhVersion.value = v
  }
  catch {}
})

// ---- 当日读经（拉丁 1977 年读经集 + 两家中文；出处取自中文各自当日的读经表）----
const readingLoader = new ReadingLoader()
const readingDay = ref<DayReadings>()
const readingEntries = ref(new Map<string, ReadingEntry>())
const readingMass = ref(0)
const readingSeq = ref(0)
const readingLoaded = ref(false)
watch([date, zhVersion], async () => {
  const mine = ++readingSeq.value
  readingLoaded.value = false
  readingMass.value = 0
  if (!date.value)
    return
  const result = await readingLoader.day(date.value)
  const keys = (['taiwan', 'wanyou'] as ZhVersion[]).flatMap(v => keysOf(result?.[v] ?? []))
  const entries = result && keys.length ? await readingLoader.entries(keys).catch(() => new Map<string, ReadingEntry>()) : new Map<string, ReadingEntry>()
  if (mine !== readingSeq.value)
    return
  readingDay.value = result
  readingEntries.value = entries
  readingLoaded.value = true
})
/** 主列表：所选中文版本；该版本当日没有时用另一家 */
const readingPrimary = computed(() => massesFor(readingDay.value, zhVersion.value))
const readingMassOptions = computed(() => (readingPrimary.value?.masses ?? []).map((m, i) => m.n || `第 ${i + 1} 台`))
const readingSlots = computed(() => {
  const out: Partial<Record<ReadingSlot, Array<{ version: ZhVersion, key: string, entry: ReadingEntry, note?: string }>[]>> = {}
  const day = readingDay.value
  if (!day)
    return out
  // 只用所选一家的读经表（一段拉丁配一段中文）；那一家当日没有这一台时改用另一家（组件里注明）
  const massOf = (v: ZhVersion) => {
    const masses = day[v] ?? []
    return holyThursday.value ? pickThursdayMass(masses, chrismMass.value) : masses[Math.min(readingMass.value, masses.length - 1)]
  }
  const other: ZhVersion = zhVersion.value === 'taiwan' ? 'wanyou' : 'taiwan'
  const versions: ZhVersion[] = [[zhVersion.value, other].find(v => { const m = massOf(v); return m && Object.keys(resolveReadings(m, readingEntries.value)).length }) ?? zhVersion.value]
  for (const v of versions) {
    const mass = massOf(v)
    if (!mass)
      continue
    const got = resolveReadings(mass, readingEntries.value)
    for (const slot of READING_SLOTS) {
      const list = (got[slot] ?? []) as ResolvedReading[]
      list.forEach((r, k) => {
        const row = ((out[slot] ||= [])[k] ||= [])
        row.push({ version: v, key: r.key, entry: r.entry, note: r.note })
      })
    }
  }
  return out
})
/** 当日福音的福音书 → 福音前祝福/宣读词里的书名自动选定 */
const autoEvangelista = computed(() => evangelistaOf(readingSlots.value.evangelium?.[0]?.[0]?.key))
const effectiveChosen = computed(() => autoEvangelista.value ? { ...chosen.value, evangelista: autoEvangelista.value } : chosen.value)
const READING_SLOT_IDS: Record<string, ReadingSlot> = { 'lectio-1': 'lectio-1', 'psalmus': 'psalmus', 'lectio-2': 'lectio-2', 'alleluia': 'alleluia', 'evangelium': 'evangelium', ...Object.fromEntries(VIGIL_SLOTS.map(id => [id, id])) as Record<string, ReadingSlot> }

// 继抒咏：复活节本日（必须）与八日庆期、五旬节本日（必须）、圣体圣血节、圣母忧苦（随意）；在“阿肋路亚”之前给它留位置
// 礼成前的 Oratio super populum（四旬期平日可用）：只有拉丁，两家中文都没有
const superPopulum = computed(() => properChoice.value ? resolveSection(properChoice.value, properForms.value, 'over-people') : undefined)
const sequenceLoader = new SequenceLoader()
const sequenceData = ref<Record<string, SequenceData>>()
onMounted(() => { sequenceLoader.all().then((v) => { sequenceData.value = v }).catch(() => {}) })
const daySequence = computed(() => season.value && current.value && !triduum.value ? sequenceFor(season.value, current.value) : undefined)
const preface = computed(() => season.value && current.value ? prefacesFor(season.value, current.value, chrismMass.value) : undefined)
const blessing = computed(() => season.value && current.value ? blessingsFor(season.value, current.value) : undefined)

// 当日决定的条件（节日插句、追思弥撒段落）、圣人名字（挖空处补全）、感恩经提醒与默认式
const missaleCtx = computed<MissaleCtx>(() => ({
  flags: season.value && current.value
    ? dayFlags(season.value, current.value, {
        deacon: deacon.value,
        paenitentia: chosen.value.paenitentia,
        // 当日没有的模块不显示：第二篇读经（读经数据未加载时先显示）、继抒咏、礼成前的祝福祷词
        lectio2: !readingLoaded.value || Boolean(readingSlots.value['lectio-2']?.length),
        sequentia: Boolean(daySequence.value && sequenceData.value?.[daySequence.value.id]),
        superpop: Boolean(superPopulum.value),
      })
    : { deacon: deacon.value, paenitentia3: chosen.value.paenitentia === 'paenitentia-3' },
  showAll: showAll.value,
  vars: saintVars(current.value),
  warnings: season.value && current.value ? eucharisticWarnings(season.value, current.value, preface.value) : {},
  defaults: { prex: 'prex-2' },
  // 福音的书名由当日福音定，不再让人点选
  auto: autoEvangelista.value ? { evangelista: true } : {},
}))
provide(MISSALE_CTX, missaleCtx)

// ---- 与时辰礼仪合并：把晨祷（及诵读日课）嵌进弥撒（总论 93–99；规则见 features/coniunctio）----
const hoursLocal = ref<'' | 'laudes' | 'ol+laudes'>('')
const hoursSel = computed(() => props.hours
  ? { ol: Boolean(props.hours.ol), laudes: Boolean(props.hours.laudes) }
  : { ol: hoursLocal.value === 'ol+laudes', laudes: hoursLocal.value !== '' })
const hoursBlocked = computed(() => unavailableReason(season.value))
const hoursOn = computed(() => hoursSel.value.laudes && !hoursBlocked.value)
const openingChoice = ref<OpeningMode | ''>('')
const dayOpening = computed<OpeningMode>(() => season.value && current.value ? defaultOpening(season.value, current.value.rank) : 'hymn')
const openingMode = computed<OpeningMode>(() => openingChoice.value || dayOpening.value)
/** 祷词代替信友祷词：只在平日（纪念日、平日）可用 */
const precesAllowed = computed(() => dayOpening.value === 'hymn')
const hoursPreces = ref(false)
const invLocal = ref(false)
/** 序经：有诵读日课，或晨祷用引言与赞美诗开头时才放得下（开头是进堂咏与问候时没有位置） */
const invAvailable = computed(() => hoursOn.value && (hoursSel.value.ol || openingMode.value === 'hymn'))
const invOn = computed(() => (props.inv ?? invLocal.value) && invAvailable.value)
const hoursNotes = computed(() => hoursOn.value ? combinationNotes({ ...hoursSel.value, missa: true }, invOn.value) : [])
/** 只剩条件块、而条件都不成立的小节（如本日不念信经）整节隐藏 */
function partEmpty(part: OrdoPart) {
  return Boolean(part.la) && !missaleCtx.value.showAll && part.items.length > 0
    && part.items.every(i => i.type === 'cond' && !evalWhen(i.when, missaleCtx.value.flags) && !i.else?.length)
}
const sections = computed(() => (hoursOn.value
  ? massWithHours(massSections.value, { ol: hoursSel.value.ol, opening: openingMode.value, preces: hoursPreces.value && precesAllowed.value, inv: invOn.value })
  : massSections.value
).map(s => ({ ...s, parts: s.parts.filter(p => !partEmpty(p)) })))
const hoursDay = ref<LhDay>()
const hoursZh = ref<LhZhBlocks>({})
const hoursZhVersion = ref<LhZhVersion>('wanyou')
const hoursError = ref('')
const hourState = reactive<Record<string, { version: number, picked: Record<string, number> }>>({ mi: { version: 0, picked: {} }, mpc: { version: 0, picked: {} }, mrch: { version: 0, picked: {} } })
let lhLoader: LiturgiaHorarumLoader | undefined
let hoursSeq = 0
const hoursCel = computed<LhCelebration | undefined>(() => hoursDay.value?.celebrations[celebration.value] ?? hoursDay.value?.celebrations[hoursDay.value.defaultCelebration])
const lhSaintName = computed(() => saintNameZh(RANK_WORD.exec(current.value?.title_la ?? '')?.[1] ?? current.value?.title_la ?? '', hoursZhVersion.value === 'hkdlc', true))
const HOURS_SLOTS = ['hours-inv', 'hours-ol', 'hours-opening', 'hours-psalmodia', 'hours-preces', 'hours-benedictus']
const HOURS_SLOT_HOUR: Record<string, 'mi' | 'mpc' | 'mrch'> = { 'hours-inv': 'mi', 'hours-ol': 'mpc', 'hours-opening': 'mrch', 'hours-psalmodia': 'mrch', 'hours-preces': 'mrch', 'hours-benedictus': 'mrch' }
function hoursFilter(slotId: string): HourFilter {
  switch (slotId) {
    case 'hours-inv': return {}
    case 'hours-ol': return olFilter({ inv: invOn.value, followed: true })
    // 前面有诵读日课或序经时，晨祷的引言已经念过，不重念
    case 'hours-opening': return LAUDES_IN_MASS.hymn(hoursSel.value.ol || invOn.value)
    case 'hours-psalmodia': return LAUDES_IN_MASS.psalmodia
    case 'hours-preces': return LAUDES_IN_MASS.preces
    default: return LAUDES_IN_MASS.benedictus
  }
}
/** 同一时辰分几段时，版本选择只放在第一段 */
function firstSlot(code: 'mi' | 'mpc' | 'mrch') {
  return code === 'mi' ? 'hours-inv' : code === 'mpc' ? 'hours-ol' : openingMode.value === 'hymn' ? 'hours-opening' : 'hours-psalmodia'
}
function hoursOf(slotId: string) {
  return hoursCel.value?.hours.find(h => h.code === HOURS_SLOT_HOUR[slotId])
}
watch([date, hoursOn, display, hoursZhVersion], async () => {
  if (!hoursOn.value || !date.value)
    return
  const mine = ++hoursSeq
  hoursError.value = ''
  try {
    lhLoader ||= new LiturgiaHorarumLoader()
    const [d, zh] = await Promise.all([
      lhLoader.day(date.value),
      display.value === 'latin' ? Promise.resolve({} as LhZhBlocks) : lhLoader.chinese(date.value, hoursZhVersion.value),
    ])
    if (mine !== hoursSeq)
      return
    hoursDay.value = d
    hoursZh.value = zh
  }
  catch (error) {
    if (mine === hoursSeq) {
      hoursDay.value = undefined
      hoursError.value = `时辰礼文加载失败：${(error as Error).message}`
    }
  }
})
watch([date, celebration], () => {
  for (const state of Object.values(hourState)) { state.version = 0; state.picked = {} }
})
watch(hoursZhVersion, value => { try { localStorage.setItem('liturgiaHorarum.chinese', value) } catch {} })
onMounted(() => { try { if (localStorage.getItem('liturgiaHorarum.chinese') === 'hkdlc') hoursZhVersion.value = 'hkdlc' } catch {} })
function syncUrl() {
  if (props.embedded)
    return
  const params = new URLSearchParams({ date: date.value })
  if (hoursLocal.value)
    params.set('hours', hoursLocal.value)
  if (hoursLocal.value && hoursPreces.value)
    params.set('preces', '1')
  if (hoursLocal.value && invLocal.value)
    params.set('inv', '1')
  window.history.replaceState({}, '', `${window.location.pathname}?${params}`)
}
function setHours(value: '' | 'laudes' | 'ol+laudes', on: boolean) {
  hoursLocal.value = on ? value : ''
  syncUrl()
}
async function load(next: string, push = true) {
  if (!calendar || !range.value)
    return
  date.value = next
  const mine = ++sequence
  dayError.value = ''
  if (next < range.value.from || next > range.value.to) {
    day.value = undefined
    dayError.value = `${next} 不在礼历数据范围内（${range.value.from} 至 ${range.value.to}）。`
    return
  }
  try {
    const result = await calendar.day(next)
    if (mine !== sequence)
      return
    day.value = result
    celebration.value = props.cel !== undefined && result.celebrations[props.cel] ? props.cel : result.defaultCelebration
  }
  catch (error) {
    if (mine === sequence) {
      day.value = undefined
      dayError.value = `礼历加载失败：${(error as Error).message}`
    }
  }
  if (push && !props.embedded)
    syncUrl()
}

function fromUrl() {
  if (props.embedded) {
    load(props.date || localDate(), false)
    return
  }
  const search = new URLSearchParams(window.location.search)
  const h = search.get('hours')
  hoursLocal.value = h === 'laudes' || h === 'ol+laudes' ? h : ''
  hoursPreces.value = search.get('preces') === '1'
  invLocal.value = search.get('inv') === '1'
  const wanted = search.get('date')
  load(wanted && /^\d{4}-\d{2}-\d{2}$/.test(wanted) ? wanted : localDate(), false)
}

onMounted(async () => {
  calendar = new MissaleCalendar()
  window.addEventListener('popstate', fromUrl)
  try {
    const manifest = await calendar.manifest()
    range.value = { from: manifest.from, to: manifest.to }
    fromUrl()
  }
  catch (error) {
    dayError.value = `礼历清单加载失败：${(error as Error).message}`
  }
})
onBeforeUnmount(() => window.removeEventListener('popstate', fromUrl))
watch(() => props.date, (v) => { if (props.embedded && v && v !== date.value) load(v, false) })
watch(() => props.cel, (v) => { if (props.embedded && v !== undefined && day.value?.celebrations[v]) celebration.value = v })
</script>

<template>
  <component :is="embedded ? 'section' : 'main'" class="mr-page" :class="{ 'is-embedded': embedded }">
    <header v-if="!embedded" class="mr-page-header">
      <p class="mr-eyebrow">Missale Romanum · Editio typica tertia · Ordo Missae</p>
      <h1>弥撒礼仪</h1>
      <p class="mr-subtitle">弥撒常规（有信友参与），拉丁文与中文对照</p>
    </header>

    <section class="mr-tools no-print" aria-label="显示设置">
      <label v-if="!embedded" class="mr-control">
        <span>显示</span>
        <select v-model="display">
          <option value="parallel">对照</option>
          <option value="latin">拉丁</option>
          <option value="chinese">中文</option>
        </select>
      </label>
      <label class="mr-control"><input v-model="showRubrics" type="checkbox"> 显示礼规</label>
      <label v-if="display !== 'latin'" class="mr-control" title="当日专有经文、读经与继抒咏的中文译本；每段拉丁只配一段中文，所选译本没有的篇目改用另一家并注明">
        <span>中文版本</span>
        <select v-model="zhVersion">
          <option value="taiwan">台湾主教团</option>
          <option value="wanyou">万有真原</option>
        </select>
      </label>
      <label class="mr-control" title="福音前的祝福、福音宣读、平安礼、遣散词：有执事时由执事，否则由主祭"><input v-model="deacon" type="checkbox"> 有执事</label>
      <label class="mr-control" title="不按当日取舍，列出所有按礼仪日而异的经文"><input v-model="showAll" type="checkbox"> 列出全部可变经文</label>
      <label class="mr-control">
        <span>字号</span>
        <input v-model.number="fontScale" type="range" min="0.9" max="1.35" step="0.05">
      </label>
      <template v-if="!hours">
        <label class="mr-control" title="晨祷接弥撒（总论 94 号）：晨祷的咏经放在弥撒开头，撒加利亚赞歌放在领圣体后"><input type="checkbox" :checked="hoursLocal === 'laudes'" @change="setHours('laudes', ($event.target as HTMLInputElement).checked)"> 加晨祷</label>
        <label class="mr-control" title="诵读日课、晨祷、弥撒连续（总论 99 与 94 号串接）"><input type="checkbox" :checked="hoursLocal === 'ol+laudes'" @change="setHours('ol+laudes', ($event.target as HTMLInputElement).checked)"> 加诵读和晨祷</label>
      </template>
      <template v-if="hoursOn">
        <label class="mr-control" title="晨祷接弥撒的两种开始方式（总论 94 号）">
          <span>开始方式</span>
          <select :value="openingMode" @change="openingChoice = ($event.target as HTMLSelectElement).value as OpeningMode">
            <option value="hymn">晨祷开端词与赞美诗（平日）</option>
            <option value="introitus">进堂咏与问候（主日、节日）</option>
          </select>
        </label>
        <label v-if="!hours && invAvailable" class="mr-control" title="序经放在当天第一个祈祷之前（总论 35 号）"><input v-model="invLocal" type="checkbox" @change="syncUrl()"> 含序经</label>
        <label v-if="precesAllowed" class="mr-control" title="平日可用晨祷的祷词代替信友祷词（总论 94 号）"><input v-model="hoursPreces" type="checkbox" @change="syncUrl()"> 祷词代替信友祷词</label>
        <label v-if="display !== 'latin'" class="mr-control">
          <span>时辰中文</span>
          <select v-model="hoursZhVersion">
            <option value="hkdlc">香港教区礼仪委员会</option>
            <option value="wanyou">万有真原</option>
          </select>
        </label>
      </template>
    </section>

    <section v-if="hoursBlocked && (hoursSel.laudes || hoursSel.ol)" class="mr-status" role="note" lang="zh-CN">{{ hoursBlocked }}</section>
    <section v-else-if="hoursNotes.length" class="mr-status" role="note" lang="zh-CN">
      <p v-for="(line, k) in hoursNotes" :key="k">{{ line }}</p>
      <p v-if="hoursError" role="alert">{{ hoursError }}</p>
    </section>

    <section v-if="pendingTitle" class="mr-status" role="note" lang="zh-CN">
      <p>本日“{{ pendingTitle }}”的专有拉丁经文（集祷经等）尚未取得官方文本，本站不用二手转录；下面各节整台回退为所列的共同篇经文，并非本纪念日的专有祷词。</p>
    </section>

    <section class="mr-day" aria-label="日期与礼仪日">
      <div v-if="!embedded" class="mr-day-tools no-print">
        <button class="mr-icon-button" type="button" :disabled="!date || !range || date <= range.from" aria-label="前一天" title="前一天" @click="load(addDays(date, -1))">
          <span class="i-ri-arrow-left-s-line" aria-hidden="true" />
        </button>
        <label class="mr-control">
          <span>日期</span>
          <input :value="date" type="date" :min="range?.from" :max="range?.to" @change="($event.target as HTMLInputElement).value && load(($event.target as HTMLInputElement).value)">
        </label>
        <button class="mr-icon-button" type="button" :disabled="!date || !range || date >= range.to" aria-label="后一天" title="后一天" @click="load(addDays(date, 1))">
          <span class="i-ri-arrow-right-s-line" aria-hidden="true" />
        </button>
        <button class="mr-command" type="button" @click="load(localDate())">今天</button>
      </div>
      <p v-if="dayError" class="mr-day-error" role="alert">{{ dayError }}</p>
      <template v-else-if="day && current && season">
        <label v-if="day.celebrations.length > 1 && !embedded" class="mr-control mr-celebration no-print">
          <span>当日可选庆典</span>
          <select :value="celebration" @change="celebration = ($event.target as HTMLSelectElement).selectedIndex">
            <option v-for="(item, index) in day.celebrations" :key="index" :value="index">{{ item.title_la }}{{ nameZh(item.title_la) ? ` · ${nameZh(item.title_la)}` : '' }}</option>
          </select>
        </label>
        <h2 v-if="!embedded" class="mr-day-title" lang="la">
          {{ triduumHead?.la ?? titleParts[0] }}<small v-if="!triduumHead && titleParts[1]">{{ titleParts[1] }}</small>
        </h2>
        <p v-if="!embedded" class="mr-day-title-zh" lang="zh-CN">
          {{ triduumHead?.zh ?? nameZh(current.title_la) }}<small v-if="!triduumHead && RANK_ZH[titleParts[1]]">{{ RANK_ZH[titleParts[1]] }}</small>
        </p>
        <p v-if="!embedded" class="mr-day-season" lang="zh-CN">{{ date }} · {{ seasonLabelZh(season) }}</p>
        <div v-if="triduum === 'sabbato'" class="mr-triduum-tabs no-print" role="tablist" aria-label="圣周六">
          <button type="button" role="tab" :aria-selected="sabbatoTab === 'vigilia'" :class="{ 'is-on': sabbatoTab === 'vigilia' }" @click="sabbatoTab = 'vigilia'">复活前夕守夜礼</button>
          <button type="button" role="tab" :aria-selected="sabbatoTab === 'dies'" :class="{ 'is-on': sabbatoTab === 'dies' }" @click="sabbatoTab = 'dies'">圣周六日间（无弥撒）</button>
        </div>
        <div v-if="holyThursday && properChoices.length > 1" class="mr-triduum-tabs no-print" role="tablist" aria-label="圣周四的两台弥撒">
          <button type="button" role="tab" :aria-selected="cena" :class="{ 'is-on': cena }" @click="pickThursday(false)">主的晚餐弥撒（晚间）</button>
          <button type="button" role="tab" :aria-selected="chrismMass" :class="{ 'is-on': chrismMass }" @click="pickThursday(true)">圣油弥撒（上午，主教座堂）</button>
        </div>
        <label v-else-if="properChoices.length > 1" class="mr-control mr-celebration no-print">
          <span>当日经文取自</span>
          <select v-model="properKey">
            <option v-for="c in properChoices" :key="c.key" :value="c.key">{{ choiceText(c) }}</option>
          </select>
        </label>
        <label v-if="readingMassOptions.length > 1 && !holyThursday" class="mr-control mr-celebration no-print">
          <span>当日读经取自</span>
          <select v-model.number="readingMass">
            <option v-for="(name, i) in readingMassOptions" :key="i" :value="i">{{ name }}</option>
          </select>
        </label>
      </template>
      <p v-else class="mr-day-season">正在加载礼历……</p>
    </section>

    <nav class="mr-toc no-print" aria-label="弥撒的各部分">
      <a v-for="section in sections" :key="section.id" :href="`#${section.id}`">{{ section.zh }}</a>
    </nav>

    <p v-if="triduum" class="mr-status" role="note" lang="zh-CN">
      {{ triduum === 'feria-vi' ? '圣周五没有弥撒，本页是“纪念救主受难”的礼仪：圣道礼仪（读经、受难史、隆重祈祷文）→ 朝拜十字圣架 → 领圣体礼。' : sabbatoTab === 'vigilia' ? '复活前夕守夜礼分四部分：烛光礼（含复活宣报）→ 圣道礼仪（七篇旧约读经、书信、福音）→ 圣洗礼仪 → 圣祭礼仪（用弥撒常规，专有经文取当日）。' : '圣周六日间没有弥撒；夜间的复活前夕守夜礼见另一标签。' }}
      拉丁文：2002 年《Missale Romanum》（第三版）；中文：《感恩祭典》（台湾地区主教团 1982 年译本，据 1975 年第二版）。读经取自两家当日读经表；没有官方中文的段落如实标明，不自译。
    </p>
    <p v-else-if="chrismMass" class="mr-status" role="note" lang="zh-CN">
      圣周四上午（或圣周内另一日）在主教座堂举行的“圣油弥撒”：专有经文（进堂咏、集祷经、献礼经、领主咏、领圣体后经）取自弥撒经书的 Ad Missam chrismatis，读经取自台湾主教团当日读经表（万有真原未列此台）。本页用普通弥撒的结构，嵌入圣油弥撒特有的部分：重发司铎誓愿、圣油的呈献、降福病人油、祝福圣洗油与祝圣坚振油，以及专用颂谢词。拉丁文：2002 年《Missale Romanum》；中文：《感恩祭典》（台湾地区主教团 1982 年译本）。圣油的呈献与三篇祝福、祝圣经文的拉丁不在弥撒经书里，取自《罗马礼书》“祝福圣油礼”1971 年标准版（Vatican 出版的扫描本，archive.org/details/OrdoBenOleum1971，OCR 错字已改，拼写保持原书的无重音写法）。晚间的“主的晚餐弥撒”请点上方“主的晚餐弥撒（晚间）”按钮。
    </p>
    <p v-else-if="cena" class="mr-status" role="note" lang="zh-CN">
      圣周四“主的晚餐弥撒”用普通弥撒的结构，并嵌入本日特有的部分：开头礼规、灌足礼（含信友祷词）、献礼时的仁爱之歌、罗马法典的专用语、迁供圣体（本日弥撒没有礼成式）。拉丁文：2002 年《Missale Romanum》（第三版）；中文：《感恩祭典》（台湾地区主教团 1982 年译本）；进堂咏、集祷经、读经等当日经文照常按所选日期给出；没有官方中文的段落如实标明，不自译。
    </p>

    <article
      class="mr-ordo"
      :class="`is-${display}`"
      :style="{ '--mr-font-scale': fontScale, '--mr-columns': display === 'parallel' ? '1fr 1fr' : '1fr' }"
    >
      <section v-for="section in sections" :id="section.id" :key="section.id" class="mr-section">
        <h2>
          <span lang="zh-CN">{{ section.zh }}</span>
          <small lang="la">{{ section.la }}</small>
        </h2>
        <div v-for="part in section.parts" :id="part.la ? part.id : undefined" :key="part.id" class="mr-part">
          <h3 v-if="part.la">
            <span lang="zh-CN">{{ part.zh }}</span>
            <small lang="la">{{ part.la }}</small>
          </h3>
          <OrdoItems :items="part.items" :display="display" :show-rubrics="showRubrics" :chosen="effectiveChosen" @choose="choose">
            <template v-for="(_, slotId) in SLOT_SECTION" :key="slotId" #[`slot-${slotId}`]="{ item }">
              <ProperText
                v-if="properSections[slotId]"
                :la="item.la" :zh="item.zh" :latin="properSections[slotId]!.la" :taiwan="properSections[slotId]!.taiwan"
                :wanyou="properSections[slotId]!.wanyou" :display="display" :version="zhVersion"
                :note="post2002Note(properSections[slotId]!.note)"
              />
              <div v-else class="mr-slot-fallback" lang="zh-CN">
                <strong>{{ item.zh }} · <span lang="la">{{ item.la }}</span></strong>
                <span v-if="properError">　{{ properError }}</span>
                <span v-else-if="pendingTitle">　本日（{{ pendingTitle }}）的拉丁文待补：官方文本尚未取得，本站不用二手转录。</span>
                <span v-else-if="properDay && !properChoices.length">　本日暂无对应格式。</span>
                <span v-else-if="!properDay">　加载中……</span>
                <span v-else>　本日此节取自共同篇/平日，未单列。</span>
              </div>
            </template>
            <template v-for="(_, slotId) in READING_SLOT_IDS" :key="slotId" #[`slot-${slotId}`]="{ item }">
              <template v-if="readingSlots[READING_SLOT_IDS[slotId]]?.length">
                <component
                  :is="row.some(r => r.entry.passion) ? PassionText : ReadingText"
                  v-for="(row, k) in readingSlots[READING_SLOT_IDS[slotId]]" :key="`${slotId}-${k}-${row[0]?.key}`"
                  :la="slotLa(slotId, item.la)" :zh="slotZh(slotId, item.zh)" :items="row" :display="display" :version="zhVersion"
                />
              </template>
              <div v-else class="mr-slot-fallback" lang="zh-CN">
                <strong>{{ item.zh }} · <span lang="la">{{ item.la }}</span></strong>
                <span v-if="!readingLoaded">　加载中……</span>
                <span v-else-if="!readingDay">　本日暂无读经数据。</span>
                <span v-else>　本日此处无对应读经（或出处未能对上）。</span>
              </div>
            </template>
            <template #slot-super-populum="{ item }">
              <ProperText
                v-if="superPopulum"
                :la="item.la" :zh="item.zh" :latin="superPopulum.la as any" :display="display" :version="zhVersion"
                note="礼规（弥撒经书 n. 3）：四旬期平日可在礼成前、最后降福之前念；万有真原与台湾主教团都没有这一祷词的中文，如实留空。"
              />
            </template>
            <template v-for="slotId in HOURS_SLOTS" :key="slotId" #[`slot-${slotId}`]>
              <LhHour
                v-if="hoursDay && hoursOf(slotId)"
                :key="`${hoursDay.date}-${celebration}-${slotId}-${display}`"
                v-model:version="hourState[HOURS_SLOT_HOUR[slotId]].version" v-model:picked="hourState[HOURS_SLOT_HOUR[slotId]].picked"
                :hour="hoursOf(slotId)!" :blocks="hoursDay.blocks" :zh-blocks="hoursZh" :display="display" :show-posture="false" :show-bio="false"
                :saint-name="lhSaintName" :no-select="slotId !== firstSlot(HOURS_SLOT_HOUR[slotId])" :no-pater="slotId === 'hours-preces'" :only="hoursFilter(slotId).only" :omit="hoursFilter(slotId).omit" class="mr-hours"
              />
              <div v-else class="mr-slot-fallback" lang="zh-CN">{{ hoursError || '时辰礼文加载中……' }}</div>
            </template>
            <template #slot-sequentia="{ item }">
              <SequenceText
                v-if="daySequence && sequenceData?.[daySequence.id]"
                :la="item.la" :zh="item.zh" :data="sequenceData[daySequence.id]" :display="display" :version="zhVersion" :required="daySequence.required"
              />
            </template>
            <template #slot-ordo-gloria>
              <OrdoItems v-if="gloriaPart" :items="gloriaPart.items" :display="display" :show-rubrics="showRubrics" :chosen="effectiveChosen" @choose="choose" />
            </template>
            <template v-if="preface" #slot-praefatio="{ item }">
              <DayChoice
                :la="item.la" :zh="item.zh" :sections="praefationes.sections" :options="preface.options" :proper="preface.proper"
                :reason="preface.reason" :display="display" :show-rubrics="showRubrics"
              />
            </template>
            <template v-if="blessing" #slot-benedictio-sollemnis="{ item }">
              <DayChoice
                :la="item.la" :zh="item.zh" :sections="benedictiones.sections" :options="blessing.options"
                :reason="`可选。${blessing.reason ? `本日建议：${blessing.reason}。` : ''}`" :display="display" :show-rubrics="showRubrics" optional
              />
            </template>
          </OrdoItems>
        </div>
      </section>
    </article>

    <aside class="mr-notes no-print" aria-labelledby="mr-help-title">
      <details>
        <summary id="mr-help-title">来源与页面说明</summary>
        <div>
          <p>拉丁文：{{ ordo.source.la }}。© Libreria Editrice Vaticana。</p>
          <p>
            收录：弥撒常规、感恩经四式、颂谢词（弥撒常规所附 50 篇及天使、圣若瑟）与隆重降福；颂谢词与隆重降福按所选日期的礼仪日给出可用各式。
            进堂咏、集祷经、献礼经、领主咏、领圣体后经按所选日期（普世礼历，不含地方历法）给出拉丁文，配所选译本（台湾主教团或万有真原，见工具栏“中文版本”）的中文。
            读经、答唱咏、福音前欢呼、福音：出处取自两家中文各自的当日读经表，拉丁文取自 1977 年《Missale Romanum cum lectionibus》（扫描本文字识别，尚在逐步覆盖与复核，对不上处留空）。
            印在当日弥撒中的专用颂谢词暂留空位。
          </p>
          <p v-if="triduum">圣周五、圣周六、复活前夕：拉丁文：{{ triduumOrdo.source.la }}；中文：{{ triduumOrdo.source.zh }}。中文复活宣报只有短式；《忠贞的十字架》圣歌、长式复活宣报等没有官方中文的段落只列拉丁。</p>
          <p>中文：{{ ordo.source.zh }}。只更正了文字识别错误，不改译文；为与拉丁文逐行对齐，只按拉丁的分行把中文断开，不增删一字（中文语序与拉丁不同处，并成一格跨行显示）。中文据 1975 年拉丁第二版翻译，与 2002 年拉丁文不同之处在经文下以“注”说明。《感恩祭典》中拉丁标准版没有的段落（如感恩经第二式的节日插入经文）本页不收。</p>
          <p>礼仪日：庆典名称与等级取自本站时辰礼仪的礼历数据（普世礼历，Breviar 引擎排定）；礼仪季节、周次与读经年份按复活节推算。颂谢词按各篇颂谢词所附礼规选取；圣人庆日按庆日名称（殉道、主教、贞女等字样）推定所用的圣人颂谢词类别，仅供参考。隆重降福为可选，本页按季节与庆节给出建议。</p>
          <p>红字为礼规。只有拉丁原文的礼规，表示《感恩祭典》在该处没有对应说明；本站不自行翻译礼规。各处的可选形式（致候词、忏悔词、信经、感恩经）可在该处切换，或选“全部列出”。</p>
          <p>
            版式：主祭的词用暖棕色左线、标签和字色；信友、全体的词为正文；执事的词玫红双线、标“✥执事”；“执事或主祭”的段落（福音前后、平安礼、遣散词）按“有执事”选项显示为执事或主祭。
            标“默念”的是主祭低声念的经文；加［方括号］并标“可选”的可以省略。基督在祝圣时的话（“你们大家拿去吃……”“你们大家拿去喝……”）加框、特粗。
            颂谢词和感恩经中的“圣○○”“N.”按所选日的圣人自动补全，本日没有圣人时留作空白。
            感恩经默认显示第二式；第三、四式遇不宜使用的日子时，在该式开头有醒目提醒（依《罗马弥撒经书总论》第 365 号）。
            感恩经第一式的圣诞、主显、复活、升天、五旬节专用插句，及追思弥撒专用段，按所选日显示；选“列出全部可变经文”则全部列出。有当日读经数据时，福音书名随当日福音自动选定。
          </p>
          <p>
            读经：拉丁文取自 1977 年《Missale Romanum cum lectionibus》（editio iuxta typicam alteram）的扫描本，经 OCR 识别，未逐字复核，也可能与现行读经集有个别出入；本站不用 Nova Vulgata 作读经正文。每篇读经按“出处”对应：出处取自台湾主教团、万有真原各自的当日读经表，两家所列不同时分别标明；长式/短式、圣咏节号编排的差异在该篇处注明。中文只收官方译本，不自译。
          </p>
        </div>
      </details>
    </aside>
  </component>
</template>

<style scoped>
.mr-page {
  --mr-red: #b3261e;
  --mr-heading: #6d3530;
  --mr-priest: #7a4a12;
  --mr-priest-line: #b8741a;
  --mr-deacon: #9a3358;
  width: min(100%, 64rem);
  margin-inline: auto;
  padding: 1rem clamp(0.75rem, 3vw, 2rem) 3rem;
  background: var(--va-c-bg-opacity, var(--va-c-bg));
  color: var(--va-c-text);
}

.mr-page-header {
  margin-bottom: 1.25rem;
  text-align: center;
}

.mr-eyebrow,
.mr-subtitle {
  margin: 0.2rem 0;
  color: var(--va-c-text-light);
}

.mr-eyebrow {
  font-size: 0.78rem;
  font-weight: 700;
  text-transform: uppercase;
}

.mr-page-header h1 {
  margin: 0.25rem 0;
  font-size: clamp(1.7rem, 4vw, 2.35rem);
  line-height: 1.2;
  letter-spacing: 0;
}

.mr-tools {
  display: flex;
  flex-wrap: wrap;
  gap: 0.55rem 1rem;
  align-items: center;
  justify-content: center;
  padding-block: 0.8rem;
  border-block: 1px solid var(--va-c-divider);
  font-family: var(--va-font-sans, system-ui, sans-serif);
  font-size: 0.82rem;
}

.mr-control {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 0.4rem;
  align-items: center;
  max-width: 100%;
}

.mr-control select {
  min-height: 2.5rem;
  /* long celebration titles: let the select shrink on a phone */
  min-width: 0;
  max-width: 100%;
  padding-inline: 0.55rem;
  border: 1px solid var(--va-c-divider);
  border-radius: 4px;
  background: var(--va-c-bg);
  color: var(--va-c-text);
}

.mr-control input[type='range'] {
  width: 7.5rem;
}

.mr-day {
  margin: 1rem auto 0.5rem;
  text-align: center;
}

.mr-day-tools {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  align-items: center;
  justify-content: center;
  font-family: var(--va-font-sans, system-ui, sans-serif);
  font-size: 0.82rem;
}

.mr-icon-button,
.mr-command,
.mr-control input[type='date'] {
  min-height: 2.5rem;
  border: 1px solid var(--va-c-divider);
  border-radius: 4px;
  background: var(--va-c-bg);
  color: var(--va-c-text);
}

.mr-icon-button {
  display: inline-grid;
  width: 2.5rem;
  padding: 0;
  place-items: center;
  font-size: 1.1rem;
  cursor: pointer;
}

.mr-icon-button:disabled {
  cursor: not-allowed;
  opacity: 0.42;
}

.mr-command {
  padding-inline: 0.75rem;
  cursor: pointer;
}

.mr-control input[type='date'] {
  padding-inline: 0.55rem;
}

.mr-celebration {
  margin-top: 0.6rem;
  font-family: var(--va-font-sans, system-ui, sans-serif);
  font-size: 0.82rem;
}

.mr-celebration select {
  max-width: 100%;
}

.mr-slot-fallback {
  margin: 0.8rem 0;
  padding: 0.5rem 0.8rem;
  border: 1px dashed var(--va-c-divider);
  color: var(--va-c-text-light);
  font-family: var(--va-font-sans, system-ui, sans-serif);
  font-size: 0.82rem;
}

.mr-day-title {
  margin: 0.7rem 0 0.1rem;
  color: var(--va-c-text);
  font-family: Georgia, 'Times New Roman', serif;
  font-size: 1.3rem;
  letter-spacing: 0;
}

.mr-day-title small,
.mr-day-title-zh small {
  display: block;
  color: var(--va-c-text-light);
  font-size: 0.7em;
  font-weight: 400;
}

.mr-day-title-zh {
  margin: 0.1rem 0;
  font-size: 1.08rem;
  font-weight: 700;
}

.mr-day-season,
.mr-day-error {
  margin: 0.3rem 0;
  color: var(--va-c-text-light);
  font-family: var(--va-font-sans, system-ui, sans-serif);
  font-size: 0.82rem;
}

.mr-day-error {
  color: var(--mr-red);
}

.mr-toc {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem 1rem;
  justify-content: center;
  margin: 0.9rem 0;
  font-family: var(--va-font-sans, system-ui, sans-serif);
  font-size: 0.85rem;
}

.mr-toc a {
  color: var(--mr-red);
}

.mr-status {
  max-width: 46rem;
  margin: 0.75rem auto 1.5rem;
  padding: 0.6rem 0.9rem;
  border-left: 3px solid var(--va-c-primary);
  background: color-mix(in srgb, var(--va-c-primary) 8%, transparent);
  font-family: var(--va-font-sans, system-ui, sans-serif);
  font-size: 0.82rem;
}

.mr-ordo {
  --mr-font-scale: 1;
  max-width: 62rem;
  margin-inline: auto;
  font-size: calc(1.02rem * var(--mr-font-scale));
  line-height: 1.6;
}

.mr-ordo.is-latin,
.mr-ordo.is-chinese {
  max-width: 44rem;
}

.mr-section {
  margin-bottom: 2.25rem;
  scroll-margin-top: 4rem;
}

.mr-section h2 {
  margin: 0 0 0.9rem;
  padding-bottom: 0.35rem;
  border-bottom: 1px solid var(--va-c-divider);
  color: var(--mr-heading);
  font-size: 1.35rem;
  letter-spacing: 0;
}

.mr-part h3 {
  margin: 1.2rem 0 0.4rem;
  color: var(--mr-heading);
  font-size: 1.08rem;
  letter-spacing: 0;
}

.mr-section h2 small,
.mr-part h3 small {
  margin-left: 0.5rem;
  color: var(--va-c-text-light);
  font-family: Georgia, 'Times New Roman', serif;
  font-size: 0.72em;
  font-weight: 400;
}

.mr-part {
  scroll-margin-top: 4rem;
}

.mr-notes {
  max-width: 46rem;
  margin: 2rem auto 0;
  color: var(--va-c-text-light);
  font-family: var(--va-font-sans, system-ui, sans-serif);
  font-size: 0.8rem;
}

.mr-notes details {
  padding-block: 0.8rem;
  border-block: 1px solid var(--va-c-divider);
}

.mr-notes summary {
  cursor: pointer;
  font-weight: 700;
}

/* follow the site's own dark toggle (html.dark), not the OS setting */
html.dark .mr-page {
  --mr-red: #ee9d97;
  --mr-heading: #f0b3ad;
  --mr-priest: #f0cf9a;
  --mr-priest-line: #e0a24e;
  --mr-deacon: #f0a3bd;
}

:global(body:has(.mr-page) .yun-aside),
:global(body:has(.mr-page) .toc-btn) {
  display: none !important;
}

@media print {
  :global(.yun-nav),
  :global(.sidebar),
  :global(.footer),
  :global(.yun-page-header-gradient),
  :global(.yun-nav-menu),
  :global(.fireworks),
  :global(.yun-bg),
  :global(.back-to-top),
  .no-print {
    display: none !important;
  }

  .mr-page {
    /* 深色主题下直接打印会得到白纸上的浅色字：打印一律用深字白底 */
    --va-c-text: #111;
    --va-c-text-light: #444;
    --va-c-divider: #bbb;
    --va-c-primary: #7a3d00;
    --mr-heading: #7a3d00;
    --mr-red: #8b1a1a;

    width: auto;
    margin: 0;
    padding: 0;
    color: #111;
    background: none !important;
  }

  .mr-page :is(.mr-status, .mr-proper, .mr-text, .mr-ordo) {
    background: none !important;
  }
}
.mr-triduum-tabs {
  display: flex;
  gap: 0.5rem;
  justify-content: center;
  margin: 0.6rem 0;
}

.mr-triduum-tabs button {
  padding: 0.3rem 0.9rem;
  color: inherit;
  cursor: pointer;
  background: transparent;
  border: 1px solid var(--va-c-divider);
  border-radius: 4px;
}

.mr-triduum-tabs button.is-on {
  color: var(--mr-red);
  border-color: var(--mr-red);
  font-weight: 700;
}
</style>

<route lang="yaml">
meta:
  frontmatter:
    toc: false
    aside: false
</route>
