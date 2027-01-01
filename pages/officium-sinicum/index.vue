<script setup lang="ts">
// 圣教日课（/officium-sinicum/）：两排可拖动的模块，上排决定下面经文的顺序，下排放不念的模块。
// 只保存字号（localStorage）；模块排法等一概不保存、不写网址，每次进入都按本机钟点取“早 / 中 / 晚”公念式。
import { useHead } from '@unhead/vue'
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import OsItems from '../../components/officiumSinicum/OsItems.vue'
import { loadOldRiteDay, type OldRiteDay } from '../../features/dies/oldRite'
import { addDays, annualFor, type AnnualMatch, type RiteDay, seasonOf, WEEKDAY_ZH, weekday } from '../../features/officiumSinicum/calendar'
import { type AnnualIndex, type AnnualSection, applyAnnualRules, blockOf, buildRosary, buildVia, dropOutOfSeason, insertBefore, type Item, type LatinData, OfficiumSinicumLoader, splitRosary, type Yaojing } from '../../features/officiumSinicum/data'
import { availableModules, cycle, cycles, defaultState, type Layout, MODULE_NAME, type ModuleId, type ModuleState, move, presetLayout, type Watch, WATCH_ZH, watchOf, WEEKLY_SHORT } from '../../features/officiumSinicum/modules'

const description = '圣教日课：早课、晚课、三钟经、玫瑰经、七日祷文、周年瞻礼经与苦路，按 1962 年礼历与时辰编排，可自行拖动排序。'
useHead({
  title: '圣教日课',
  htmlAttrs: { lang: 'zh-CN' },
  link: [{ rel: 'canonical', href: 'https://clemensdsh.xyz/officium-sinicum/' }],
  meta: [
    { name: 'description', content: description },
    { name: 'robots', content: 'index,follow' },
    { property: 'og:title', content: '圣教日课' },
    { property: 'og:description', content: description },
    { property: 'og:type', content: 'website' },
    { property: 'og:url', content: 'https://clemensdsh.xyz/officium-sinicum/' },
  ],
})

function localDate(): string {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}

const loader = new OfficiumSinicumLoader()
const yaojing = ref<Yaojing>()
const annualIndex = ref<AnnualIndex>()
const annualText = ref<AnnualSection>()
const annualLoading = ref(false)
const message = ref('')
const date = ref(localDate())
const watchNow = ref<Watch>('evening')
const layout = ref<Layout>({ watch: 'evening', active: [], reserve: [] })
const states = reactive<Partial<Record<ModuleId, ModuleState>>>({})
/** 用户拖动或点过：不再是公念式原样 */
const adjusted = ref(false)
const oldRite = ref<OldRiteDay>()
/** 玫瑰经结尾：又圣母经或圣母德叙祷文（书中两可） */
const rosaryEnding = ref<'salve' | 'litany'>('salve')
/** 正文字号：本页唯一保存的设置 */
const FONT_KEY = 'officiumSinicum.font'
const fontScale = ref(1)
watch(fontScale, (value) => {
  try { localStorage.setItem(FONT_KEY, String(value)) } catch {}
})
/** 《周年瞻礼经》：简体 / 繁体原文 */
const annualHans = ref(true)

// 拉中对照：不保存；第一次打开时才取拉丁数据
const parallel = ref(false)
const latin = ref<LatinData>()
async function toggleParallel() {
  parallel.value = !parallel.value
  if (parallel.value && !latin.value) {
    try { latin.value = await loader.latin() }
    catch { parallel.value = false; message.value = '拉丁对照数据加载失败。' }
  }
}
/** 周年瞻礼模块里手动选的篇（不在当日篇目里时） */
const annualPick = ref<number | null>(null)

const season = computed(() => seasonOf(date.value))
/** 当日的 1962 年礼（取到之前为空：周年瞻礼暂按书中日期配） */
const riteDay = computed<RiteDay | undefined>(() => (oldRite.value ? { title: oldRite.value.title, commemorationsZh: oldRite.value.commemorationsZh } : undefined))
const matches = computed(() => annualFor(date.value, riteDay.value))

function applyPreset(w: Watch) {
  watchNow.value = w
  layout.value = presetLayout(w, date.value, riteDay.value)
  for (const id of availableModules(date.value))
    states[id] = defaultState(id, w, date.value)
  annualPick.value = null
  adjusted.value = false
}

onMounted(async () => {
  try {
    const saved = Number(localStorage.getItem(FONT_KEY))
    if (saved)
      fontScale.value = Math.min(1.6, Math.max(0.85, saved))
  }
  catch {}
  applyPreset(watchOf(new Date().getHours()))
  try {
    ;[yaojing.value, annualIndex.value] = await Promise.all([loader.yaojing(), loader.annualIndex()])
  }
  catch (error) {
    message.value = `经文加载失败：${(error as Error).message}`
  }
  loadDay()
})

async function loadDay() {
  oldRite.value = undefined
  const wanted = date.value
  try {
    const day = await loadOldRiteDay(wanted)
    if (wanted === date.value)
      oldRite.value = day
    // 礼历到了以后按它重排公念式（用户还没动过时）
    if (wanted === date.value && !adjusted.value)
      applyPreset(watchNow.value)
  }
  catch {}
}

function goDate(next: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(next))
    return
  date.value = next
  applyPreset(watchNow.value)
  loadDay()
}

// ---- 周年瞻礼：当日篇目 → 数据里的篇号 ----
const annualChoices = computed(() => {
  const index = annualIndex.value?.sections ?? []
  return matches.value
    .map(m => ({ ...m, n: index.find(s => s.title === m.title)?.n }))
    .filter((m): m is typeof m & { n: number } => m.n !== undefined)
})
/** 周年瞻礼当前是当日的第几篇：没点过时默认第一篇；圣诞三台按钟点（0–4 时子时、5–9 时昧爽、其后天明） */
const annualIndexNow = computed(() => {
  const picked = states.annual?.annual ?? -1
  if (picked >= 0)
    return picked
  const titles = annualChoices.value.map(c => c.title)
  if (titles.includes('耶穌聖誕子時瞻禮')) {
    const hour = new Date().getHours()
    const want = hour < 5 ? '耶穌聖誕子時瞻禮' : hour < 10 ? '耶穌聖誕昧爽瞻禮' : '耶穌聖誕瞻天明禮'
    return Math.max(0, titles.indexOf(want))
  }
  return 0
})
/** 手动从“全书”里选的篇不按日期取舍（match 为空），显示全文 */
const annualCurrent = computed<{ n: number, match?: AnnualMatch } | undefined>(() => {
  if (annualPick.value !== null)
    return { n: annualPick.value }
  const choice = annualChoices.value[annualIndexNow.value] ?? annualChoices.value[0]
  return choice ? { n: choice.n, match: choice } : undefined
})
/** 书中小字要求从另一篇移来加念的一段（圣母七苦遇主日） */
const annualInsert = ref<Item[]>([])
const annualItems = computed<Item[]>(() => {
  const text = annualText.value
  if (!text)
    return []
  const match = annualCurrent.value?.match
  if (!match)
    return text.items
  const items = applyAnnualRules(text.items, match)
  return match.insert ? insertBefore(items, match.insert.before, annualInsert.value) : items
})
watch(() => [annualCurrent.value?.n, annualCurrent.value?.match?.insert?.section] as const, async ([n, insertTitle]) => {
  annualText.value = undefined
  annualInsert.value = []
  if (n === undefined)
    return
  annualLoading.value = true
  try {
    const insertN = insertTitle ? annualIndex.value?.sections.find(s => s.title === insertTitle)?.n : undefined
    const [section, extra] = await Promise.all([loader.annual(n), insertN === undefined ? undefined : loader.annual(insertN)])
    if (annualCurrent.value?.n === n) {
      annualText.value = section
      annualInsert.value = extra ? blockOf(extra.items, annualCurrent.value.match?.insert?.heading) : []
    }
  }
  catch (error) {
    message.value = `《周年瞻礼经》加载失败：${(error as Error).message}`
  }
  finally {
    annualLoading.value = false
  }
}, { immediate: true })

function pickAnnual(event: Event) {
  const value = (event.target as HTMLSelectElement).value
  const n = Number(value)
  const today = annualChoices.value.findIndex(c => c.n === n)
  if (today >= 0) {
    annualPick.value = null
    if (states.annual)
      states.annual.annual = today
  }
  else {
    annualPick.value = n
  }
  adjusted.value = true
}

// ---- 模块按钮上的字 ----
const ANGELUS_TIME: Record<Watch, string> = { morning: '日出', noon: '正午', evening: '日没' }
function chipLabel(id: ModuleId): { name: string, sub: string } {
  const s = states[id]
  switch (id) {
    case 'office':
      return { name: s?.office === 'morning' ? '早课' : '晚课', sub: '早晚课' }
    case 'angelus':
      return { name: season.value.paschal ? '圣母喜乐经' : '三钟经', sub: ANGELUS_TIME[watchNow.value] }
    case 'rosary':
      return { name: '玫瑰经', sub: `${s?.mysteries ?? ''}五端` }
    case 'weekly':
      return { name: MODULE_NAME.weekly, sub: WEEKLY_SHORT[s?.weekly ?? 0] }
    case 'annual': {
      const title = annualPick.value !== null
        ? annualIndex.value?.sections[annualPick.value]?.titleHans
        : annualIndex.value?.sections.find(x => x.n === annualCurrent.value?.n)?.titleHans
      return { name: MODULE_NAME.annual, sub: title ?? '本日无专篇' }
    }
    case 'seasonal':
      return { name: MODULE_NAME.seasonal, sub: season.value.ashes ? '圣灰经' : '圣枝经' }
    case 'sixiang':
      return { name: MODULE_NAME.sixiang, sub: '未录入' }
    default:
      return { name: MODULE_NAME[id], sub: '' }
  }
}

function clickChip(id: ModuleId) {
  const s = states[id]
  if (!s || !cycles(id, annualChoices.value.length))
    return
  states[id] = cycle(id === 'annual' ? { ...s, annual: annualIndexNow.value } : s, annualChoices.value.length)
  if (id === 'annual')
    annualPick.value = null
  adjusted.value = true
}

// ---- 拖动（鼠标与触屏共用 pointer 事件；松手时没移动就算点击） ----
const rowEls = reactive<{ active?: HTMLElement, reserve?: HTMLElement }>({})
interface Drag { id: ModuleId, x0: number, y0: number, x: number, y: number, moved: boolean, row: 'active' | 'reserve', index: number }
const drag = ref<Drag | null>(null)

const shown = computed<Layout>(() => {
  const d = drag.value
  return d?.moved ? move(layout.value, d.id, d.row, d.index) : layout.value
})

function rowOf(id: ModuleId): 'active' | 'reserve' {
  return layout.value.active.includes(id) ? 'active' : 'reserve'
}

function onPointerDown(event: PointerEvent, id: ModuleId) {
  if (event.button !== 0)
    return
  const row = rowOf(id)
  drag.value = { id, x0: event.clientX, y0: event.clientY, x: event.clientX, y: event.clientY, moved: false, row, index: layout.value[row].indexOf(id) }
  window.addEventListener('pointermove', onPointerMove)
  window.addEventListener('pointerup', onPointerUp)
  window.addEventListener('pointercancel', onPointerCancel)
}

function dropTarget(x: number, y: number, id: ModuleId): { row: 'active' | 'reserve', index: number } {
  const rows: ('active' | 'reserve')[] = ['active', 'reserve']
  // the row under the pointer, else the nearer one
  let row: 'active' | 'reserve' = 'active'
  let best = Infinity
  for (const r of rows) {
    const rect = rowEls[r]?.getBoundingClientRect()
    if (!rect)
      continue
    const distance = y < rect.top ? rect.top - y : y > rect.bottom ? y - rect.bottom : 0
    if (distance < best) {
      best = distance
      row = r
    }
  }
  const chips = [...(rowEls[row]?.querySelectorAll<HTMLElement>('[data-chip]') ?? [])].filter(el => el.dataset.chip !== id)
  let index = 0
  for (const el of chips) {
    const rect = el.getBoundingClientRect()
    const before = rect.bottom < y || (rect.top <= y && y <= rect.bottom && rect.left + rect.width / 2 < x)
    if (before)
      index++
  }
  return { row, index }
}

function onPointerMove(event: PointerEvent) {
  const d = drag.value
  if (!d)
    return
  d.x = event.clientX
  d.y = event.clientY
  if (!d.moved && Math.hypot(d.x - d.x0, d.y - d.y0) > 6)
    d.moved = true
  if (d.moved) {
    event.preventDefault()
    Object.assign(d, dropTarget(d.x, d.y, d.id))
  }
}

function endDrag() {
  window.removeEventListener('pointermove', onPointerMove)
  window.removeEventListener('pointerup', onPointerUp)
  window.removeEventListener('pointercancel', onPointerCancel)
}

function onPointerUp() {
  const d = drag.value
  endDrag()
  drag.value = null
  if (!d)
    return
  if (d.moved) {
    const next = move(layout.value, d.id, d.row, d.index)
    if (next.active.join() !== layout.value.active.join() || next.reserve.join() !== layout.value.reserve.join()) {
      layout.value = next
      adjusted.value = true
    }
  }
  else {
    clickChip(d.id)
  }
}

function onPointerCancel() {
  endDrag()
  drag.value = null
}

onBeforeUnmount(endDrag)

/** 键盘：左右键在本排内移动，上下键移到另一排 */
function onKey(event: KeyboardEvent, id: ModuleId) {
  const row = rowOf(id)
  const at = layout.value[row].indexOf(id)
  let next: Layout | undefined
  if (event.key === 'ArrowLeft')
    next = move(layout.value, id, row, at - 1)
  else if (event.key === 'ArrowRight')
    next = move(layout.value, id, row, at + 1)
  else if (event.key === 'ArrowUp' && row === 'reserve')
    next = move(layout.value, id, 'active', layout.value.active.length)
  else if (event.key === 'ArrowDown' && row === 'active')
    next = move(layout.value, id, 'reserve', 0)
  else if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault()
    clickChip(id)
    return
  }
  if (next) {
    event.preventDefault()
    layout.value = next
    adjusted.value = true
    requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-chip="${id}"]`)?.focus())
  }
}

// ---- 各模块的经文 ----
const rosary = computed(() => (yaojing.value ? splitRosary(yaojing.value.rosary) : undefined))

interface Block { id: ModuleId, title: string, subtitle?: string, items: Item[], note?: string, supNote?: string, leadTitle?: string }
const blocks = computed<Block[]>(() => {
  const y = yaojing.value
  if (!y)
    return []
  return layout.value.active.map((id): Block => {
    const s = states[id]
    switch (id) {
      case 'office': {
        const morning = s?.office === 'morning'
        const title = morning ? '早课' : '晚课'
        // 书中“早课”“晚课”大标题与模块标题重复，不再显示
        const items = (morning ? dropOutOfSeason(y.morning, season.value.paschal) : y.evening)
          .filter(it => !(it.k === 'h1' && it.runs.map(r => r[1]).join('').trim() === title))
        return {
          id,
          title,
          subtitle: morning ? undefined : '每晚将睡时拜天主',
          items,
          note: morning
            ? `早课里含三钟经（日出）。${season.value.paschal ? '复活时节：书中三钟经处改念圣母喜乐经。' : '书中三钟经后印有圣母喜乐经，复活时节念，此处不显示。'}`
            : '副题取自《圣教日课》晚课题下注。',
          supNote: morning ? '圣母经据本书补入' : '原书只印标题，经文据本书早课补入',
        }
      }
      case 'angelus':
        return { id, title: season.value.paschal ? '圣母喜乐经' : '三钟经', subtitle: `${ANGELUS_TIME[watchNow.value]}`, items: (season.value.paschal ? y.reginaCaeli : y.angelus).slice(1), note: season.value.paschal ? '复活时节当念（书中注）。' : '日出、正午、日没三时诵（书中注）；每次三组启应连念。', supNote: '圣母经据本书补入', leadTitle: season.value.paschal ? '圣母喜乐经' : '三钟经' }
      case 'rosary': {
        const set = rosary.value?.sets.find(g => g.title.includes(s?.mysteries ?? '')) ?? rosary.value?.sets[0]
        // 呼吁法蒂玛圣母诵：书中注“每瞻礼七……虔诵此经”，只在瞻礼七显示（buildRosary 里处理）
        const saturday = weekday(date.value) === 6
        return {
          id,
          title: '玫瑰经',
          subtitle: set?.title.replace(/[【】]/g, ''),
          items: set ? buildRosary(y, set, rosaryEnding.value, saturday) : [],
          note: `开头两段说明录自《要经汇集》另一印本（第 151–152 页），横排本无。点上方按钮换端。${saturday ? '' : '附诵中的“呼吁法蒂玛圣母诵”书中注每瞻礼七诵，今日不显示。'}`,
          supNote: '据上方念法说明与《圣教日课》各端末注补入',
        }
      }
      case 'weekly': {
        const group = y.weekly[s?.weekly ?? 0]
        return { id, title: MODULE_NAME.weekly, subtitle: group?.title.replace(/[【】]/g, ' ').trim(), items: group?.items ?? [], supNote: '原书只印经名，经文据本书补入' }
      }
      case 'annual':
        return { id, title: MODULE_NAME.annual, subtitle: annualText.value ? (annualHans.value ? annualText.value.titleHans : annualText.value.title) : undefined, items: annualItems.value, note: annualCurrent.value?.match?.note }
      case 'via':
        return { id, title: '苦路', subtitle: '圣路善工', items: buildVia(y), supNote: '原书此处省略或只印经名，经文据本书别处补入' }
      case 'seasonal':
        return { id, title: MODULE_NAME.seasonal, items: [...(season.value.ashes ? y.ashes : []), ...(season.value.palms ? y.palms : [])] }
      case 'sixiang':
        return { id, title: '四样经', items: [], note: '《四样经》（谢天主经、炼灵通功经、已亡日课、助善终经）只有扫描本，尚未录入。' }
    }
  })
})
</script>

<template>
  <main class="os-page" :style="parallel ? { '--os-width': '80rem' } : undefined">
    <header class="os-page-header">
      <p class="os-eyebrow">Officium Sinicum</p>
      <h1>圣教日课</h1>
      <p class="os-subtitle">早晚课据《要经汇集》，周年瞻礼据《周年瞻礼经》（1948）；瞻礼单按 1962 年</p>
    </header>

    <section class="os-tools no-print" aria-label="日期与模块">
      <div class="os-row">
        <button class="os-icon-button" type="button" aria-label="上一天" title="上一天" @click="goDate(addDays(date, -1))">
          <span class="i-ri-arrow-left-s-line" aria-hidden="true" />
        </button>
        <label class="os-date-field">
          <span>日期</span>
          <input :value="date" type="date" @change="goDate(($event.target as HTMLInputElement).value)">
        </label>
        <button class="os-icon-button" type="button" aria-label="下一天" title="下一天" @click="goDate(addDays(date, 1))">
          <span class="i-ri-arrow-right-s-line" aria-hidden="true" />
        </button>
        <button class="os-command" type="button" @click="goDate(localDate())">返回今天</button>
        <label class="os-font-control">
          <span>字号</span>
          <input v-model.number="fontScale" type="range" min="0.85" max="1.6" step="0.05" aria-label="正文字号">
        </label>
        <button class="os-command os-parallel-toggle" type="button" :aria-pressed="parallel" :class="{ 'is-on': parallel }" title="左拉丁右中文；已有确定拉丁原文的经文才有对照" @click="toggleParallel">
          拉中对照
        </button>
      </div>

      <div class="os-row os-presets" role="group" aria-label="公念式">
        <span class="os-label">公念式</span>
        <button v-for="w in (['morning', 'noon', 'evening'] as Watch[])" :key="w" type="button" :class="{ 'is-current': watchNow === w && !adjusted }" @click="applyPreset(w)">
          {{ WATCH_ZH[w] }}
        </button>
        <span class="os-state">{{ adjusted ? '已自行调整' : `当前为${WATCH_ZH[watchNow]}的公念式` }}</span>
      </div>

      <div class="os-rows">
        <div class="os-row-label">诵念</div>
        <div :ref="el => (rowEls.active = el as HTMLElement)" class="os-chip-row is-active" aria-label="诵念的模块（按此顺序）">
          <button
            v-for="id in shown.active"
            :key="id"
            type="button"
            :data-chip="id"
            :class="['os-chip', { 'is-dragging': drag?.moved && drag.id === id, 'can-cycle': cycles(id, annualChoices.length) }]"
            :title="cycles(id, annualChoices.length) ? '点击切换内容；拖动或方向键排序' : '拖动或方向键排序'"
            @pointerdown="onPointerDown($event, id)"
            @keydown="onKey($event, id)"
          >
            <strong>{{ chipLabel(id).name }}</strong><small v-if="chipLabel(id).sub">{{ chipLabel(id).sub }}</small>
          </button>
          <span v-if="!shown.active.length" class="os-empty">把下排的模块拖到这里</span>
        </div>
        <div class="os-row-label">不念</div>
        <div :ref="el => (rowEls.reserve = el as HTMLElement)" class="os-chip-row is-reserve" aria-label="不念的模块">
          <button
            v-for="id in shown.reserve"
            :key="id"
            type="button"
            :data-chip="id"
            :class="['os-chip', { 'is-dragging': drag?.moved && drag.id === id, 'can-cycle': cycles(id, annualChoices.length) }]"
            :title="cycles(id, annualChoices.length) ? '点击切换内容；拖动或方向键排序' : '拖动或方向键排序'"
            @pointerdown="onPointerDown($event, id)"
            @keydown="onKey($event, id)"
          >
            <strong>{{ chipLabel(id).name }}</strong><small v-if="chipLabel(id).sub">{{ chipLabel(id).sub }}</small>
          </button>
          <span v-if="!shown.reserve.length" class="os-empty">拖到这里就不念</span>
        </div>
      </div>
      <p class="os-hint">拖动排序，下排不念；点按可切换内容。</p>
    </section>

    <div v-if="drag?.moved" class="os-ghost" :style="{ left: `${drag.x}px`, top: `${drag.y}px` }" aria-hidden="true">
      {{ chipLabel(drag.id).name }}
    </div>

    <section v-if="message" class="os-status is-error" role="alert">{{ message }}</section>
    <section v-else-if="!yaojing" class="os-status" role="status">正在加载经文……</section>

    <article v-if="yaojing" class="os-office" :style="{ '--os-font-scale': fontScale }">
      <header class="os-office-header">
        <p class="os-date">{{ date }} · {{ WEEKDAY_ZH[weekday(date)] }}</p>
        <h2 v-if="oldRite?.titleZh">{{ oldRite.titleZh }}<small v-if="oldRite.classLabel">{{ oldRite.classLabel }}</small></h2>
        <p v-if="oldRite?.title" class="os-latin" lang="la">{{ oldRite.title }}</p>
      </header>

      <p v-if="!blocks.length" class="os-status">上排没有模块。把下排的模块拖上去，或点“公念式”恢复。</p>

      <section v-for="block in blocks" :key="block.id" class="os-block">
        <h2 class="os-block-title">
          {{ block.title }}<small v-if="block.subtitle">{{ block.subtitle }}</small>
        </h2>
        <div v-if="block.id === 'annual'" class="os-row os-annual-tools no-print">
          <label class="os-display-control">
            <span>篇目</span>
            <select :value="annualCurrent?.n ?? ''" @change="pickAnnual">
              <option v-if="!annualCurrent" value="" disabled>本日书中无专篇，可另选</option>
              <optgroup v-if="annualChoices.length" label="本日">
                <option v-for="c in annualChoices" :key="`t${c.n}`" :value="c.n">{{ annualIndex?.sections[c.n]?.titleHans }}</option>
              </optgroup>
              <optgroup label="全书">
                <option v-for="sec in annualIndex?.sections ?? []" :key="sec.n" :value="sec.n">{{ sec.titleHans }}</option>
              </optgroup>
            </select>
          </label>
          <label class="os-toggle">
            <input v-model="annualHans" type="checkbox">
            <span>简体（取消为原书繁体）</span>
          </label>
        </div>
        <div v-if="block.id === 'rosary'" class="os-row os-annual-tools no-print">
          <label class="os-display-control">
            <span>结尾</span>
            <select v-model="rosaryEnding">
              <option value="salve">又圣母经</option>
              <option value="litany">圣母德叙祷文</option>
            </select>
          </label>
        </div>
        <p v-if="block.note" class="os-block-note">{{ block.note }}</p>
        <p v-if="block.id === 'annual' && annualLoading" class="os-status" role="status">正在加载……</p>
        <OsItems :items="block.items" :hans="block.id === 'annual' && annualHans" :sup-note="block.supNote" :parallel="parallel && !!latin" :latin="latin" :lead-title="block.leadTitle" />
      </section>
    </article>

    <aside class="os-notes no-print" aria-labelledby="os-help-title">
      <details>
        <summary id="os-help-title">来源与页面说明</summary>
        <div>
          <p>早课、晚课、三钟经、圣母喜乐经、七日祷文（书中“主日经瞻礼祷文”）、玫瑰经、苦路（“圣路善工”）、圣灰经与圣枝经：取自《要经汇集》横排简体本的文字层，照录原文，只改了一处转换错误（“圣雅各布布伯”改作“圣雅各伯”）。原书只印标题、经文见书中别处的（晚课的天主十诫、七日祷文里的圣三光荣颂），据本书别处补入，并在段前注明。</p>
          <p>周年瞻礼：取自站内《週年瞻禮經》（上海土山湾，1948）录文，可看简体或原书繁体。各篇配在哪天，按 1962 年礼历（与瞻礼单同一引擎）的当日瞻礼，移期、主日压过瞻礼都随礼历；本日只作纪念的列为次选。1962 年普世礼历里没有的（中国地方瞻礼、若瑟主保等已取消的）按书中目录的日期；“诸宠中保中华圣母”书中未注日期，配五月三十一日（1941 年所定）。“诸圣宗徒”篇末各宗徒祝文按当日只留一篇。每主日另有“主日经”。</p>
          <p>公念式：早——早课（早课本身含三钟经），念期内接圣灰经或圣枝经，当日有瞻礼经时接周年瞻礼；中——正午三钟经、七日祷文、玫瑰经，四旬期瞻礼六与罢工瞻礼加苦路（《圣路善工》小引：“凡遇罢工瞻礼之日、并严斋内瞻礼六日……均当念苦路经”；罢工瞻礼按 1924 年中国主教会议所定：圣诞、三王来朝、大圣若瑟、耶稣升天、圣母升天、诸圣、圣母无原罪始胎）；晚——日没三钟经、晚课。早晚课内部照书，不增减（书中：“凡在圣堂内、公诵早晚课、应诵上列各经、不准擅加他经”）。模块之间的先后书中没有规定，以上只是默认排法，可自行拖动。</p>
          <p>玫瑰经的星期分配照《要经汇集》（另一印本“谨按”）：瞻礼二、七念欢喜，瞻礼五念光明，瞻礼三、六念痛苦，瞻礼四与主日念荣福；可点按钮换端。念法照该本“如何诵念玫瑰经？”：起经（划十字、信经、天主经、圣母经三遍、圣三光荣颂），每端献、求之后念天主经一遍、圣母经十遍、圣三光荣颂一遍，圣三光荣颂后加念短诵（横排本“念玫瑰经时、圣三光荣颂后加念”一篇），最后又圣母经或圣母德叙祷文，划十字结束。书中玫瑰经后所印诸篇列在“附诵”。</p>
          <p>七日祷文的瞻礼六：四旬期内念“思念耶稣苦难”，其余时候念“虔敬耶稣圣心”（书中如此分篇）。复活时节（复活主日至圣神降临后瞻礼七）三钟经改念圣母喜乐经。</p>
          <p>本页只记住字号，其他设置一概不保存，每次进入都按本机钟点（4–10 时早，11–14 时中，其余为晚）恢复公念式。</p>
        </div>
      </details>
    </aside>
  </main>
</template>

<style scoped>
.os-page {
  --os-red: #b3261e;
  --os-heading: #6d3530;
  --os-name: #1b6fd1;
  width: min(100%, var(--os-width, 64rem));
  margin-inline: auto;
  padding: 1rem clamp(0.75rem, 3vw, 2rem) 3rem;
  background: var(--va-c-bg-opacity, var(--va-c-bg));
  color: var(--va-c-text);
}

.os-page-header {
  margin-bottom: 1.25rem;
  text-align: center;
}

.os-eyebrow,
.os-subtitle {
  margin: 0.2rem 0;
  color: var(--va-c-text-light);
}

.os-eyebrow {
  font-size: 0.78rem;
  font-weight: 700;
  text-transform: uppercase;
}

.os-page-header h1 {
  margin: 0.25rem 0;
  font-size: clamp(1.7rem, 4vw, 2.35rem);
  line-height: 1.2;
  letter-spacing: 0.08em;
}

.os-tools {
  margin-bottom: 1.5rem;
  padding-block: 0.8rem;
  border-block: 1px solid var(--va-c-divider);
  font-family: var(--va-font-sans, system-ui, sans-serif);
  font-size: 0.82rem;
}

.os-row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.55rem;
  align-items: center;
  justify-content: center;
}

.os-presets {
  margin-top: 0.7rem;
}

.os-label,
.os-row-label {
  color: var(--os-heading);
  font-weight: 700;
}

.os-state {
  color: var(--va-c-text-light);
}

.os-date-field,
.os-toggle,
.os-display-control {
  display: inline-flex;
  gap: 0.4rem;
  align-items: center;
}

.os-date-field input,
.os-display-control select {
  min-height: 2.5rem;
  min-width: 0;
  max-width: 100%;
  padding-inline: 0.55rem;
  border: 1px solid var(--va-c-divider);
  border-radius: 4px;
  background: var(--va-c-bg);
  color: var(--va-c-text);
}

.os-icon-button,
.os-command,
.os-presets button {
  min-height: 2.5rem;
  border: 1px solid var(--va-c-divider);
  border-radius: 4px;
  background: var(--va-c-bg);
  color: var(--va-c-text);
  cursor: pointer;
}

.os-icon-button {
  display: inline-grid;
  width: 2.5rem;
  padding: 0;
  place-items: center;
  font-size: 1.1rem;
}

.os-command {
  padding-inline: 0.75rem;
}

.os-command.is-on {
  border-color: var(--os-red);
  background: color-mix(in srgb, var(--os-red) 12%, var(--va-c-bg));
  color: var(--os-red);
  font-weight: 700;
}

.os-presets button {
  min-width: 2.5rem;
}

.os-presets button.is-current {
  border-color: var(--os-red);
  background: color-mix(in srgb, var(--os-red) 12%, var(--va-c-bg));
  color: var(--os-red);
  font-weight: 700;
}

.os-rows {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: 0.5rem 0.6rem;
  align-items: center;
  margin-top: 0.9rem;
}

.os-chip-row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
  min-height: 3.4rem;
  padding: 0.4rem;
  border: 1px dashed var(--va-c-divider);
  border-radius: 6px;
}

.os-chip-row.is-active {
  border-style: solid;
  border-color: color-mix(in srgb, var(--os-red) 45%, var(--va-c-divider));
  background: color-mix(in srgb, var(--os-red) 4%, var(--va-c-bg));
}

.os-chip {
  display: inline-flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-width: 4.8rem;
  min-height: 2.6rem;
  padding: 0.3rem 0.7rem;
  border: 1px solid var(--va-c-divider);
  border-radius: 6px;
  background: var(--va-c-bg);
  color: var(--va-c-text);
  cursor: grab;
  touch-action: none;
  user-select: none;
}

.os-chip strong {
  font-size: 0.92rem;
}

.os-chip small {
  color: var(--va-c-text-light);
  font-size: 0.72rem;
  line-height: 1.2;
}

.os-chip-row.is-active .os-chip {
  border-color: var(--os-red);
}

.os-chip.can-cycle strong::after {
  content: ' ⇄';
  color: var(--va-c-text-light);
  font-size: 0.7em;
}

.os-chip.is-dragging {
  opacity: 0.35;
  border-style: dashed;
}

.os-chip:focus-visible,
.os-page button:focus-visible,
.os-page input:focus-visible,
.os-page select:focus-visible,
.os-page summary:focus-visible {
  outline: 3px solid var(--va-c-primary);
  outline-offset: 2px;
}

.os-empty {
  align-self: center;
  color: var(--va-c-text-light);
}

.os-hint {
  margin: 0.6rem 0 0;
  color: var(--va-c-text-light);
  font-size: 0.76rem;
  text-align: center;
}

.os-ghost {
  position: fixed;
  z-index: 50;
  padding: 0.4rem 0.8rem;
  border: 1px solid var(--os-red);
  border-radius: 6px;
  background: var(--va-c-bg);
  box-shadow: 0 4px 14px rgb(0 0 0 / 18%);
  color: var(--os-red);
  font-family: var(--va-font-sans, system-ui, sans-serif);
  font-size: 0.9rem;
  font-weight: 700;
  pointer-events: none;
  transform: translate(-50%, -120%);
}

.os-status {
  max-width: 46rem;
  margin: 1rem auto;
  padding: 0.75rem 1rem;
  border-left: 3px solid var(--va-c-primary);
  background: color-mix(in srgb, var(--va-c-primary) 8%, transparent);
  font-family: var(--va-font-sans, system-ui, sans-serif);
  font-size: 0.85rem;
}

.os-status.is-error {
  border-color: var(--os-red);
  background: color-mix(in srgb, var(--os-red) 8%, transparent);
}

.os-office {
  --os-font-scale: 1;
  max-width: 46rem;
  margin-inline: auto;
  font-size: calc(1.06rem * var(--os-font-scale));
}

.os-font-control {
  display: inline-flex;
  gap: 0.4rem;
  align-items: center;
}

.os-font-control input {
  width: 7.5rem;
}

.os-office-header {
  margin: 0 auto 1.25rem;
  padding: 1rem 0 0.9rem;
  border-block: 1px solid var(--va-c-divider);
  text-align: center;
}

.os-office-header h2 {
  margin: 0.25rem 0;
  font-size: 1.3rem;
}

.os-office-header h2 small {
  margin-left: 0.6em;
  color: var(--va-c-text-light);
  font-size: 0.7em;
  font-weight: 400;
}

.os-date,
.os-latin {
  margin: 0.2rem 0;
  color: var(--va-c-text-light);
  font-family: var(--va-font-sans, system-ui, sans-serif);
  font-size: 0.82rem;
}

.os-latin {
  font-family: Georgia, 'Times New Roman', serif;
  font-style: italic;
}

.os-block {
  margin-top: 2rem;
  padding-top: 0.8rem;
  border-top: 1px solid var(--va-c-divider);
}

.os-block:first-of-type {
  margin-top: 0;
  border-top: 0;
}

.os-block-title {
  margin: 0.4rem 0 0.6rem;
  color: var(--os-red);
  font-size: 1.25rem;
  text-align: center;
  letter-spacing: 0.1em;
}

.os-block-title small {
  display: block;
  margin-top: 0.15rem;
  color: var(--va-c-text-light);
  font-size: 0.68em;
  font-weight: 400;
  letter-spacing: 0.04em;
}

.os-block-note {
  margin: 0.3rem 0 0.8rem;
  padding: 0.45rem 0.7rem;
  border-left: 3px solid var(--os-red);
  background: color-mix(in srgb, var(--os-red) 5%, var(--va-c-bg));
  font-family: var(--va-font-sans, system-ui, sans-serif);
  font-size: 0.8rem;
  line-height: 1.6;
}

.os-annual-tools {
  margin-bottom: 0.6rem;
  font-family: var(--va-font-sans, system-ui, sans-serif);
  font-size: 0.82rem;
}

.os-notes {
  max-width: 46rem;
  margin: 2rem auto 0;
  color: var(--va-c-text-light);
  font-family: var(--va-font-sans, system-ui, sans-serif);
  font-size: 0.8rem;
}

.os-notes details {
  padding-block: 0.8rem;
  border-block: 1px solid var(--va-c-divider);
}

.os-notes summary {
  cursor: pointer;
  font-weight: 700;
}

html.dark .os-page {
  --os-red: #ee9d97;
  --os-heading: #f0b3ad;
  --os-name: #7dbbff;
}

:global(body:has(.os-page) .yun-aside),
:global(body:has(.os-page) .toc-btn) {
  display: none !important;
}

@media (max-width: 760px) {
  .os-page {
    overflow-x: clip;
  }

  .os-date-field {
    order: -1;
    width: 100%;
    justify-content: center;
  }

  .os-rows {
    grid-template-columns: 1fr;
  }
}

@media print {
  :global(.yun-nav),
  :global(.sidebar),
  :global(.footer),
  .no-print {
    display: none !important;
  }

  .os-page {
    width: auto;
    margin: 0;
    padding: 0;
    color: #111;
  }
}
</style>

<route lang="yaml">
meta:
  frontmatter:
    toc: false
    aside: false
</route>
