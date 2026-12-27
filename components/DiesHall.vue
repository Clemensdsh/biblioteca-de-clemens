<script setup lang="ts">
// 瞻礼单（/dies/）聚合页：一行一个礼，每行是当日礼仪日、现有阅读页的按钮、当日圣人录第一条。
// 阅读页的内容不在这里重做，按钮沿用 config/halls.ts 里已有的。
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { diesRows, linksOf } from '../config/dies'
import { CHALDEAN_RANKS, chaldeanDay } from '../features/dies/chaldean'
import { ES_READING_LABELS, eastSyriacDay } from '../features/dies/eastSyriac'
import { cyclesOf, SUNDAY_ZH, WEEKDAY_ZH } from '../features/dies/cycle'
import { addDays, dateZh, isDate, localDate, monthGrid, weekdayZh } from '../features/dies/date'
import { type DayCelebration, loadNewRiteDay, loadNewRiteMonth } from '../features/dies/newRite'
import { loadOldRiteDay, type OldRiteDay } from '../features/dies/oldRite'
import { dayNameZh, type HispanicDay, type HispanicOption, loadHispanicDay, loadTitlesZh, SEASON_ZH, STATUS_ZH, titleZhOf, type TitlesZh } from '../features/dies/hispanic'
import { cellFromChaldean, cellFromHispanic, cellFromNewRite, cellFromOldRite, datesOfMonth, type MonthCell, MONTH_RITES, type MonthRite } from '../features/dies/month'
import { loadJson } from '../utils/loadJson'

type FirstEntries = Record<string, { zh?: string, la?: string }>

const date = ref(localDate())
const newRite = ref<DayCelebration[]>([])
const newRiteError = ref('')
const oldRite = ref<OldRiteDay>()
const oldRiteError = ref('')
const hispanic = ref<HispanicDay>()
const hispanicError = ref('')
const titlesZh = ref<TitlesZh>()
const hispanicZh = (option: HispanicOption) => hispanic.value ? dayNameZh(date.value, hispanic.value, option, titlesZh.value) : undefined
const officeZh = (title: string) => titleZhOf(titlesZh.value, title)
const rankZh = (rank: string) => titlesZh.value?.ranks[rank] ?? rank
const firstEntries = ref<FirstEntries>({})
let sequence = 0

const cycles = computed(() => cyclesOf(date.value))
// 加色丁礼：浏览器里按规则推算，不取数据；当日没有节日纪念时，标题就是季期第几周
const chaldean = computed(() => chaldeanDay(date.value))
const chaldeanMain = computed(() => chaldean.value.items.length
  ? chaldean.value.items
  : [{ zh: chaldean.value.dayZh, syr: chaldean.value.daySyr, en: chaldean.value.dayEn, rank: '' as const }])
// 东叙利亚传统（儒略历）：同样在浏览器里推算
const eastSyriac = computed(() => eastSyriacDay(date.value))
// 当天只有地方纪念时，标题仍是季期第几周，地方纪念列在下面
const eastSyriacMain = computed(() => {
  const day = { id: 'day', zh: eastSyriac.value.dayZh, syr: eastSyriac.value.daySyr, en: eastSyriac.value.dayEn, rank: '' as const }
  const items = eastSyriac.value.items
  return items.some(item => !item.local) ? items : [day, ...items]
})
const eastSyriacHasMain = computed(() => eastSyriac.value.items.some(item => !item.local))
// 加色丁礼与东叙利亚礼合成一个框、月历里也是一个按钮，在里面二选一；默认加色丁礼，选过的记在 localStorage（dies.syriacRite）
type SyriacRite = 'chaldean' | 'eastSyriac'
const SYRIAC_RITES: { key: SyriacRite, label: string }[] = [{ key: 'chaldean', label: '加色丁礼' }, { key: 'eastSyriac', label: '东叙利亚礼' }]
const syriacRite = ref<SyriacRite>('chaldean')
const syriacLabel = computed(() => SYRIAC_RITES.find(item => item.key === syriacRite.value)!.label)
function setSyriacRite(rite: SyriacRite) {
  syriacRite.value = rite
  try {
    localStorage.setItem('dies.syriacRite', rite)
  }
  catch {}
}
const chaldeanRankTitle = (rank: string) => {
  const info = CHALDEAN_RANKS[rank as keyof typeof CHALDEAN_RANKS]
  return info ? `${info.syr} · ${info.en}` : undefined
}
const monthDay = computed(() => date.value.slice(5))
const firstEntry = computed(() => firstEntries.value[monthDay.value])
// 默认采用的礼仪日排最前，其余纪念接在后面
const celebrations = computed(() => [...newRite.value].sort((a, b) => Number(b.isDefault) - Number(a.isDefault)))

async function load() {
  const mine = ++sequence
  newRite.value = []
  newRiteError.value = ''
  oldRite.value = undefined
  oldRiteError.value = ''
  hispanic.value = undefined
  hispanicError.value = ''
  const [current, old, his] = await Promise.allSettled([loadNewRiteDay(date.value), loadOldRiteDay(date.value), loadHispanicDay(date.value)])
  if (mine !== sequence)
    return
  if (current.status === 'fulfilled')
    newRite.value = current.value
  else
    newRiteError.value = '站内暂无该日的现行礼数据。'
  if (old.status === 'fulfilled')
    oldRite.value = old.value
  else
    oldRiteError.value = '站内暂无该日的 1962 年礼数据。'
  if (his.status === 'fulfilled')
    hispanic.value = his.value
  else
    hispanicError.value = '站内暂无该日的哥特日课数据。'
}

function setDate(value: string, push = true) {
  if (!isDate(value) || value === date.value)
    return
  date.value = value
  if (push) {
    const url = new URL(window.location.href)
    url.searchParams.set('date', value)
    window.history.pushState({}, '', url)
  }
}

function fromUrl() {
  const wanted = new URLSearchParams(window.location.search).get('date')
  date.value = isDate(wanted) ? wanted : localDate()
}

// 月历：显示所选日期所在的月份；礼仪三选一（罗马礼、1962、西哥特礼），每种都画成同一格式（features/dies/month.ts）。
// 换月或换礼才重新取数据，同月内点选不重取。选过的礼仪记在 localStorage（dies.monthRite）。
const WEEK_HEAD = ['日', '一', '二', '三', '四', '五', '六']
const monthKey = computed(() => date.value.slice(0, 7))
const grid = computed(() => monthGrid(Number(date.value.slice(0, 4)), Number(date.value.slice(5, 7))))
const monthTitle = computed(() => `${date.value.slice(0, 4)}年${Number(date.value.slice(5, 7))}月`)
const monthRite = ref<MonthRite>('current')
const monthData = ref<Record<string, MonthCell>>({})
const monthError = ref('')
const today = localDate()
let monthSequence = 0
const MONTH_RITE_ZH: Record<MonthRite, string> = { current: '现行礼', rite1962: '1962 年礼', hispanic: '哥特日课', syriac: '加色丁礼或东叙利亚礼' }

/** 一个月每天的格子；1962 与西哥特礼按天取（各自有缓存），某天取不到就空着，整月都取不到才算失败。 */
async function monthCells(rite: MonthRite, year: number, month: number): Promise<Record<string, MonthCell>> {
  const out: Record<string, MonthCell> = {}
  if (rite === 'current') {
    for (const [day, items] of Object.entries(await loadNewRiteMonth(year, month))) {
      const cell = cellFromNewRite(items)
      if (cell)
        out[day] = cell
    }
    return out
  }
  const dates = datesOfMonth(year, month)
  if (rite === 'syriac') {
    for (const day of dates) {
      const cell = cellFromChaldean(syriacRite.value === 'chaldean' ? chaldeanDay(day) : eastSyriacDay(day))
      if (cell)
        out[day] = cell
    }
    return out
  }
  const zh = rite === 'hispanic' ? await loadTitlesZh().catch(() => undefined) : undefined
  const results = await Promise.allSettled(dates.map(day => rite === 'rite1962' ? loadOldRiteDay(day) : loadHispanicDay(day)))
  results.forEach((result, i) => {
    if (result.status !== 'fulfilled')
      return
    const cell = rite === 'rite1962' ? cellFromOldRite(result.value as OldRiteDay) : cellFromHispanic(dates[i], result.value as HispanicDay, zh)
    if (cell)
      out[dates[i]] = cell
  })
  if (!Object.keys(out).length)
    throw new Error('no data')
  return out
}

async function loadMonth() {
  const mine = ++monthSequence
  const rite = monthRite.value
  monthError.value = ''
  try {
    const data = await monthCells(rite, Number(date.value.slice(0, 4)), Number(date.value.slice(5, 7)))
    if (mine === monthSequence)
      monthData.value = data
  }
  catch {
    if (mine === monthSequence) {
      monthData.value = {}
      monthError.value = `站内暂无该月的${MONTH_RITE_ZH[rite]}数据。`
    }
  }
}

function setMonthRite(rite: MonthRite) {
  monthRite.value = rite
  try {
    localStorage.setItem('dies.monthRite', rite)
  }
  catch {}
}

function shiftMonth(amount: number) {
  const [year, month] = [Number(date.value.slice(0, 4)), Number(date.value.slice(5, 7))]
  const target = new Date(year, month - 1 + amount, 1, 12)
  // 保持日号，目标月没有这一天（如 31 日）就落在月末
  const last = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate()
  const day = Math.min(Number(date.value.slice(8, 10)), last)
  setDate(localDate(new Date(target.getFullYear(), target.getMonth(), day, 12)))
}

const cellClass = (cell?: MonthCell) => ({
  'dies-cell-high': cell?.level === 'high',
  'dies-cell-feast': cell?.level === 'feast',
})

// 日期变了（选择、前后一天、浏览器后退）就重新取数据；挂载时日期没变则手动取一次
watch(date, load)
watch(monthKey, loadMonth)
watch(monthRite, loadMonth)
watch(syriacRite, () => {
  if (monthRite.value === 'syriac')
    loadMonth()
})
onMounted(async () => {
  loadTitlesZh().then((t) => { titlesZh.value = t }).catch(() => {})
  const before = date.value
  fromUrl()
  if (date.value === before)
    load()
  try {
    const savedSyriac = localStorage.getItem('dies.syriacRite')
    if (savedSyriac === 'chaldean' || savedSyriac === 'eastSyriac')
      syriacRite.value = savedSyriac
    const saved = localStorage.getItem('dies.monthRite')
    // 旧版月历里加色丁礼、东叙利亚礼是两个按钮
    if (saved === 'chaldean' || saved === 'eastSyriac') {
      monthRite.value = 'syriac'
      syriacRite.value = saved
    }
    else if (saved && MONTH_RITES.some(item => item.key === saved)) {
      monthRite.value = saved as MonthRite
    }
  }
  catch {}
  loadMonth() // 月份或礼仪若也变了，watch 会再触发一次，结果以最后一次为准
  window.addEventListener('popstate', fromUrl)
  try {
    firstEntries.value = await loadJson<FirstEntries>('/data/dies/martyrology-first.json')
  }
  catch {
    // 没有圣人录数据时，各行只是不显示那一段
  }
})
onBeforeUnmount(() => window.removeEventListener('popstate', fromUrl))
</script>

<template>
  <div class="dies">
    <header class="dies-head">
      <img class="dies-logo" src="/images/cross-lotus.svg" alt="十字莲花" width="72" height="72">
    </header>

    <section class="dies-common" aria-label="日期">
      <div class="dies-date">
        <span class="dies-date-main">{{ dateZh(date) }}</span>
        <span class="dies-date-week">{{ weekdayZh(date) }}</span>
      </div>
      <div class="dies-nav">
        <button type="button" aria-label="前一天" @click="setDate(addDays(date, -1))">
          ‹ 前一天
        </button>
        <input :value="date" type="date" aria-label="选择日期" @change="setDate(($event.target as HTMLInputElement).value)">
        <button type="button" @click="setDate(localDate())">
          今天
        </button>
        <button type="button" aria-label="后一天" @click="setDate(addDays(date, 1))">
          后一天 ›
        </button>
      </div>
    </section>

    <details class="dies-month" open>
      <summary>月历</summary>
      <div class="dies-month-rites" role="group" aria-label="月历用哪一种礼仪">
        <button
          v-for="item in MONTH_RITES"
          :key="item.key"
          type="button"
          :class="{ 'is-current': monthRite === item.key }"
          :aria-pressed="monthRite === item.key"
          @click="setMonthRite(item.key)"
        >
          {{ item.key === 'syriac' ? syriacLabel : item.label }}
        </button>
      </div>
      <!-- 加色丁礼、东叙利亚礼共用一个按钮，选中后在这里二选一（与下面的框同步） -->
      <div v-if="monthRite === 'syriac'" class="dies-month-rites dies-sub-rites" role="group" aria-label="加色丁礼或东叙利亚礼">
        <button
          v-for="item in SYRIAC_RITES"
          :key="item.key"
          type="button"
          :class="{ 'is-current': syriacRite === item.key }"
          :aria-pressed="syriacRite === item.key"
          @click="setSyriacRite(item.key)"
        >
          {{ item.label }}
        </button>
      </div>
      <div class="dies-month-nav">
        <button type="button" aria-label="上个月" @click="shiftMonth(-1)">
          ‹
        </button>
        <span class="dies-month-title">{{ monthTitle }}</span>
        <button type="button" aria-label="下个月" @click="shiftMonth(1)">
          ›
        </button>
      </div>
      <p v-if="monthError" class="dies-muted">
        {{ monthError }}
      </p>
      <table class="dies-grid">
        <thead>
          <tr>
            <th v-for="head in WEEK_HEAD" :key="head" :class="{ 'dies-sun': head === '日' }">
              {{ head }}
            </th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(week, index) in grid" :key="index">
            <td v-for="(cell, column) in week" :key="column">
              <button
                v-if="cell"
                type="button"
                class="dies-cell"
                :class="[cellClass(monthData[cell]), { 'dies-cell-selected': cell === date, 'dies-cell-today': cell === today, 'dies-sun': column === 0 }]"
                :title="monthData[cell]?.title"
                @click="setDate(cell)"
              >
                <span class="dies-cell-day">{{ Number(cell.slice(8)) }}</span>
                <template v-if="monthData[cell]">
                  <i v-if="monthData[cell].la" class="dies-cell-la" :lang="monthData[cell].lang || 'la'">{{ monthData[cell].la }}</i>
                  <span v-if="monthData[cell].zh" class="dies-cell-zh">{{ monthData[cell].zh }}</span>
                  <span v-if="monthData[cell].rank" class="dies-cell-rank">{{ monthData[cell].rank }}</span>
                </template>
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </details>

    <section v-for="row in diesRows" :key="row.key" class="dies-row" :class="`dies-row-${row.key}`">
      <div class="dies-row-head">
        <span class="dies-row-title">{{ row.key === 'syriac' ? syriacLabel : row.title }}</span>
        <span v-if="row.key === 'syriac' && syriacRite === 'eastSyriac'" class="dies-row-sub">儒略历</span>
        <span v-else-if="row.subtitle" class="dies-row-sub">{{ row.subtitle }}</span>
        <!-- 加色丁礼、东叙利亚礼合在一个框里，在这里二选一（与月历同步） -->
        <span v-if="row.key === 'syriac'" class="dies-row-switch" role="group" aria-label="加色丁礼或东叙利亚礼">
          <button
            v-for="item in SYRIAC_RITES"
            :key="item.key"
            type="button"
            :class="{ 'is-current': syriacRite === item.key }"
            :aria-pressed="syriacRite === item.key"
            @click="setSyriacRite(item.key)"
          >
            {{ item.label }}
          </button>
        </span>
      </div>

      <div v-if="row.key === 'current'" class="dies-day">
        <ul v-if="celebrations.length" class="dies-celebrations">
          <li v-for="item in celebrations" :key="item.latin" :class="{ 'dies-minor': !item.isDefault }">
            <span class="dies-name">{{ item.name }}</span>
            <span v-if="item.rank" class="dies-rank">{{ item.rank }}</span>
            <span v-if="item.psalter" class="dies-psalter">{{ item.psalter }}</span>
          </li>
        </ul>
        <p v-else-if="newRiteError" class="dies-muted">
          {{ newRiteError }}
        </p>
        <p v-else class="dies-muted">
          加载中…
        </p>
        <p class="dies-cycle">
          主日读经{{ SUNDAY_ZH[cycles.sunday] }}年 · 平日读经{{ WEEKDAY_ZH[cycles.weekday] }}
        </p>
      </div>

      <div v-else-if="row.key === 'rite1962'" class="dies-day">
        <template v-if="oldRite">
          <p class="dies-celebrations-one">
            <span v-if="oldRite.titleZh" class="dies-name">{{ oldRite.titleZh }}</span>
            <i v-else class="dies-name dies-latin" lang="la">{{ oldRite.title }}</i>
            <span v-if="oldRite.classLabel" class="dies-rank">{{ oldRite.classLabel }}</span>
          </p>
          <!-- 用 <i> 而不是 <span lang>：站点样式 `.markdown-body span[lang]` 会把带 lang 的 span 整个隐藏 -->
          <p v-if="oldRite.titleZh" class="dies-old-latin">
            <i class="dies-latin" lang="la">{{ oldRite.title }}</i>
          </p>
          <p v-if="oldRite.commemorationsZh?.length" class="dies-cycle">
            纪念：{{ oldRite.commemorationsZh.join('、') }}
          </p>
        </template>
        <p v-else-if="oldRiteError" class="dies-muted">
          {{ oldRiteError }}
        </p>
        <p v-else class="dies-muted">
          加载中…
        </p>
      </div>

      <div v-else-if="row.key === 'hispanic'" class="dies-day">
        <template v-if="hispanic">
          <ul class="dies-celebrations">
            <!-- 与 1962 行一致：中文名 + 等级，拉丁标题在下（没有中译时只显示拉丁） -->
            <li v-for="(item, k) in hispanic.options" :key="k" :class="{ 'dies-minor': hispanic.status === 'determined' && k > 0 }">
              <span v-if="hispanicZh(item)" class="dies-name">{{ hispanicZh(item) }}</span>
              <i v-else class="dies-name dies-latin" lang="la">{{ item.title }}</i>
              <span v-if="item.rank" class="dies-rank">{{ rankZh(item.rank) }}</span>
              <span class="dies-psalter">{{ item.role }}</span>
              <!-- 礼仪日名下面是日课标题；书里没有这一天的日课、沿用别台时注明（D-059） -->
              <span v-if="item.borrowed" class="dies-hispanic-borrowed">书里没有这一天的日课，日课沿用：{{ officeZh(item.title) || item.title }}</span>
              <i v-if="hispanicZh(item)" class="dies-hispanic-latin dies-latin" lang="la">{{ item.title }}</i>
            </li>
          </ul>
          <p class="dies-cycle">
            {{ SEASON_ZH[hispanic.season] || hispanic.season }}<template v-if="STATUS_ZH[hispanic.status]">
              · {{ STATUS_ZH[hispanic.status] }}{{ hispanic.rule ? `（REGULA ${hispanic.rule}）` : '' }}
            </template><template v-if="hispanic.basis === 'book-silent'">
              · 书里没有这一天的 Temporale 日课，沿用
            </template>
          </p>
        </template>
        <p v-else-if="hispanicError" class="dies-muted">
          {{ hispanicError }}
        </p>
        <p v-else class="dies-muted">
          加载中…
        </p>
      </div>

      <div v-else-if="row.key === 'syriac' && syriacRite === 'chaldean'" class="dies-day">
        <ul class="dies-celebrations">
          <!-- 三语对照：中文名 + 等级，下面叙利亚语（没有传统名称的不写）、英文（取自宗主教公署年历英文版）。
               用 <i lang> 而不是 <span lang>：站点样式会把带 lang 的 span 隐藏 -->
          <li v-for="(item, k) in chaldeanMain" :key="item.zh" :class="{ 'dies-minor': k > 0 }">
            <span class="dies-name">{{ item.zh }}</span>
            <span v-if="item.rank" class="dies-rank" :title="chaldeanRankTitle(item.rank)">{{ item.rank }}</span>
            <i v-if="item.syr" class="dies-second dies-syr" lang="syr" dir="rtl">{{ item.syr }}</i>
            <i class="dies-second" lang="en">{{ item.en }}</i>
          </li>
        </ul>
        <div v-if="chaldean.items.length" class="dies-cycle">
          {{ chaldean.dayZh }}
          <i class="dies-second dies-syr" lang="syr" dir="rtl">{{ chaldean.daySyr }}</i>
          <i class="dies-second" lang="en">{{ chaldean.dayEn }}</i>
        </div>
        <details class="dies-note">
          <summary>说明</summary>
          <p>
            中文名称为站内自译，非法定译名；叙利亚语只列传统名称，没有的不写。主节、庆节、纪念是加色丁礼自己的分级（叙利亚语 Māranāyā、ʿĒdā、Dukhrānā），不对应罗马礼的节日、庆日。季期与节日按加色丁宗主教公署年历的规则推算；圣人纪念由宗主教公署逐年分派，暂不列出。
          </p>
        </details>
      </div>

      <div v-else-if="row.key === 'syriac'" class="dies-day">
        <ul class="dies-celebrations">
          <li v-for="(item, k) in eastSyriacMain" :key="item.id" :class="{ 'dies-minor': k > 0, 'dies-local': 'local' in item && item.local }">
            <span class="dies-name">{{ item.zh }}</span>
            <span v-if="item.rank" class="dies-rank" :title="chaldeanRankTitle(item.rank)">{{ item.rank }}</span>
            <span v-if="'local' in item && item.local" class="dies-psalter">地方纪念 · 据 Kashkul 抄本</span>
            <span v-else-if="'kashkul' in item && item.kashkul" class="dies-psalter">据 Kashkul 抄本</span>
            <i v-if="item.syr" class="dies-second dies-syr" lang="syr" dir="rtl">{{ item.syr }}</i>
            <i class="dies-second" lang="en">{{ item.en }}</i>
            <span v-if="'note' in item && item.note" class="dies-hispanic-borrowed">{{ item.note }}</span>
          </li>
        </ul>
        <div class="dies-cycle">
          <template v-if="eastSyriacHasMain">
            {{ eastSyriac.dayZh }}
            <i class="dies-second dies-syr" lang="syr" dir="rtl">{{ eastSyriac.daySyr }}</i>
            <i class="dies-second" lang="en">{{ eastSyriac.dayEn }}</i>
          </template>
          儒略历 {{ eastSyriac.julian }}
        </div>
        <div v-if="eastSyriac.readings.length" class="dies-readings">
          <div class="dies-readings-head">
            礼仪读经
          </div>
          <div v-for="(reading, k) in eastSyriac.readings" :key="k" class="dies-reading">
            <div v-if="eastSyriac.readings.length > 1" class="dies-reading-head">
              {{ reading.zh }}
            </div>
            <template v-for="(text, j) in reading.lessons" :key="j">
              <p v-if="text">
                <span class="dies-reading-label">{{ ES_READING_LABELS[j] }}</span>{{ text }}
              </p>
            </template>
          </div>
        </div>
        <details class="dies-note">
          <summary>说明</summary>
          <p>
            依 Maclean《East Syrian Daily Offices》（1894）所载历法与读经（取自 Khudhra 与 1889 年乌尔米亚读经集），按儒略历推算；不是某个教会今天的历。中文名称为站内自译，非法定译名；叙利亚语只列传统名称。主节、纪念按东叙利亚传统分级（Māranāyā、Dukhrānā）。书中标为已废的日子不列；注“据 Kashkul 抄本”的出自 1443 年的抄本，不在日课经里。“地方纪念”出自该抄本的固定日期表，书中说“若有地方守”，没有专用读经；如举行礼仪，圣母的日子借用一月圣母纪念的读经，其他日子一般借用宣信者星期五或圣阿巴一世宗主教日的读经。
          </p>
        </details>
      </div>

      <div v-if="linksOf(row).length" class="dies-links">
        <YunSiteLinkItem v-for="link in linksOf(row)" :key="link.url" :page="link" />
      </div>

      <div v-if="row.martyrology && firstEntry" class="dies-martyrology">
        <div class="dies-martyrology-head">
          每日圣人
        </div>
        <!-- 1962 行：站内没有 1962 版圣人录译文，直接取当日第一条的拉丁原文 -->
        <p v-if="row.martyrologyLatinOnly" class="dies-latin" lang="la">
          {{ firstEntry.la }}
        </p>
        <p v-else-if="firstEntry.zh">
          {{ firstEntry.zh }}
        </p>
        <template v-else-if="firstEntry.la">
          <p class="dies-latin" lang="la">
            {{ firstEntry.la }}
          </p>
          <p class="dies-muted">
            此日的中译尚未完成，暂显拉丁原文。
          </p>
        </template>
      </div>
    </section>
  </div>
</template>

<style lang="scss" scoped>
.dies {
  max-width: 54rem;
  margin: 0 auto;
}

.dies-head {
  text-align: center;
  margin-bottom: 0.5rem;
}

.dies-logo {
  display: block;
  margin: 0 auto 0.25rem;
}

.dies-common {
  text-align: center;
  padding: 0.75rem 0 1rem;
  border-bottom: 1px solid var(--va-c-divider);
}

.dies-date-main {
  font-size: 1.5rem;
  font-weight: 700;
}

.dies-date-week {
  margin-left: 0.6rem;
  color: var(--va-c-text-light);
}

.dies-nav {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0.5rem;
  margin-top: 0.6rem;

  button,
  input {
    padding: 0.2rem 0.8rem;
    border-radius: 999px;
    border: 1px solid var(--va-c-divider);
    color: var(--va-c-text-light);
    background: transparent;
    font-size: 0.9rem;
  }

  button {
    cursor: pointer;
    transition: all var(--va-transition-duration, 0.2s);

    &:hover {
      color: white;
      background: var(--va-c-primary);
      border-color: var(--va-c-primary);
    }
  }
}

.dies-month {
  margin-top: 1rem;

  summary {
    cursor: pointer;
    font-size: 0.9rem;
    color: var(--va-c-text-light);
  }
}

.dies-month-rites {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0.5rem;
  margin: 0.6rem 0 0.2rem;

  button {
    padding: 0.2rem 0.9rem;
    border-radius: 999px;
    border: 1px solid var(--va-c-divider);
    color: var(--va-c-text-light);
    background: transparent;
    font-size: 0.9rem;
    cursor: pointer;
    transition: all var(--va-transition-duration, 0.2s);

    &:hover,
    &.is-current {
      color: white;
      background: var(--va-c-primary);
      border-color: var(--va-c-primary);
    }
  }
}

.dies-month-nav {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 1rem;
  margin: 0.5rem 0;

  button {
    padding: 0 0.7rem;
    border: 0;
    color: var(--va-c-text-light);
    background: transparent;
    font-size: 1.5rem;
    line-height: 1;
    cursor: pointer;

    &:hover {
      color: var(--va-c-primary);
    }
  }
}

.dies-month-title {
  font-size: 1.15rem;
  font-weight: 700;
}

.dies-grid {
  width: 100%;
  table-layout: fixed;
  border-collapse: collapse;
  margin: 0;
  display: table;

  th {
    padding: 0.3rem 0;
    font-size: 0.95rem;
    font-weight: 400;
    text-align: center;
    color: var(--va-c-text-light);
    background: transparent;
    border: 0;
  }

  td {
    padding: 2px;
    border: 0;
    background: transparent;
  }
}

.dies-sun {
  color: var(--va-c-primary);
}

.dies-cell {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  width: 100%;
  min-height: 6.6rem;
  padding: 0.3rem 0.4rem;
  border: 1px solid var(--va-c-divider);
  border-radius: 0.2rem;
  background: transparent;
  color: inherit;
  text-align: left;
  cursor: pointer;
  overflow: hidden;
  transition: all var(--va-transition-duration, 0.2s);

  &:hover {
    border-color: var(--va-c-primary);
  }
}

.dies-cell-day {
  font-size: 1.05rem;
  font-weight: 700;
}

// 每格：上拉丁、下中文，完整显示、放不下就换行（格子随内容变高，不截断）
.dies-cell-la,
.dies-cell-zh {
  display: block;
  width: 100%;
  overflow-wrap: anywhere;
  line-height: 1.25;
}

.dies-cell-la {
  margin-top: 0.1rem;
  font-size: 0.78rem;
  color: var(--va-c-text-light);
}

.dies-cell-zh {
  margin-top: 0.1rem;
  font-size: 0.9rem;
  font-weight: 600;
}

.dies-cell-rank {
  margin-top: auto;
  font-size: 0.8rem;
  color: var(--va-c-primary);
}

.dies-cell-high {
  background: color-mix(in srgb, var(--va-c-primary) 18%, transparent);
}

.dies-cell-feast {
  background: color-mix(in srgb, var(--va-c-primary) 8%, transparent);
}

.dies-cell-today .dies-cell-day {
  color: var(--va-c-primary);
}

.dies-cell-selected {
  border-color: var(--va-c-primary);
  box-shadow: 0 0 0 1px var(--va-c-primary);
}

// 按月历容器宽度（不是屏幕宽度）收紧：手机和非标准窗口比例都适用
.dies-month {
  container-type: inline-size;
}

// 每格不够宽：去掉拉丁名，中文名单行
@container (max-width: 720px) {
  .dies-cell {
    min-height: 4.6rem;
    padding: 0.25rem 0.3rem;
  }

  .dies-cell-la {
    display: none;
  }

  .dies-cell-zh {
    font-size: 0.8rem;
  }

  .dies-cell-rank {
    font-size: 0.72rem;
  }
}

// 更窄（手机）：只留日期数字，节日/庆日用底色区分；选中某天后，上方“当日”区域会写全名
@container (max-width: 540px) {
  .dies-cell {
    min-height: 2.8rem;
    align-items: center;
    justify-content: center;
    padding: 0.15rem 0;
  }

  .dies-cell-zh,
  .dies-cell-rank {
    display: none;
  }

  .dies-cell-day {
    font-size: 1rem;
  }

  .dies-cell-high {
    background: color-mix(in srgb, var(--va-c-primary) 32%, transparent);
  }

  .dies-cell-feast {
    background: color-mix(in srgb, var(--va-c-primary) 16%, transparent);
  }

  .dies-grid td {
    padding: 1px;
  }
}

.dies-row {
  margin-top: 1.25rem;
  padding: 0.9rem 1.1rem 1rem;
  border: 1px solid var(--va-c-divider);
  border-radius: 0.6rem;
}

.dies-row-head {
  display: flex;
  align-items: baseline;
  gap: 0.6rem;
  padding-bottom: 0.3rem;
  border-bottom: 1px solid var(--va-c-divider);
}

.dies-row-title {
  font-family: var(--va-font-serif, serif);
  font-weight: 900;
  font-size: 1.55rem;
  color: var(--va-c-primary);
}

.dies-row-sub {
  font-size: 1.05rem;
  color: var(--va-c-text-light);
}

.dies-day {
  margin: 0.75rem 0 0.25rem;
}

.dies-celebrations {
  margin: 0;
  padding: 0;
  list-style: none;

  li {
    margin: 0.2rem 0;
    font-size: 1.45rem;
    font-weight: 700;
  }

  .dies-minor {
    font-size: 1.2rem;
    font-weight: 400;
  }
}

.dies-celebrations-one {
  margin: 0;
  font-size: 1.45rem;
  font-weight: 700;
}

.dies-old-latin {
  margin: 0.25rem 0 0;
  font-size: 1.1rem;
  color: var(--va-c-text-light);
}

.dies-hispanic-borrowed {
  display: block;
  margin-top: 0.1rem;
  font-size: 1rem;
  font-weight: 400;
  color: var(--va-c-text-light);
}

.dies-hispanic-latin {
  display: block;
  margin: 0.1rem 0 0.3rem;
  font-size: 1.1rem;
  font-weight: 400;
  color: var(--va-c-text-light);
}

.dies-second {
  display: block;
  margin: 0.1rem 0 0.3rem;
  font-size: 1.05rem;
  font-weight: 400;
  color: var(--va-c-text-light);
}

// 叙利亚语：从右往左排，但整行仍靠左对齐，和上下的中文、英文对齐；字体用系统里有的叙利亚文字体
.dies-syr {
  font-style: normal;
  text-align: left;
  unicode-bidi: isolate;
  // 先用网站自带的东叙利亚体子集（见文件末尾的 @font-face），没加载到时再用系统字体
  font-family: 'Dies Syriac Eastern', 'Noto Sans Syriac Eastern', 'Noto Sans Syriac', 'Segoe UI Historic', 'Estrangelo Edessa', serif;
  // 叙利亚文字形比汉字、拉丁字母小得多，放大到看起来差不多高
  font-size: 1.45rem;
  line-height: 1.5;
}

.dies-cycle .dies-second {
  margin: 0;
  font-size: 0.95rem;
}

.dies-cycle .dies-syr {
  font-size: 1.3rem;
  line-height: 1.7;
}

// 地方纪念：比其他条目再小一号、颜色淡一些
.dies-celebrations .dies-local {
  font-size: 1.05rem;
  color: var(--va-c-text-light);
}

.dies-readings {
  margin-top: 0.6rem;
  font-size: 1rem;

  p {
    margin: 0.15rem 0;
  }
}

.dies-readings-head {
  font-size: 1.05rem;
  font-weight: 700;
  color: var(--va-c-text-light);
}

// 加色丁礼 / 东叙利亚礼的切换按钮，放在框标题行右侧
.dies-row-switch {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 0.4rem;
  margin-left: auto;

  button {
    padding: 0.1rem 0.8rem;
    border-radius: 999px;
    border: 1px solid var(--va-c-divider);
    color: var(--va-c-text-light);
    background: transparent;
    font-size: 0.9rem;
    cursor: pointer;
    transition: all var(--va-transition-duration, 0.2s);

    &:hover,
    &.is-current {
      color: white;
      background: var(--va-c-primary);
      border-color: var(--va-c-primary);
    }
  }
}

// 月历里加色丁礼 / 东叙利亚礼的二级选择
.dies-sub-rites button {
  font-size: 0.82rem;
  padding: 0.1rem 0.7rem;
}

.dies-reading {
  margin-top: 0.35rem;
}

.dies-reading-head {
  font-weight: 700;
}

.dies-reading-label {
  display: inline-block;
  min-width: 5.5em;
  color: var(--va-c-text-light);
}

// 说明：可点开，默认收起
.dies-note {
  margin: 0.5rem 0 0;
  font-size: 0.9rem;
  color: var(--va-c-text-light);

  summary {
    cursor: pointer;
  }

  p {
    margin: 0.3rem 0 0;
  }
}

.dies-rank,
.dies-psalter {
  margin-left: 0.5rem;
  font-size: 1rem;
  font-weight: 400;
  color: var(--va-c-text-light);
}

.dies-rank {
  padding: 0 0.45rem;
  border: 1px solid var(--va-c-primary);
  border-radius: 999px;
  color: var(--va-c-primary);
}

.dies-cycle {
  margin: 0.4rem 0 0;
  font-size: 1.05rem;
  color: var(--va-c-text-light);
}

.dies-muted {
  margin: 0.25rem 0;
  font-size: 1.05rem;
  color: var(--va-c-text-light);
}

.dies-latin {
  font-style: italic;
}

.dies-links {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0.25rem 0.75rem;
  margin: 0.75rem 0;
  padding: 0.5rem 0;
  border-top: 1px dashed var(--va-c-divider);
  border-bottom: 1px dashed var(--va-c-divider);
}

.dies-martyrology {
  font-size: 1.15rem;
  line-height: 1.75;

  p {
    margin: 0.3rem 0;
  }
}

.dies-martyrology-head {
  font-size: 1.05rem;
  font-weight: 700;
  color: var(--va-c-text-light);
}
</style>

<style lang="scss">
// 网站自带的叙利亚文字体：Noto Sans Syriac Eastern（SIL OFL 1.1，许可证 public/fonts/syriac/OFL.txt），
// 只含这页用到的叙利亚字母（scripts/dies/build-syriac-font.py 生成，约 6.6 KB）。unicode-range 限定叙利亚文码段，
// 页面上出现叙利亚文时才下载。
@font-face {
  font-family: 'Dies Syriac Eastern';
  src: url('/fonts/syriac/noto-sans-syriac-eastern-dies.woff') format('woff');
  font-display: swap;
  unicode-range: U+0700-074F;
}

// 这页的卡片不要毛玻璃：站点全局给 .yun-card 加了 backdrop-filter 和半透明底，这里改成纯色
html .yun-card:has(.dies),
html.dark .yun-card:has(.dies) {
  backdrop-filter: none !important;
  background: var(--va-c-bg) !important;
}
</style>
