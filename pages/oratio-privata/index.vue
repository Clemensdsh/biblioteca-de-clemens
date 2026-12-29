<script setup lang="ts">
// 私人晨晚祷：版式、工具栏与可调项照时辰礼仪页（pages/liturgia-horarum/index.vue、components/liturgiaHorarum/LhHour.vue）。
// 组装逻辑与数据见 features/oratioPrivata/；说明见 docs/status/oratio-privata.md。
import { useHead } from '@unhead/vue'
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { BrowserLhClient, isValidEngineDate } from '../../features/liturgiaHorarum/engine/browser/client'
import { addCivilDays } from '../../features/liturgiaHorarum/engine/calendar/calendar'
import { formatZh, type ZhLine } from '../../features/liturgiaHorarum/zhFormat'
import { ProperLoader } from '../../features/missale/proper'
import { ReadingLoader } from '../../features/missale/readings'
import type { AlignedGroup } from '../../features/liturgiaHorarum/align'
import { alignedGroups, buildEvening, buildMorning, type Block, type Office, type PrayerOptions } from '../../features/oratioPrivata/plan'

useHead({
  title: '私人晨晚祷',
  htmlAttrs: { lang: 'zh-CN' },
  meta: [{ name: 'robots', content: 'noindex' }],
})

type Display = 'latin' | 'chinese' | 'parallel'
type Hora = 'laudes' | 'vesperae'
const TABS: Array<{ slug: Hora, la: string, zh: string }> = [
  { slug: 'laudes', la: 'Laudes', zh: '晨祷' },
  { slug: 'vesperae', la: 'Vesperæ', zh: '晚祷' },
]
const KEY = 'oratioPrivata.'

const sources = { lh: new BrowserLhClient(), proper: new ProperLoader(), readings: new ReadingLoader() }

function localDate(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

const date = ref(localDate())
const hora = ref<Hora>(new Date().getHours() < 15 ? 'laudes' : 'vesperae')
const display = ref<Display>('parallel')
const fontScale = ref(1)
const zhFontScale = ref(1)
const columnWidth = ref(50)
const names = reactive<Required<PrayerOptions>>({
  popeZh: '良十四世',
  popeLa: 'Leóne',
  bishopZh: '',
  bishopLa: '',
})
const office = ref<Office | null>(null)
const loading = ref(true)
const message = ref('')
let ready = false
let ticket = 0

/** 本页的设置；没存过时沿用时辰礼仪页的字号、栏宽与显示方式 */
function stored(key: string, lhKey?: string): string | null {
  return localStorage.getItem(KEY + key) ?? (lhKey ? localStorage.getItem(`liturgiaHorarum.${lhKey}`) : null)
}
const clamp = (v: number, lo: number, hi: number, d: number) => Number.isFinite(v) && v > 0 ? Math.min(hi, Math.max(lo, v)) : d

onMounted(() => {
  const q = new URLSearchParams(location.search)
  const qd = q.get('date')
  if (qd && isValidEngineDate(qd))
    date.value = qd
  const qh = q.get('hora')
  if (qh === 'laudes' || qh === 'vesperae')
    hora.value = qh
  try {
    fontScale.value = clamp(Number(stored('font', 'font')), 0.9, 1.35, 1)
    zhFontScale.value = clamp(Number(stored('zhFont', 'zhFont')), 0.9, 1.35, 1)
    columnWidth.value = clamp(Number(stored('columnWidth', 'columnWidth')), 35, 65, 50)
    const d = stored('display', 'display')
    if (d === 'latin' || d === 'chinese' || d === 'parallel')
      display.value = d
    Object.assign(names, JSON.parse(localStorage.getItem(`${KEY}names`) ?? '{}'))
  }
  catch {}
  ready = true
  load()
})

watch([fontScale, zhFontScale, columnWidth, display], () => {
  if (!ready)
    return
  try {
    localStorage.setItem(`${KEY}font`, String(fontScale.value))
    localStorage.setItem(`${KEY}zhFont`, String(zhFontScale.value))
    localStorage.setItem(`${KEY}columnWidth`, String(columnWidth.value))
    localStorage.setItem(`${KEY}display`, display.value)
  }
  catch {}
})
watch(names, () => {
  if (!ready)
    return
  try {
    localStorage.setItem(`${KEY}names`, JSON.stringify({ ...names }))
  }
  catch {}
  load()
}, { deep: true })
watch([date, hora], () => {
  if (!ready)
    return
  const q = new URLSearchParams(location.search)
  q.set('date', date.value)
  q.set('hora', hora.value)
  history.replaceState(null, '', `${location.pathname}?${q}`)
  load()
})

async function load() {
  const mine = ++ticket
  loading.value = true
  message.value = ''
  try {
    const opts: PrayerOptions = { ...names }
    const result = hora.value === 'laudes'
      ? await buildMorning(date.value, opts, sources)
      : await buildEvening(date.value, opts, sources)
    if (mine === ticket)
      office.value = result
  }
  catch (e) {
    if (mine === ticket)
      message.value = `加载失败：${(e as Error).message}`
  }
  finally {
    if (mine === ticket)
      loading.value = false
  }
}

function goDate(next: string) {
  if (isValidEngineDate(next))
    date.value = next
}
const atFirst = computed(() => date.value <= '1900-01-01')
const atLast = computed(() => date.value >= '2199-12-31')
const hourInfo = computed(() => TABS.find(t => t.slug === hora.value)!)

/** 底部切换：晨祷 ↔ 晚祷，晚祷之后是次日晨祷 */
const prevStep = computed(() => hora.value === 'vesperae'
  ? { date: date.value, hora: 'laudes' as Hora }
  : { date: addCivilDays(date.value, -1), hora: 'vesperae' as Hora })
const nextStep = computed(() => hora.value === 'laudes'
  ? { date: date.value, hora: 'vesperae' as Hora }
  : { date: addCivilDays(date.value, 1), hora: 'laudes' as Hora })
function step(s: { date: string, hora: Hora }) {
  if (!isValidEngineDate(s.date))
    return
  date.value = s.date
  hora.value = s.hora
  window.scrollTo({ top: 0 })
}
const stepLabel = (s: { date: string, hora: Hora }) => {
  const t = TABS.find(x => x.slug === s.hora)!
  return `${s.date.slice(5).replace('-', '/')} ${t.la}${display.value !== 'latin' ? ` · ${t.zh}` : ''}`
}

/** 把句子按要突出的人名切开 */
function hlParts(text: string, name?: string): Array<{ t: string, hl: boolean }> {
  const i = name ? text.lastIndexOf(name) : -1
  if (!name || i < 0)
    return [{ t: text, hl: false }]
  return [{ t: text.slice(0, i), hl: false }, { t: name, hl: true }, { t: text.slice(i + name.length), hl: false }].filter(s => s.t)
}

const groupCache = new WeakMap<object, AlignedGroup[] | null>()
function groupsOf(c: TextBlock): AlignedGroup[] | null {
  if (!groupCache.has(c))
    groupCache.set(c, alignedGroups(c))
  return groupCache.get(c) ?? null
}
/** 中文半节：前一行以 ※ † 结尾时缩进（同 LhHour） */
const zhContinues = (lines: string[], i: number) => i > 0 && /[※†*＋]\s*$/.test(lines[i - 1])

type TextBlock = Extract<Block, { kind: 'text' }>
/** 一个块里要显示的文字段：普通块就是它自己，可展开的块是其中各段 */
function textsOf(b: Block): TextBlock[] {
  if (b.kind === 'text')
    return [b]
  if (b.kind === 'fold')
    return b.blocks.filter((c): c is TextBlock => c.kind === 'text')
  return []
}

/** 中文分行：引擎行照时辰礼仪页（zhFormat：标题、出处、领/答标签）；忏悔词去掉“主祭/信友/全体”（同 LhHour）；弥撒读经的“恭读……”行作标题 */
function zhLines(c: TextBlock): ZhLine[] {
  if (c.key) {
    const text = /^FIX:CONF/.test(c.key)
      ? c.zh!.split('\n').map(line => line.replace(/^(?:主祭|信友|全体|众|会众)[：:]\s*/, '')).join('\n')
      : c.zh!
    return formatZh(c.key, text, c.laHtml ?? '')
  }
  return c.zh!.split('\n').filter(l => l.trim()).map((line, i): ZhLine =>
    i === 0 && /^(?:恭读|恭讀|选读|選讀|续读)/.test(line) ? { cls: 'title', text: line } : { cls: 'body', text: line })
}

/** 一段文字的分行：行末是 * † ※ 的是半节的前半，下一行缩进；拉丁行中间的“ * ”在此断开。没有这些标记的是散文段落。 */
interface Lines { verse: boolean, lines: Array<{ t: string, cont: boolean }> }
const MARK = /[*†※]$/
function layout(text: string | undefined, latin: boolean): Lines {
  const parts: string[] = []
  for (const raw of (text ?? '').split('\n')) {
    const l = raw.trim()
    if (!l)
      continue
    const mid = latin ? l.indexOf(' * ') : -1
    if (mid > 0 && mid < l.length - 3)
      parts.push(`${l.slice(0, mid)} *`, l.slice(mid + 3))
    else
      parts.push(l)
  }
  const verse = parts.some(l => MARK.test(l))
  const lines: Lines['lines'] = []
  let prev = false
  for (const l of parts) {
    lines.push({ t: l, cont: verse && prev })
    prev = MARK.test(l)
  }
  return { verse, lines }
}
</script>

<template>
  <main class="lh-page op-page">
    <header class="lh-page-header">
      <p class="lh-eyebrow">Laudes et Vesperæ · Latine et Sinice</p>
      <h1>私人晨晚祷</h1>
      <p class="lh-subtitle">私人敬礼用的组合礼文，不是正式的时辰礼仪</p>
    </header>

    <section class="lh-tools no-print" aria-label="日期、时辰和显示设置">
      <div class="lh-row">
        <button class="lh-icon-button" type="button" :disabled="atFirst || loading" aria-label="上一天" title="上一天" @click="goDate(addCivilDays(date, -1))">
          <span class="i-ri-arrow-left-s-line" aria-hidden="true" />
        </button>
        <label class="lh-date-field">
          <span>日期</span>
          <input :value="date" type="date" min="1900-01-01" max="2199-12-31" @change="($event.target as HTMLInputElement).value && goDate(($event.target as HTMLInputElement).value)">
        </label>
        <button class="lh-icon-button" type="button" :disabled="atLast || loading" aria-label="下一天" title="下一天" @click="goDate(addCivilDays(date, 1))">
          <span class="i-ri-arrow-right-s-line" aria-hidden="true" />
        </button>
        <button class="lh-command" type="button" @click="goDate(localDate())">返回今天</button>
      </div>

      <nav class="lh-hour-tabs" aria-label="选择时辰">
        <button
          v-for="item in TABS"
          :key="item.slug"
          type="button"
          :class="{ 'is-current': hora === item.slug }"
          :aria-current="hora === item.slug ? 'page' : undefined"
          @click="hora = item.slug"
        >
          <span class="lh-tab-la">{{ item.la }}</span><small>{{ item.zh }}</small>
        </button>
      </nav>

      <div class="lh-row">
        <label class="lh-display-control">
          <span>显示</span>
          <select v-model="display">
            <option value="latin">拉丁</option>
            <option value="chinese">中文</option>
            <option value="parallel">对照</option>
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

      <details class="op-names">
        <summary>祷词中的名字</summary>
        <div class="lh-row">
          <label class="lh-display-control">
            <span>教宗</span>
            <input v-model="names.popeZh" type="text" placeholder="某">
            <input v-model="names.popeLa" type="text" lang="la" placeholder="N.">
          </label>
          <label class="lh-display-control">
            <span>主教</span>
            <input v-model="names.bishopZh" type="text" placeholder="某">
            <input v-model="names.bishopLa" type="text" lang="la" placeholder="N.">
          </label>
        </div>
        <p class="op-hint">拉丁名用于 “pro … Papa nostro / Antístite nostro” 之后（夺格，如 Leóne）。留空时中文显示“某”，拉丁显示 N.。只存在本机浏览器里。</p>
      </details>
    </section>

    <section v-if="loading && !office" class="lh-status" role="status" aria-live="polite">
      正在加载礼文……
    </section>
    <section v-else-if="message" class="lh-status is-error" role="alert">
      {{ message }}
    </section>

    <article
      v-if="office"
      class="lh-office"
      :class="{ 'is-loading': loading }"
      :style="{ '--lh-font-scale': fontScale, '--lh-zh-font-scale': zhFontScale, '--lh-column-width': `${columnWidth}%` }"
    >
      <header class="lh-office-header">
        <p class="lh-date">{{ office.date }}</p>
        <h2 lang="la">
          {{ office.day.la }}<small v-if="office.day.laTail">{{ office.day.laTail }}</small>
        </h2>
        <p v-if="display !== 'latin'" class="lh-title-zh" lang="zh-CN">
          {{ office.day.zh }}<small v-if="office.day.rank || office.day.psalter">{{ office.day.rank || office.day.psalter }}</small>
        </p>
        <p class="lh-hour-title" lang="la">
          {{ hourInfo.la }}<span v-if="display !== 'latin'" class="lh-hour-zh" lang="zh-CN"> · {{ hourInfo.zh }}</span>
        </p>
      </header>

      <p v-for="n in office.notes" :key="n" class="lh-combo-note" lang="zh-CN">
        {{ n }}
      </p>

      <section v-for="s in office.sections" :key="s.id" class="op-section">
        <div :class="[display === 'parallel' ? 'lh-parallel' : '', 'lh-title-row']">
          <div v-if="display !== 'chinese'" class="lh-text">
            <p class="section-title" lang="la">{{ s.title.la }}</p>
          </div>
          <div v-if="display !== 'latin'" class="lh-zh-column">
            <p class="lh-zh-title">{{ s.title.zh }}</p>
          </div>
        </div>

        <template v-for="b in s.blocks" :key="b.id">
          <div v-if="b.kind === 'rubric'" :class="display === 'parallel' ? 'lh-parallel' : ''">
            <div v-if="display !== 'chinese' && b.la" class="lh-text">
              <p class="rubric" lang="la">{{ b.la }}</p>
            </div>
            <div v-if="display !== 'latin'" class="lh-zh-column">
              <p class="lh-zh-rubric">{{ b.zh }}</p>
            </div>
          </div>

          <template v-else-if="b.kind === 'versicles'">
            <div v-for="(r, i) in b.rows" :key="i" class="op-vrow" :class="[display === 'parallel' ? 'lh-parallel' : '', { 'is-resp': r.role === '℟' }]">
              <div v-if="display !== 'chinese'" class="lh-text">
                <p lang="la" :class="r.role === '℣' ? 'respV' : 'respR'"><template v-for="(seg, k) in hlParts(r.la, r.hl?.la)" :key="k"><em v-if="seg.hl" class="op-name">{{ seg.t }}</em><template v-else>{{ seg.t }}</template></template></p>
              </div>
              <div v-if="display !== 'latin'" class="lh-zh-column">
                <p class="lh-zh-body op-zh-v" :class="r.role === '℣' ? 'is-v' : 'is-r'"><template v-for="(seg, k) in hlParts(r.zh, r.hl?.zh)" :key="k"><em v-if="seg.hl" class="op-name">{{ seg.t }}</em><template v-else>{{ seg.t }}</template></template></p>
              </div>
            </div>
          </template>

          <template v-else-if="b.kind === 'pairs'">
            <div v-if="b.title" :class="display === 'parallel' ? 'lh-parallel' : ''">
              <div v-if="display !== 'chinese'" class="lh-text">
                <p class="op-sub" lang="la">{{ b.title.la }}</p>
              </div>
              <div v-if="display !== 'latin'" class="lh-zh-column">
                <p class="op-sub">{{ b.title.zh }}</p>
              </div>
            </div>
            <div class="op-pairs">
              <div v-for="(r, i) in b.rows" :key="i" class="op-pair" :class="display === 'parallel' ? 'lh-parallel' : ''">
                <div v-if="display !== 'chinese'" class="lh-text">
                  <p lang="la">{{ r.la }}</p>
                </div>
                <div v-if="display !== 'latin'" class="lh-zh-column">
                  <p class="lh-zh-body">{{ r.zh }}</p>
                </div>
              </div>
            </div>
          </template>

          <component :is="b.kind === 'fold' ? 'details' : 'div'" v-else :class="b.kind === 'fold' ? 'lh-fold' : 'op-item'" :open="b.kind === 'fold' ? b.open : undefined">
            <summary v-if="b.kind === 'fold'">
              <span>{{ b.title.zh }}</span> <i lang="la">{{ b.title.la }}</i>
            </summary>
            <template v-for="c in textsOf(b)" :key="c.id">
              <div v-if="c.title && b.kind !== 'fold'" :class="display === 'parallel' ? 'lh-parallel' : ''">
                <div v-if="display !== 'chinese'" class="lh-text">
                  <p class="op-sub" lang="la">{{ c.title.la }}</p>
                </div>
                <div v-if="display !== 'latin'" class="lh-zh-column">
                  <p class="op-sub">{{ c.title.zh }}</p>
                </div>
              </div>
              <!-- 圣咏、福音圣歌：逐节对照（同时辰礼仪页） -->
              <template v-if="display === 'parallel' && groupsOf(c)">
                <div v-for="(group, g) in groupsOf(c)!" :key="g" class="lh-parallel lh-pair" :class="`lh-pair-${group.kind}`">
                  <div class="lh-text" v-html="group.la" />
                  <div class="lh-zh-column">
                    <template v-if="group.kind === 'head' || group.kind === 'section'">
                      <p v-for="(line, k) in formatZh(c.key!, group.zh.join('\n'), group.la)" :key="k" :class="`lh-zh-${line.cls === 'label' ? 'body' : line.cls}`">{{ line.text }}</p>
                    </template>
                    <template v-else>
                      <p v-for="(line, k) in group.zh" :key="k" class="lh-zh-body" :class="{ 'lh-zh-cont': zhContinues(group.zh, k) }">{{ line }}</p>
                    </template>
                  </div>
                </div>
              </template>
              <div v-else :class="display === 'parallel' ? 'lh-parallel' : ''">
                <div v-if="display !== 'chinese'" class="lh-text">
                  <div v-if="c.laHtml" class="op-html" v-html="c.laHtml" />
                  <template v-else-if="c.la">
                    <template v-for="L in [layout(c.la, true)]" :key="0">
                      <p v-for="(ln, i) in L.lines" :key="i" lang="la" :class="L.verse ? ['verse', { cont: ln.cont }] : 'para'">{{ ln.t }}</p>
                    </template>
                  </template>
                  <p v-else-if="c.missing && display === 'latin'" class="note" lang="zh-CN">{{ c.missing }}</p>
                </div>
                <div v-if="display !== 'latin'" class="lh-zh-column op-zh-item">
                  <p v-if="c.note" class="lh-zh-note">〔{{ c.note }}〕</p>
                  <p v-for="t in c.tags ?? []" :key="t" class="lh-zh-note">〔{{ t }}〕</p>
                  <template v-if="c.zh">
                    <p v-for="(line, i) in zhLines(c)" :key="i" :class="line.cls === 'label' ? 'lh-zh-body' : `lh-zh-${line.cls}`"><template v-if="line.cls === 'label'"><span class="lh-zh-label">{{ line.text }}</span><span>{{ line.content }}</span></template><template v-else>{{ line.text }}</template></p>
                  </template>
                  <p v-else-if="c.missing" class="lh-zh-missing">{{ c.missing }}</p>
                </div>
              </div>
            </template>
          </component>
        </template>
      </section>
    </article>

    <nav v-if="office" class="lh-bottom-nav no-print" aria-label="底部时辰切换">
      <button class="lh-bottom-btn is-prev" type="button" :disabled="loading || !isValidEngineDate(prevStep.date)" @click="step(prevStep)">
        <span class="i-ri-arrow-left-line" aria-hidden="true" />
        <span class="lh-bottom-btn-text">
          <small>上一时辰</small>
          <strong>{{ stepLabel(prevStep) }}</strong>
        </span>
      </button>
      <button class="lh-bottom-btn is-next" type="button" :disabled="loading || !isValidEngineDate(nextStep.date)" @click="step(nextStep)">
        <span class="lh-bottom-btn-text">
          <small>下一时辰</small>
          <strong>{{ stepLabel(nextStep) }}</strong>
        </span>
        <span class="i-ri-arrow-right-line" aria-hidden="true" />
      </button>
    </nav>

    <aside class="lh-notes no-print" aria-labelledby="op-help-title">
      <details>
        <summary id="op-help-title">来源与页面说明</summary>
        <div>
          <p>这是私人敬礼用的组合礼文，不是正式的时辰礼仪。晨祷：宗徒信经、开端启应、圣咏 94、当日弥撒读经与答唱咏（主日及节庆有读经二）、Te Deum（四旬期以外的主日、圣诞与复活八日庆期、节日、庆日）、福音前欢呼与福音、赞主曲、祷词（Preces）、当日弥撒的结束祷词、降福。晚祷：大信经、开端启应、简短省察（忏悔词）、次日《诵读日课》的两篇读经及其答唱咏、谢主曲、祷词、西面颂、当晚晚祷的结束祷词、夜祷降福、圣母对经。</p>
          <p>固定经文的拉丁与中文取自本站时辰礼仪数据（Liturgia Horarum editio typica altera；中文万有真原）；圣咏 94 拉丁取 Divinum Officium 的罗马圣咏集本，中文为思高本圣咏 95（据希伯来原文，与拉丁底本不同）；Preces 拉丁取 Divinum Officium 的 Preces feriales，中文多取思高本，标“思高改”“自译”的句子不是现成译本，待确认。信经取弥撒常规（中文为台湾地区主教团《感恩祭典》）。</p>
          <p>弥撒读经与结束祷词取本站弥撒数据（拉丁：1977 年读经集与 2002 年罗马弥撒经书；中文：万有真原，缺则台湾主教团），目前只有 2021–2036 年。礼历由本站的浏览器端引擎（lh-engine）计算，范围 1900–2199 年。中文暂无的段落如实留空。</p>
        </div>
      </details>
    </aside>
  </main>
</template>

<style scoped>
/* ---- 页面与工具栏：照 pages/liturgia-horarum/index.vue ---- */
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

.lh-row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.55rem;
  align-items: center;
  justify-content: center;
}

.lh-tools > .lh-row + .lh-row {
  margin-top: 0.55rem;
}

.lh-date-field,
.lh-font-control,
.lh-display-control {
  display: inline-flex;
  gap: 0.4rem;
  align-items: center;
}

.lh-date-field input,
.lh-display-control select,
.lh-display-control input {
  min-height: 2.5rem;
  min-width: 0;
  max-width: 100%;
  padding-inline: 0.55rem;
  border: 1px solid var(--va-c-divider);
  border-radius: 4px;
  background: var(--va-c-bg);
  color: var(--va-c-text);
}

.lh-display-control input {
  width: 8rem;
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

.lh-hour-tabs {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.3rem;
  max-width: 24rem;
  margin: 0.75rem auto;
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

.op-names {
  margin-top: 0.75rem;
  text-align: center;
}

.op-names summary {
  color: var(--va-c-text-light);
  cursor: pointer;
}

.op-names .lh-row {
  margin-top: 0.55rem;
}

.op-hint {
  margin: 0.4rem 0 0;
  color: var(--va-c-text-light);
  font-size: 0.76rem;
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
  transition: opacity 0.15s ease;
}

.lh-office.is-loading {
  opacity: 0.55;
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

.lh-combo-note {
  margin: 0.4rem 0;
  padding: 0.5rem 0.75rem;
  border-left: 3px solid var(--lh-red);
  background: color-mix(in srgb, var(--lh-red) 5%, var(--va-c-bg));
  font-family: var(--va-font-sans, system-ui, sans-serif);
  font-size: 0.88rem;
  line-height: 1.6;
}

.lh-bottom-nav {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.75rem;
  max-width: 46rem;
  margin: 2rem auto 1rem;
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

/* ---- 礼文：照 components/liturgiaHorarum/LhHour.vue ---- */
.lh-text {
  line-height: 1.7;
  overflow-wrap: break-word;
}

.lh-text p {
  margin: 0.35rem 0;
}

.lh-zh-column {
  line-height: 1.8;
  font-size: calc(1.04rem * var(--lh-zh-font-scale, 1));
  overflow-wrap: break-word;
}

.lh-zh-column > p {
  margin: 0.35rem 0;
}

.lh-parallel {
  display: grid;
  grid-template-columns: minmax(0, var(--lh-column-width, 50%)) minmax(0, 1fr);
  column-gap: 0;
  align-items: start;
}

.lh-parallel > .lh-text {
  padding-right: 0.75rem;
}

.lh-parallel > .lh-zh-column {
  padding-left: 0.75rem;
}

/* 分节标题：拉丁小型大写、中文粗体，同时辰礼仪 */
.lh-text .section-title {
  margin: 1.8rem 0 0.5rem;
  color: var(--lh-heading);
  font-variant: small-caps;
  font-weight: 700;
  letter-spacing: 0.05em;
}

.lh-zh-title {
  margin: 1.8rem 0 0.5rem !important;
  color: var(--lh-heading);
  font-weight: 700;
  line-height: 1.7;
}

.op-sub {
  margin: 1rem 0 0.3rem !important;
  color: var(--lh-red);
  font-weight: 700;
}

.lh-text .op-sub {
  font-variant: small-caps;
  letter-spacing: 0.04em;
}

.lh-text .rubric {
  color: var(--lh-red);
  font-size: 0.85em;
  font-style: italic;
}

.lh-zh-rubric {
  color: var(--lh-red);
  font-size: 0.85em;
  font-style: italic;
}

.lh-zh-note,
.lh-zh-missing,
.lh-text .note {
  color: var(--va-c-text-light);
  font-family: var(--va-font-sans, system-ui, sans-serif);
  font-size: 0.78em;
}

.op-zh-v {
  margin: 0.2rem 0 !important;
}

.op-zh-v.is-v::before {
  content: '℣. ';
  color: var(--lh-red);
}

.op-zh-v.is-r::before {
  content: '℟. ';
  color: var(--lh-red);
}

.op-vrow.is-resp {
  margin-bottom: 0.4rem;
}

.op-tag {
  margin-left: 0.2rem;
  color: var(--va-c-text-light);
  font-family: var(--va-font-sans, system-ui, sans-serif);
  font-size: 0.7em;
}

.op-block-note {
  margin: 0.3rem 0 0;
}

/* 可展开的忏悔词：同时辰礼仪的选择框样式 */
.lh-fold {
  margin: 1rem 0;
  padding: 0.45rem 0.7rem;
  border: 1px solid var(--va-c-divider);
  border-radius: 4px;
  background: color-mix(in srgb, var(--lh-red) 5%, var(--va-c-bg));
}

.lh-fold summary {
  color: var(--va-c-text-light);
  font-family: var(--va-font-sans, system-ui, sans-serif);
  font-size: 0.82rem;
  cursor: pointer;
}

/* follow the site's own dark toggle (html.dark), not the OS setting */
html.dark .lh-page {
  --lh-red: #ee9d97;
  --lh-heading: #f0b3ad;
}

:global(body:has(.op-page) .yun-aside),
:global(body:has(.op-page) .toc-btn) {
  display: none !important;
}

@media (max-width: 42rem) {
  .lh-width-control { display: none; }

  .lh-parallel {
    grid-template-columns: 1fr;
    gap: 0.5rem;
  }

  .lh-parallel > .lh-text,
  .lh-parallel > .lh-zh-column {
    padding: 0;
  }
}

@media (max-width: 760px) {
  .lh-page {
    overflow-x: clip;
  }

  .lh-date-field {
    order: -1;
    width: 100%;
    justify-content: center;
  }
}

@media (max-width: 34rem) {
  .lh-bottom-nav {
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

  .lh-page {
    width: auto;
    margin: 0;
    padding: 0;
    color: #111;
  }

  .lh-office {
    font-size: 11pt;
  }

  .lh-fold {
    border: 0;
    background: none;
  }
}

.op-zh-item .lh-zh-title {
  margin: 0.35rem 0 !important;
  color: var(--lh-red);
  font-weight: 700;
}

.lh-zh-ref,
.lh-zh-label {
  color: var(--lh-red);
}

.lh-zh-subtitle,
.lh-zh-idea {
  font-style: italic;
}

.lh-text .para {
  margin: 0.35rem 0;
}
/* 人名（教宗、主教）：斜体、另一颜色 */
.op-name {
  color: var(--va-c-primary, #2f6fb3);
  font-style: italic;
}

/* 逐行对照（垂怜经、天主经） */
.op-pairs {
  margin: 0.35rem 0 0.6rem;
}

.op-pair .lh-text p,
.op-pair .lh-zh-column p {
  margin: 0.1rem 0 !important;
}

/* 逐节对照：照 LhHour.vue */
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
  .lh-pair {
    gap: 0.2rem;
  }

  .lh-pair-verse,
  .lh-pair-doxology {
    margin-bottom: 0.9rem;
  }
}

/* ---- 引擎 html 的版式：以下照抄 components/liturgiaHorarum/LhHour.vue ---- */.lh-text :deep(p) {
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

<route lang="yaml">
meta:
  frontmatter:
    toc: false
    aside: false
</route>
