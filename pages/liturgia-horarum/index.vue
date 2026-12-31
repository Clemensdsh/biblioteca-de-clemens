<script setup lang="ts">
import { useHead } from '@unhead/vue'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import LhHour from '../../components/liturgiaHorarum/LhHour.vue'
import MissaleMass from '../../components/missale/MissaleMass.vue'
import MartyrologyRite from '../../components/martyrology/MartyrologyRite.vue'
import { seasonDay } from '../../features/missale/calendar'
import { riteForReadingDate } from '../../features/martyrology/rite'
import { combinationNotes, LAUDES_AFTER_OL, leadFilter, olFilter, unavailableReason } from '../../features/coniunctio/rules'
import { defaultHourSlug } from '../../features/liturgiaHorarum/defaultHour'
import { celebrationNameZh, psalterWeekZh, RANK_ZH, saintNameZh, titleZh } from '../../features/liturgiaHorarum/titleZh'
import { collectBlocks, type Eve, hasFirstVespersOfNextDay } from '../../features/liturgiaHorarum/eve'
import { addDays, bioHourCodes, type Day, HOURS, type HourSlug, isDate, LiturgiaHorarumLoader, localDate, type Manifest, type ZhBlocks, type ZhVersion } from '../../features/liturgiaHorarum/data'

const description = '新礼时辰礼仪（Liturgia Horarum）拉丁文在线版，每日八个时辰：序经、诵读日课、晨祷、日间祷、晚祷与夜祷。'
useHead({
  title: '时辰礼仪',
  htmlAttrs: { lang: 'zh-CN' },
  link: [{ rel: 'canonical', href: 'https://clemensdsh.xyz/liturgia-horarum/' }],
  meta: [
    { name: 'description', content: description },
    { name: 'robots', content: 'index,follow' },
    { property: 'og:title', content: '时辰礼仪' },
    { property: 'og:description', content: description },
    { property: 'og:type', content: 'website' },
    { property: 'og:url', content: 'https://clemensdsh.xyz/liturgia-horarum/' },
  ],
})

const manifest = ref<Manifest>()
const day = ref<Day>()
const eve = ref<Eve | null>(null)
const date = ref('')
/** 序经不单列时辰：并入后面的诵读日课或晨祷，由“含序经”勾选项控制（总论 35 号） */
const PAGE_HOURS = HOURS.filter(item => item.slug !== 'invitatorium')
/**
 * “圣人录”不是一个时辰，而是附在时辰结束祷词之后的礼仪（《殉道圣人录》程序第 1、5、6 条）；
 * 它原来的位置是已取消的第一时辰经（Prima），所以在导航里排在晨祷与午前祷之间，可以单独诵读。
 * code 为空：它没有时辰数据（currentHour 为空），页面按 isMartyrology 单独处理。
 */
const MARTYROLOGY = 'martyrologium' as const
type TabSlug = HourSlug | typeof MARTYROLOGY
type Tab = { slug: TabSlug, code: string, la: string, zh: string }
const TABS: Tab[] = PAGE_HOURS.flatMap<Tab>(item => item.slug === 'laudes'
  ? [item, { slug: MARTYROLOGY, code: '', la: 'Martyrologium', zh: '圣人录' }]
  : [item])
/** 圣人录可以接在这些时辰的结束祷词之后（程序第 1、5、6 条：晨祷，或任一小时辰） */
const MARTYROLOGY_AFTER: HourSlug[] = ['laudes', 'tertia', 'sexta', 'nona']
const hour = ref<TabSlug>('laudes')
/** 勾选“加圣人录”：接在当前时辰之后（只在 MARTYROLOGY_AFTER 的时辰、且没选“加弥撒”时有效） */
const ms = ref(false)
const inv = ref(false)
// a common (殉道者通用部分…) picked in one hour is carried on to the hours below it on the page (诵读日课 → 晨祷); see LhHour
const lastSource = ref<{ src: string, order: number, seq: number } | null>(null)
let sourceSeq = 0
function onSource(order: number, src: string) {
  lastSource.value = { src, order, seq: ++sourceSeq }
}
const celebration = ref(0)
const loading = ref(false)
const message = ref('')
const fontScale = ref(1)
const zhFontScale = ref(1)
const columnWidth = ref(50)
const showPosture = ref(false)
const display = ref<'latin' | 'chinese' | 'parallel'>('parallel')
const chineseVersion = ref<ZhVersion>('wanyou')
const zhBlocks = ref<ZhBlocks>({})
let loader: LiturgiaHorarumLoader | undefined
let sequence = 0
let chineseSequence = 0

const hourIndex = computed(() => TABS.findIndex(item => item.slug === hour.value))
const prevHour = computed(() => TABS[hourIndex.value - 1])
const nextHour = computed(() => TABS[hourIndex.value + 1])
const isMartyrology = computed(() => hour.value === MARTYROLOGY)
const atFirst = computed(() => !manifest.value || date.value <= manifest.value.from)
const atLast = computed(() => !manifest.value || date.value >= manifest.value.to)
// 晚祷、夜祷若属后一天的主日/节日（第一晚祷），不论用户在“当日可选庆典”里选了什么，一律取当日默认庆典的这两个时辰
// （数据里默认庆典的晚祷已是后一天的经文；周六的自由纪念日等不可能比主日大，见 eve.ts）
const defaultCelebration = computed(() => day.value?.celebrations[day.value.defaultCelebration])
const eveHour = computed(() => ['mv', 'mk'].includes(TABS[hourIndex.value]?.code ?? ''))
const firstVespers = computed(() => !!defaultCelebration.value && !!eve.value && eveHour.value
  && hasFirstVespersOfNextDay(defaultCelebration.value.rank, defaultCelebration.value.title_la, eve.value, collectBlocks(defaultCelebration.value, ['mv'])))
const current = computed(() => firstVespers.value ? defaultCelebration.value : day.value?.celebrations[celebration.value])
const currentHour = computed(() => current.value?.hours.find(item => item.code === TABS[hourIndex.value].code))
// a saint's biographical note is shown once, in the first hour of the celebration that has it
const bioHours = computed(() => current.value && day.value ? bioHourCodes(current.value, day.value.blocks) : new Set<string>())
// The rank (or, on a weekday, the psalter week) at the end of a title goes on its own line
const RANK = /^(.*?),?\s+(sollemnitas|festum|memoria(?: ad libitum)?|pro commemoratione|Hebdomada \d+ Psalterii)$/
// The Evening Prayer, and the Night Prayer after it, of a day before a Sunday or solemnity that has
// First Vespers are that next day's: the title over them is the next day's (see eve.ts)
const shownTitle = computed(() => (firstVespers.value ? eve.value?.title_la : current.value?.title_la) || '')
const shownDate = computed(() => (firstVespers.value ? eve.value?.date : day.value?.date))
const eveLabel = computed(() => currentHour.value?.code === 'mk'
  ? { la: 'post I Vesperas', zh: '第一晚祷之后' }
  : { la: 'I', zh: '第一晚祷' })
const titleParts = computed(() => {
  const title = shownTitle.value
  const match = RANK.exec(title)
  return match ? [match[1], match[2]] : [title, '']
})
// Chinese title line (Chinese and parallel views): saints and feasts by GCatholic's names,
// the season's days by rule (named as GCatholic names them)
function mainOf(title: string) {
  return RANK.exec(title)?.[1] ?? title
}
function chineseName(title: string, on = day.value?.date) {
  const main = mainOf(title)
  return celebrationNameZh(main) ?? titleZh(main, on) ?? ''
}
const titleZhParts = computed(() => {
  const [, rank] = titleParts.value
  return [chineseName(shownTitle.value, shownDate.value), RANK_ZH[rank] ?? psalterWeekZh(rank) ?? '']
})
const hourZh = computed(() => TABS[hourIndex.value].zh)
// the book's hymns "for a martyr" print 聖○○; the day's saint goes there (香港本 view: traditional forms)
const saintName = computed(() => saintNameZh(mainOf(shownTitle.value), chineseVersion.value === 'hkdlc', true))

onMounted(async () => {
  try {
    fontScale.value = Math.min(1.35, Math.max(0.9, Number(localStorage.getItem('liturgiaHorarum.font')) || 1))
    zhFontScale.value = Math.min(1.35, Math.max(0.9, Number(localStorage.getItem('liturgiaHorarum.zhFont')) || 1))
    columnWidth.value = Math.min(65, Math.max(35, Number(localStorage.getItem('liturgiaHorarum.columnWidth')) || 50))
    showPosture.value = localStorage.getItem('liturgiaHorarum.posture') === 'true' || new URLSearchParams(window.location.search).has('posture')
    const savedDisplay = localStorage.getItem('liturgiaHorarum.display')
    if (savedDisplay === 'latin' || savedDisplay === 'chinese' || savedDisplay === 'parallel')
      display.value = savedDisplay
    if (localStorage.getItem('liturgiaHorarum.chinese') === 'hkdlc')
      chineseVersion.value = 'hkdlc'
  }
  catch {}
  loader = new LiturgiaHorarumLoader()
  window.addEventListener('popstate', fromUrl)
  try {
    manifest.value = await loader.manifest()
  }
  catch (error) {
    message.value = `数据清单加载失败：${(error as Error).message}`
    return
  }
  fromUrl()
})

onBeforeUnmount(() => window.removeEventListener('popstate', fromUrl))

watch(fontScale, (value) => {
  try {
    localStorage.setItem('liturgiaHorarum.font', String(value))
  }
  catch {}
})

watch(zhFontScale, (value) => {
  try { localStorage.setItem('liturgiaHorarum.zhFont', String(value)) } catch {}
})
watch(columnWidth, (value) => {
  try { localStorage.setItem('liturgiaHorarum.columnWidth', String(value)) } catch {}
})

watch(showPosture, (value) => {
  try {
    localStorage.setItem('liturgiaHorarum.posture', String(value))
  }
  catch {}
})

watch(display, (value) => {
  try { localStorage.setItem('liturgiaHorarum.display', value) } catch {}
  if (value === 'latin') {
    zhBlocks.value = {}
    return
  }
  loadChinese()
})

watch(chineseVersion, (value) => {
  try { localStorage.setItem('liturgiaHorarum.chinese', value) } catch {}
  if (display.value !== 'latin')
    loadChinese()
})

// ---- 与别的时辰、弥撒连接（总论 93–99；规则在 features/coniunctio）：诵读日课页可加晨祷、加晨祷和弥撒；晨祷页可加诵读、加弥撒、加诵读和弥撒 ----
const plus = ref('')
// 诵读日课 → 晨祷 → 圣人录 可连成一串（99 号；圣人录接晨祷结束祷词之后）。值里含 'ol' 表示加诵读，'ms' 表示加圣人录，'missa' 表示加弥撒；
// 圣人录标签页上的“加晨祷”“加诵读和晨祷”则把圣人录放在晨祷之后（圣人录始终在最后）。
const comboOptions = computed(() => hour.value === 'officium-lectionis'
  ? [{ value: 'laudes', label: '加晨祷' }, { value: 'laudes+ms', label: '加晨祷和圣人录' }, { value: 'laudes+missa', label: '加晨祷和弥撒' }]
  : hour.value === 'laudes'
    ? [{ value: 'ol', label: '加诵读' }, { value: 'ol+ms', label: '加诵读和圣人录' }, { value: 'missa', label: '加弥撒' }, { value: 'ol+missa', label: '加诵读和弥撒' }]
    : hour.value === MARTYROLOGY
      ? [{ value: 'laudes', label: '加晨祷' }, { value: 'ol+laudes', label: '加诵读和晨祷' }]
      : [])
const comboBlocked = computed(() => unavailableReason(date.value ? seasonDay(date.value) : undefined))
const combo = computed(() => {
  const empty = { ol: false, laudes: false, missa: false, ms: false }
  if (!plus.value || comboBlocked.value || !comboOptions.value.some(o => o.value === plus.value))
    return empty
  return {
    ol: hour.value === 'officium-lectionis' || plus.value.includes('ol'),
    laudes: true,
    missa: plus.value.includes('missa'),
    ms: isMartyrology.value || plus.value.endsWith('+ms'),
  }
})
const comboNotes = computed(() => combinationNotes(combo.value, Boolean(invHour.value)))
/** 序经只在诵读日课页、晨祷页提供；它的数据是当天庆典的 mi 时辰 */
const invHour = computed(() => comboOptions.value.length && inv.value && (!isMartyrology.value || combo.value.laudes) ? current.value?.hours.find(item => item.code === 'mi') : undefined)
/** 用户手动勾选过，或网址明确写了 inv：之后切换时辰不再自动改它 */
let invTouched = false
function setInv(on: boolean) {
  invTouched = true
  inv.value = on
  pushUrl()
}
const olHour = computed(() => current.value?.hours.find(item => item.code === 'mpc'))
const laudesHour = computed(() => current.value?.hours.find(item => item.code === 'mrch'))
function setPlus(value: string, on: boolean) {
  plus.value = on ? value : ''
  pushUrl()
}

// ---- 圣人录接在时辰之后（《殉道圣人录》程序第 1、5、6 条）：只接晨祷或小时辰的结束祷词。
// 不做“圣人录与弥撒”的任何连接：书里对此没有规定（也没有圣人录嵌入弥撒的说法），所以选了“加弥撒”时一律不提供。
const msBlockedByMass = computed(() => combo.value.missa)
const msAllowed = computed(() => !isMartyrology.value && MARTYROLOGY_AFTER.includes(hour.value as HourSlug) && !msBlockedByMass.value && !combo.value.ms)
/** 单独的“加圣人录”勾选（不经连接选项） */
const msToggleOn = computed(() => ms.value && msAllowed.value)
/** 圣人录接在本页内容之后：连接选项里选了圣人录，或勾了“加圣人录” */
const msOn = computed(() => msToggleOn.value || (combo.value.ms && !isMartyrology.value) || (isMartyrology.value && combo.value.laudes))
/**
 * 时辰自己的结语（降福、“请赞美上主”）只有在圣人录真正诵读、并由圣人录的结尾承担时才省略（程序第 1、6 条）。
 * 圣周星期四、五、六不诵读（程序第 8 条），圣周星期三只宣报日期并说明从略：这些日子时辰照常以自己的结语结束，否则整个时辰没有结尾。
 */
const msTrimsHourEnd = computed(() => {
  if (!msOn.value || !isDate(date.value))
    return false
  const [y, m, d] = date.value.split('-').map(Number)
  return riteForReadingDate(new Date(y, m - 1, d)).mode === 'normal'
})
/** 圣人录标签页选了“加晨祷”时，主体是晨祷（含可能的诵读日课）；否则没有时辰主体 */
const mainHour = computed(() => isMartyrology.value ? (combo.value.laudes ? laudesHour.value : undefined) : currentHour.value)
function setMs(on: boolean) {
  ms.value = on
  pushUrl()
}
function fromUrl() {
  const params = new URLSearchParams(window.location.search)
  const requested = params.get('hour')
  // 旧网址 hour=invitatorium：改为晨祷并勾上“含序经”；没写 hour 时按用户本机时间选默认时辰
  if (requested === 'invitatorium') {
    hour.value = 'laudes'
    inv.value = true
    invTouched = true
  }
  else {
    hour.value = TABS.some(item => item.slug === requested) ? requested as TabSlug : defaultHourSlug()
    // 诵读日课页的“含序经”默认勾选（网址 inv=0 表示取消）；其他页默认不勾
    const invParam = params.get('inv')
    inv.value = invParam === null ? hour.value === 'officium-lectionis' : invParam === '1'
    invTouched = invParam !== null
  }
  plus.value = params.get('plus') ?? ''
  ms.value = params.get('ms') === '1'
  const wanted = params.get('date')
  const celebrationParam = params.get('c')
  load(wanted && isDate(wanted) ? wanted : localDate(), celebrationParam === null ? undefined : Number(celebrationParam))
}

async function load(next: string, wantedCelebration?: number) {
  if (!loader || !manifest.value)
    return
  date.value = next
  const mine = ++sequence
  message.value = ''
  if (next < manifest.value.from || next > manifest.value.to) {
    day.value = undefined
    message.value = `${next} 不在已发布的范围内。当前提供 ${manifest.value.from} 至 ${manifest.value.to}。`
    return
  }
  loading.value = true
  try {
    // the day, the next day's title (eve) and the Chinese need only the date: fetch them together
    const chinese = display.value === 'latin' ? Promise.resolve({} as ZhBlocks) : loader.chinese(next, chineseVersion.value)
    chinese.catch(() => {}) // awaited below; avoid an unhandled rejection if the day fails first
    const [result, nextEve] = await Promise.all([loader.day(next), loader.eve(next)])
    if (mine !== sequence)
      return
    const zh = await chinese
    if (mine !== sequence)
      return
    day.value = result
    eve.value = nextEve
    celebration.value = wantedCelebration !== undefined && result.celebrations[wantedCelebration] ? wantedCelebration : result.defaultCelebration
    zhBlocks.value = zh
  }
  catch (error) {
    if (mine === sequence) {
      day.value = undefined
      message.value = `礼文加载失败：${(error as Error).message}`
    }
  }
  finally {
    if (mine === sequence)
      loading.value = false
  }
}

async function loadChinese() {
  if (!loader || !day.value || display.value === 'latin')
    return
  const mine = ++chineseSequence
  try {
    const result = await loader.chinese(day.value.date, chineseVersion.value)
    if (mine === chineseSequence)
      zhBlocks.value = result
  }
  catch (error) {
    if (mine === chineseSequence)
      message.value = `中文加载失败：${(error as Error).message}`
  }
}

function pushUrl() {
  const params = new URLSearchParams({ date: date.value, hour: hour.value })
  if (day.value && celebration.value !== day.value.defaultCelebration)
    params.set('c', String(celebration.value))
  if (plus.value && comboOptions.value.some(o => o.value === plus.value))
    params.set('plus', plus.value)
  // 只在与该页默认值（诵读日课勾、其余不勾）不同时才写进网址，否则刷新后会被当成手动设置
  if (comboOptions.value.length && inv.value !== (hour.value === 'officium-lectionis'))
    params.set('inv', inv.value ? '1' : '0')
  if (msToggleOn.value)
    params.set('ms', '1')
  window.history.pushState({}, '', `${window.location.pathname}?${params}`)
}

async function goDate(next: string) {
  await load(next)
  pushUrl()
}

function selectHour(slug: TabSlug) {
  hour.value = slug
  // 没有手动改过“含序经”时，切到诵读日课默认勾上，切到别的时辰默认不勾
  if (!invTouched)
    inv.value = slug === 'officium-lectionis'
  if (!comboOptions.value.some(o => o.value === plus.value))
    plus.value = ''
  pushUrl()
  window.scrollTo({ top: 0 })
}

function moveHour(amount: number) {
  const next = TABS[hourIndex.value + amount]
  if (next)
    selectHour(next.slug)
}

function selectCelebration(event: Event) {
  celebration.value = (event.target as HTMLSelectElement).selectedIndex
  pushUrl()
}
</script>

<template>
  <main class="lh-page">
    <header class="lh-page-header">
      <p class="lh-eyebrow">Liturgia Horarum · Editio typica altera · Latine</p>
      <h1>时辰礼仪</h1>
      <p class="lh-subtitle">新礼时辰礼仪，拉丁文</p>
    </header>

    <section class="lh-tools no-print" aria-label="日期、时辰和显示设置">
      <div class="lh-row">
        <button class="lh-icon-button" type="button" :disabled="atFirst || loading" aria-label="上一天" title="上一天" @click="goDate(addDays(date, -1))">
          <span class="i-ri-arrow-left-s-line" aria-hidden="true" />
        </button>
        <label class="lh-date-field">
          <span>日期</span>
          <input :value="date" type="date" :min="manifest?.from" :max="manifest?.to" @change="($event.target as HTMLInputElement).value && goDate(($event.target as HTMLInputElement).value)">
        </label>
        <button class="lh-icon-button" type="button" :disabled="atLast || loading" aria-label="下一天" title="下一天" @click="goDate(addDays(date, 1))">
          <span class="i-ri-arrow-right-s-line" aria-hidden="true" />
        </button>
        <button class="lh-command" type="button" @click="goDate(localDate())">返回今天</button>
      </div>

      <nav class="lh-hour-tabs" aria-label="选择时辰">
        <button
          v-for="item in TABS"
          :key="item.slug"
          type="button"
          :class="{ 'is-current': hour === item.slug }"
          :aria-current="hour === item.slug ? 'page' : undefined"
          @click="selectHour(item.slug)"
        >
          <span class="lh-tab-la">{{ item.la }}</span><small>{{ item.zh }}</small>
        </button>
      </nav>

      <div v-if="comboOptions.length" class="lh-row lh-combo no-print" lang="zh-CN">
        <span class="lh-combo-label">连接</span>
        <label v-for="option in comboOptions" :key="option.value" class="lh-toggle">
          <input type="checkbox" :checked="plus === option.value" :disabled="Boolean(comboBlocked)" @change="setPlus(option.value, ($event.target as HTMLInputElement).checked)">
          <span>{{ option.label }}</span>
        </label>
        <label v-if="!isMartyrology || combo.laudes" class="lh-toggle" title="序经放在当天第一个祈祷之前（总论 35 号）；勾上后该祈祷的开端词省略">
          <input type="checkbox" :checked="inv" @change="setInv(($event.target as HTMLInputElement).checked)">
          <span>含序经</span>
        </label>
      </div>
      <p v-if="comboOptions.length && comboBlocked" class="lh-combo-note no-print" lang="zh-CN">{{ comboBlocked }}</p>

      <!-- 圣人录接在晨祷或小时辰的结束祷词之后（程序第 1、5、6 条）；与弥撒的连接书里没有规定，不提供 -->
      <div v-if="msAllowed" class="lh-row lh-combo no-print" lang="zh-CN">
        <span class="lh-combo-label">连接</span>
        <label class="lh-toggle" title="圣人录接在本时辰结束祷词之后诵读（《殉道圣人录》程序第 1、5、6 条）">
          <input type="checkbox" :checked="ms" @change="setMs(($event.target as HTMLInputElement).checked)">
          <span>加圣人录</span>
        </label>
      </div>
      <p v-else-if="ms && msBlockedByMass && !isMartyrology" class="lh-combo-note no-print" lang="zh-CN">
        选了“加弥撒”时不提供圣人录：《殉道圣人录》的程序只规定接在晨祷或小时辰的结束祷词之后，没有圣人录与弥撒连接的说法。
      </p>

      <div class="lh-row">
        <button class="lh-icon-button" type="button" :disabled="hourIndex === 0" aria-label="上一时辰" title="上一时辰" @click="moveHour(-1)">
          <span class="i-ri-arrow-left-line" aria-hidden="true" />
        </button>
        <button class="lh-icon-button" type="button" :disabled="hourIndex === TABS.length - 1" aria-label="下一时辰" title="下一时辰" @click="moveHour(1)">
          <span class="i-ri-arrow-right-line" aria-hidden="true" />
        </button>
        <label class="lh-toggle">
          <input v-model="showPosture" type="checkbox">
          <span>姿势提示</span>
        </label>
        <label class="lh-display-control">
          <span>显示</span>
          <select v-model="display">
            <option value="latin">拉丁</option>
            <option value="chinese">中文</option>
            <option value="parallel">对照</option>
          </select>
        </label>
        <label v-if="display !== 'latin'" class="lh-display-control">
          <span>中文版本</span>
          <select v-model="chineseVersion">
            <option value="hkdlc">香港教区礼仪委员会</option>
            <option value="wanyou">万有真原</option>
          </select>
        </label>
        <label class="lh-font-control">
          <span>正文字号</span>
          <input v-model.number="fontScale" type="range" min="0.9" max="1.35" step="0.05">
        </label>
        <label v-if="display !== 'latin'" class="lh-font-control">
          <span>中文字号</span>
          <input v-model.number="zhFontScale" type="range" min="0.9" max="1.35" step="0.05">
        </label>
        <label v-if="display === 'parallel'" class="lh-font-control lh-width-control">
          <span>拉丁栏宽 {{ columnWidth }}%</span>
          <input v-model.number="columnWidth" type="range" min="35" max="65" step="1">
        </label>
      </div>
    </section>

    <section v-if="loading" class="lh-status" role="status" aria-live="polite">
      正在加载礼文……
    </section>
    <section v-else-if="message" class="lh-status is-error" role="alert">
      {{ message }}
    </section>

    <article v-if="day && current && (currentHour || isMartyrology) && !loading" class="lh-office" :style="{ '--lh-font-scale': fontScale, '--lh-zh-font-scale': zhFontScale, '--lh-column-width': `${columnWidth}%` }">
      <header class="lh-office-header">
        <p class="lh-date">{{ day.date }}</p>
        <label v-if="day.celebrations.length > 1 && !firstVespers" class="lh-celebration no-print">
          <span>当日可选庆典</span>
          <select :value="celebration" lang="la" @change="selectCelebration">
            <option v-for="(item, index) in day.celebrations" :key="index" :value="index">{{ item.title_la }}{{ display !== 'latin' && chineseName(item.title_la) ? `  ·  ${chineseName(item.title_la)}` : '' }}</option>
          </select>
        </label>
        <h2 lang="la">
          {{ titleParts[0] }}<small v-if="titleParts[1]">{{ titleParts[1] }}</small>
        </h2>
        <p v-if="display !== 'latin' && (titleZhParts[0] || titleZhParts[1])" class="lh-title-zh" lang="zh-CN">
          {{ titleZhParts[0] }}<small v-if="titleZhParts[1]">{{ titleZhParts[1] }}</small>
        </p>
        <p class="lh-hour-title" lang="la">{{ currentHour?.name_la ?? 'Martyrologium' }}<span v-if="display !== 'latin'" class="lh-hour-zh" lang="zh-CN"> · {{ hourZh }}</span><span v-if="firstVespers" class="lh-eve-note">  ·  {{ eveLabel.la }}<span v-if="display !== 'latin'" lang="zh-CN"> · {{ eveLabel.zh }}</span></span></p>
      </header>
      <!-- “圣人录”标签：时辰礼仪之外单独诵读（原第一时辰经的位置） -->
      <MartyrologyRite v-if="isMartyrology && !mainHour" :reading-date="date" form="standalone" :display="display" />
      <template v-else-if="mainHour">
      <template v-if="invHour && !combo.missa">
        <h3 class="lh-combo-title" lang="la">{{ invHour.name_la }}<span v-if="display !== 'latin'" lang="zh-CN"> · {{ invHour.name_zh }}</span></h3>
        <LhHour :key="`${day.date}-${celebration}-inv`" :hour="invHour" :blocks="day.blocks" :zh-blocks="zhBlocks" :display="display" :zh-version="chineseVersion" :show-posture="showPosture" :saint-name="saintName" :show-bio="false" />
      </template>
      <template v-if="combo.missa">
        <MissaleMass :key="`${day.date}-${celebration}-${plus}`" embedded :date="day.date" :cel="celebration" :display="display" :hours="{ ol: combo.ol, laudes: true }" :inv="inv" />
      </template>
      <template v-else-if="combo.ol && combo.laudes && olHour && laudesHour">
        <p v-for="(line, k) in comboNotes" :key="k" class="lh-combo-note no-print" lang="zh-CN">{{ line }}</p>
        <h3 class="lh-combo-title" lang="la">{{ olHour.name_la }}<span v-if="display !== 'latin'" lang="zh-CN"> · {{ olHour.name_zh }}</span></h3>
        <LhHour :key="`${day.date}-${celebration}-ol`" :order="1" :source-event="lastSource" @source="onSource(1, $event)" :hour="olHour" :blocks="day.blocks" :zh-blocks="zhBlocks" :display="display" :zh-version="chineseVersion" :show-posture="showPosture" :saint-name="saintName" :show-bio="false" :omit="olFilter({ inv: Boolean(invHour), followed: true }).omit" />
        <h3 class="lh-combo-title" lang="la">{{ laudesHour.name_la }}<span v-if="display !== 'latin'" lang="zh-CN"> · {{ laudesHour.name_zh }}</span></h3>
        <LhHour :key="`${day.date}-${celebration}-laudes`" :order="2" :source-event="lastSource" @source="onSource(2, $event)" :hour="laudesHour" :blocks="day.blocks" :zh-blocks="zhBlocks" :display="display" :zh-version="chineseVersion" :show-posture="showPosture" :saint-name="saintName" :show-bio="bioHours.has('mrch')" :omit="LAUDES_AFTER_OL.omit" :trim-end="msTrimsHourEnd" />
      </template>
      <LhHour v-else :key="`${day.date}-${celebration}-${hour}`" :hour="mainHour" :blocks="day.blocks" :zh-blocks="zhBlocks" :display="display" :zh-version="chineseVersion" :show-posture="showPosture" :saint-name="saintName" :show-bio="bioHours.has(mainHour.code)" :omit="leadFilter(Boolean(invHour) && (mainHour.code === 'mpc' || mainHour.code === 'mrch')).omit" :trim-end="msTrimsHourEnd" />
      <!-- 接在本时辰结束祷词之后的圣人录 -->
      <MartyrologyRite v-if="msOn" :reading-date="date" :form="hour === 'laudes' || isMartyrology ? 'laudes' : 'minor'" :hour-zh="hourZh" :display="display" />
      </template>
    </article>

    <nav v-if="day && current && (currentHour || isMartyrology) && !loading" class="lh-bottom-nav no-print" aria-label="底部时辰切换">
      <button
        class="lh-bottom-btn is-prev"
        type="button"
        :disabled="!prevHour || loading"
        @click="moveHour(-1)"
      >
        <span class="i-ri-arrow-left-line" aria-hidden="true" />
        <span class="lh-bottom-btn-text">
          <small>上一时辰</small>
          <strong>{{ prevHour ? `${prevHour.la}${display !== 'latin' ? ` · ${prevHour.zh}` : ''}` : '已是首个时辰' }}</strong>
        </span>
      </button>
      <button
        class="lh-bottom-btn is-next"
        type="button"
        :disabled="!nextHour || loading"
        @click="moveHour(1)"
      >
        <span class="lh-bottom-btn-text">
          <small>下一时辰</small>
          <strong>{{ nextHour ? `${nextHour.la}${display !== 'latin' ? ` · ${nextHour.zh}` : ''}` : '已是末个时辰' }}</strong>
        </span>
        <span class="i-ri-arrow-right-line" aria-hidden="true" />
      </button>
    </nav>

    <aside class="lh-notes no-print" aria-labelledby="lh-help-title">
      <details>
        <summary id="lh-help-title">来源与页面说明</summary>
        <div>
          <p>拉丁文本为 Liturgia Horarum editio typica altera，© Libreria Editrice Vaticana；按 2014 年四卷本校对。每日装配由 Breviar 引擎（breviar.sk）完成，采用普世教会礼历，不含地方礼历。</p>
          <p>礼文由本站的浏览器端引擎（lh-engine）按日期从静态分片实时拼装，不经服务器计算。<span v-if="manifest">当前提供 {{ manifest.from }} 至 {{ manifest.to }}。</span></p>
          <p>姿势提示依《时辰礼仪总论》263–265 条：开端、赞美诗、福音颂、祷文、天主经和结束祷词时站立；听读经时坐（福音除外）；念圣咏时按各地习惯坐或立。十字标记依 266 条：✠ 画十字，✙ 在口上画十字。</p>
          <p>圣人录（Martyrologium Romanum, editio typica altera 2004）：拉丁文取自该书；中文是自译，并非法定文本，诵念要念拉丁文。位置在晨祷与午前祷之间，原是已取消的第一时辰经（Prima）之处，可单独诵读，也可接在晨祷或午前、午时、午后祷的结束祷词之后（《诵读程序》第 1、5、6 条）；诵读日课、晨祷、圣人录可连成一串（在诵读日课页选“加晨祷和圣人录”，晨祷页选“加诵读和圣人录”，圣人录页选“加诵读和晨祷”）。宣报的是次日的赞辞；圣周星期四、五、六不诵读，复活主日先念复活纪念。书里没有圣人录与弥撒连接的规定，本页不提供。4–6 月的中文尚未译完，只显示拉丁文。</p>
          <p>页面上的选择框对应礼规允许的替代：当日庆典、整时辰的替代形式（另一首赞美诗、另一组圣咏等），以及夜祷的忏悔式和圣母歌。</p>
        </div>
      </details>
    </aside>
  </main>
</template>

<style scoped>
.lh-page {
  --lh-red: #b3261e;
  --lh-heading: #6d3530;
  width: min(100%, 64rem);
  margin-inline: auto;
  padding: 1rem clamp(0.75rem, 3vw, 2rem) 3rem;
  background: var(--va-c-bg-opacity, var(--va-c-bg));
  color: var(--va-c-text);
}

.lh-page-header {
  margin-bottom: 1.25rem;
  text-align: center;
}

.lh-eyebrow,
.lh-subtitle {
  margin: 0.2rem 0;
  color: var(--va-c-text-light);
}

.lh-eyebrow {
  font-size: 0.78rem;
  font-weight: 700;
  text-transform: uppercase;
}

.lh-page-header h1 {
  margin: 0.25rem 0;
  font-size: clamp(1.7rem, 4vw, 2.35rem);
  line-height: 1.2;
  letter-spacing: 0;
}

.lh-tools {
  position: relative;
  z-index: 1;
  margin-bottom: 1.5rem;
  padding-block: 0.8rem;
  border-block: 1px solid var(--va-c-divider);
  font-family: var(--va-font-sans, system-ui, sans-serif);
  font-size: 0.82rem;
}

.lh-bottom-nav {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.75rem;
  margin: 2rem 0 1rem;
  padding-top: 1.25rem;
  border-top: 1px solid var(--va-c-divider);
  font-family: var(--va-font-sans, system-ui, sans-serif);
}

.lh-bottom-btn {
  display: flex;
  gap: 0.6rem;
  align-items: center;
  padding: 0.7rem 0.95rem;
  border: 1px solid var(--va-c-divider);
  border-radius: 6px;
  background: var(--va-c-bg);
  color: var(--va-c-text);
  cursor: pointer;
  text-align: left;
  transition: border-color 0.16s ease, background-color 0.16s ease;
}

.lh-bottom-btn.is-next {
  justify-content: flex-end;
  text-align: right;
}

.lh-bottom-btn:hover:not(:disabled) {
  border-color: var(--lh-red);
  background: color-mix(in srgb, var(--lh-red) 5%, var(--va-c-bg));
}

.lh-bottom-btn:disabled {
  opacity: 0.42;
  cursor: not-allowed;
}

.lh-bottom-btn-text {
  display: flex;
  flex-direction: column;
  gap: 0.12rem;
  min-width: 0;
}

.lh-bottom-btn-text small {
  color: var(--va-c-text-light);
  font-size: 0.74rem;
}

.lh-bottom-btn-text strong {
  font-size: 0.88rem;
  font-weight: 600;
  overflow-wrap: anywhere;
}

@media (max-width: 34rem) {
  .lh-bottom-nav {
    grid-template-columns: 1fr;
  }
}

.lh-row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.55rem;
  align-items: center;
  justify-content: center;
}

.lh-date-field,
.lh-font-control,
.lh-toggle,
.lh-display-control,
.lh-celebration {
  display: inline-flex;
  gap: 0.4rem;
  align-items: center;
}

.lh-date-field input,
.lh-display-control select,
.lh-celebration select {
  min-height: 2.5rem;
  /* a select is as wide as its longest option (the celebration titles are long): let it shrink on a phone */
  min-width: 0;
  max-width: 100%;
  padding-inline: 0.55rem;
  border: 1px solid var(--va-c-divider);
  border-radius: 4px;
  background: var(--va-c-bg);
  color: var(--va-c-text);
}

.lh-icon-button,
.lh-command,
.lh-hour-tabs button {
  min-height: 2.5rem;
  border: 1px solid var(--va-c-divider);
  border-radius: 4px;
  background: var(--va-c-bg);
  color: var(--va-c-text);
  cursor: pointer;
}

.lh-icon-button {
  display: inline-grid;
  width: 2.5rem;
  padding: 0;
  place-items: center;
  font-size: 1.1rem;
}

.lh-command {
  padding-inline: 0.75rem;
}

.lh-icon-button:disabled {
  cursor: not-allowed;
  opacity: 0.42;
}

.lh-icon-button:focus-visible,
.lh-command:focus-visible,
.lh-hour-tabs button:focus-visible,
.lh-page input:focus-visible,
.lh-page select:focus-visible,
.lh-page summary:focus-visible {
  outline: 3px solid var(--va-c-primary);
  outline-offset: 2px;
}

/* 时辰标签与罗马大日课页同一形式：宽屏 8 个一行均分，手机两列；拉丁名在上、中文名小字在下 */
.lh-hour-tabs {
  display: grid;
  grid-template-columns: repeat(8, minmax(0, 1fr));
  gap: 0.3rem;
  margin-block: 0.75rem;
}

.lh-hour-tabs button {
  min-width: 0;
  padding: 0.4rem 0.25rem;
  overflow-wrap: break-word;
}

.lh-hour-tabs small {
  display: block;
  font-size: 0.72em;
  font-weight: 400;
  line-height: 1.2;
  opacity: 0.85;
}

.lh-hour-tabs button.is-current {
  border-color: var(--lh-red);
  background: color-mix(in srgb, var(--lh-red) 12%, var(--va-c-bg));
  color: var(--lh-red);
  font-weight: 700;
}

.lh-font-control input {
  width: 7.5rem;
}

.lh-status {
  max-width: 46rem;
  margin: 1rem auto;
  padding: 0.75rem 1rem;
  border-left: 3px solid var(--va-c-primary);
  background: color-mix(in srgb, var(--va-c-primary) 8%, transparent);
}

.lh-status.is-error {
  border-color: var(--lh-red);
  background: color-mix(in srgb, var(--lh-red) 8%, transparent);
}

.lh-office {
  --lh-font-scale: 1;
  max-width: 46rem;
  margin-inline: auto;
  font-family: Georgia, 'Times New Roman', serif;
  font-size: calc(1.04rem * var(--lh-font-scale));
}

.lh-office-header {
  margin: 0 auto 1.75rem;
  padding: 1.25rem 0 1rem;
  border-block: 1px solid var(--va-c-divider);
  text-align: center;
}

.lh-office-header h2 {
  margin: 0.25rem 0;
  font-size: 1.45rem;
  line-height: 1.35;
  letter-spacing: 0;
}

.lh-office-header h2 small {
  display: block;
  margin-top: 0.15rem;
  color: var(--va-c-text-light);
  font-size: 0.68em;
  font-weight: 400;
}

.lh-date {
  margin: 0.2rem 0;
  color: var(--va-c-text-light);
  font-family: var(--va-font-sans, system-ui, sans-serif);
  font-size: 0.82rem;
}

.lh-title-zh {
  margin: 0.1rem 0 0.35rem;
  color: var(--va-c-text);
  font-size: 1.1rem;
  font-weight: 700;
  line-height: 1.5;
}

.lh-title-zh small {
  display: block;
  color: var(--va-c-text-light);
  font-size: 0.8em;
  font-weight: 400;
}

.lh-hour-zh {
  font-variant: normal;
  letter-spacing: 0.05em;
}

.lh-hour-title {
  margin: 0.2rem 0;
  color: var(--lh-red);
  font-size: 1.08rem;
  font-variant: small-caps;
  font-weight: 700;
}

.lh-celebration {
  flex-wrap: wrap;
  justify-content: center;
  max-width: 100%;
  margin: 0.4rem 0 0.6rem;
  color: var(--va-c-text-light);
  font-family: var(--va-font-sans, system-ui, sans-serif);
  font-size: 0.82rem;
}

.lh-notes {
  max-width: 46rem;
  margin: 2rem auto 0;
  color: var(--va-c-text-light);
  font-family: var(--va-font-sans, system-ui, sans-serif);
  font-size: 0.8rem;
}

.lh-notes details {
  padding-block: 0.8rem;
  border-block: 1px solid var(--va-c-divider);
}

.lh-notes summary {
  cursor: pointer;
  font-weight: 700;
}

/* follow the site's own dark toggle (html.dark), not the OS setting */
html.dark .lh-page {
  --lh-red: #ee9d97;
  --lh-heading: #f0b3ad;
}

:global(body:has(.lh-page) .yun-aside),
:global(body:has(.lh-page) .toc-btn) {
  display: none !important;
}

@media (max-width: 42rem) {
  .lh-width-control { display: none; }
}

@media (max-width: 760px) {
  .lh-page {
    overflow-x: clip;
  }

  /* 手机：两列，与罗马大日课页相同 */
  .lh-hour-tabs {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .lh-date-field {
    order: -1;
    width: 100%;
    justify-content: center;
  }
}

@media print {
  :global(.yun-nav),
  :global(.sidebar),
  :global(.footer),
  .no-print {
    display: none !important;
  }

  .lh-page {
    width: auto;
    margin: 0;
    padding: 0;
    color: #111;
  }

  .lh-office {
    font-size: 11pt;
  }
}

.lh-combo-label {
  font-weight: 700;
  color: var(--lh-heading);
}

.lh-combo-note {
  margin: 0.4rem 0;
  padding: 0.5rem 0.75rem;
  border-left: 3px solid var(--lh-red);
  background: color-mix(in srgb, var(--lh-red) 5%, var(--va-c-bg));
  font-size: 0.88rem;
  line-height: 1.6;
}

.lh-combo-title {
  margin: 2rem 0 0.4rem;
  padding-top: 0.8rem;
  border-top: 1px solid var(--va-c-divider);
  color: var(--lh-heading);
  font-size: 1.1rem;
}
</style>

<route lang="yaml">
meta:
  frontmatter:
    toc: false
    aside: false
</route>
