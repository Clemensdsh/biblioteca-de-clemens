<script setup lang="ts">
// 科普特日课经 Agpeya（中文改订版，草稿）：顶部日期 + 九个时辰的固定文本，可切换「仅中文 / 中英对照」。
// 数据：public/data/agpeya/hours.json（由 agpeya 项目的 scripts/r22_build_site_data.py 生成，勿手改）。
// 英文栏取自 Nadian 三语版（临时对照，非校勘本）。科普特历与瞻礼单尚未制作，日期仅显示公历。
// 本时辰目录：交给主题自带的右侧文章目录（扫描本页 h2/h3），内容渲染后调用 runContentUpdated() 重新扫描。
import { useHead } from '@unhead/vue'
import { runContentUpdated } from 'valaxy'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'

interface Verse { n?: string, text: string, en?: string, same?: boolean, refrain?: boolean, end?: boolean }
interface Item { t: 'p' | 'rubric' | 'h' | 'psalm' | 'gospel', text?: string, en?: string, title?: string, title_en?: string, verses?: Verse[] }
interface Section { title: string, items: Item[] }
interface Hour { slug: string, zh: string, en: string, sub: string, pages: string, sections: Section[] }
interface Data { subtitle: string, enSource: string, hours: Hour[] }

useHead({
  title: '科普特日课',
  htmlAttrs: { lang: 'zh-CN' },
  meta: [{ name: 'robots', content: 'noindex,nofollow' }],
})

const WEEK = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六']
const pad = (n: number) => (n < 10 ? '0' : '') + n
const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const parseIso = (s: string) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s)
  return m ? new Date(+m[1], +m[2] - 1, +m[3]) : new Date()
}

const data = ref<Data>()
const error = ref('')
const slug = ref('')
const date = ref(new Date())
const mounted = ref(false)   // 日期取决于当前时间：预渲染（SSG）时不显示，挂载后再显示，避免水合不一致
const scale = ref(1)
const mode = ref<'parallel' | 'zh'>('parallel')

const hours = computed(() => data.value?.hours ?? [])
const index = computed(() => {
  const k = hours.value.findIndex(h => h.slug === slug.value)
  return k < 0 ? 0 : k
})
const hour = computed(() => hours.value[index.value])
const dateText = computed(() => !mounted.value ? '' : `${date.value.getFullYear()}年${date.value.getMonth() + 1}月${date.value.getDate()}日　${WEEK[date.value.getDay()]}`)
const dateIso = computed(() => (mounted.value ? iso(date.value) : ''))
const parallel = computed(() => mode.value === 'parallel')

function shiftDay(n: number) {
  date.value = new Date(date.value.getFullYear(), date.value.getMonth(), date.value.getDate() + n)
}
function onDateInput(e: Event) {
  const v = (e.target as HTMLInputElement).value
  if (v) date.value = parseIso(v)
}
function setScale(v: number) {
  scale.value = Math.min(1.5, Math.max(0.8, Math.round(v * 100) / 100))
  localStorage.setItem('agpeya.scale', String(scale.value))
}
function setMode(m: 'parallel' | 'zh') {
  mode.value = m
  localStorage.setItem('agpeya.mode', m)
}
/** 默认时辰：按当前时刻（第一 6 时、第三 9 时、第六 12 时、第九 15 时、第十一 17 时、第十二 21 时、修士祷告 22 时、子夜 0 时） */
function defaultSlug() {
  const h = new Date().getHours()
  return h >= 5 && h < 8 ? 'prime' : h >= 8 && h < 11 ? 'third' : h >= 11 && h < 14 ? 'sixth' : h >= 14 && h < 17 ? 'ninth' : h >= 17 && h < 19 ? 'vespers' : h >= 19 && h < 22 ? 'compline' : h >= 22 ? 'veil' : 'midnight'
}
/** 地址栏 #slug 选时辰；目录点击产生的 #ag-sec-N 等不是时辰，忽略（保持当前时辰） */
function fromHash() {
  const s = window.location.hash.replace('#', '')
  if (hours.value.some(h => h.slug === s)) { slug.value = s; localStorage.setItem('agpeya.hour', s); return }
  if (slug.value) return
  const saved = localStorage.getItem('agpeya.hour') ?? ''
  slug.value = hours.value.some(h => h.slug === saved) ? saved : defaultSlug()
}
function go(k: number) {
  if (k < 0 || k >= hours.value.length) return
  window.location.hash = hours.value[k].slug
  window.scrollTo({ top: 0 })
}
function lines(t?: string) { return (t ?? '').split('\n') }
function enTitle(it: Item) { return it.title_en || (it.t === 'psalm' ? (it.title ?? '').replace('圣咏', 'Psalm') : '') }

watch([index, data, mode], async () => {
  await nextTick()
  runContentUpdated()
})

onMounted(async () => {
  mounted.value = true
  date.value = new Date()
  const sv = Number.parseFloat(localStorage.getItem('agpeya.scale') ?? '')
  if (sv) scale.value = sv
  if (localStorage.getItem('agpeya.mode') === 'zh') mode.value = 'zh'
  try {
    const r = await fetch('/data/agpeya/hours.json')
    if (!r.ok) throw new Error(String(r.status))
    data.value = await r.json() as Data
    fromHash()
    window.addEventListener('hashchange', fromHash)
  }
  catch (e) {
    error.value = `数据加载失败：${(e as Error).message}`
  }
})
onBeforeUnmount(() => window.removeEventListener('hashchange', fromHash))
</script>

<template>
  <main class="ag-page" :class="{ 'is-parallel': parallel }" :style="{ '--ag-scale': scale }">
    <header class="ag-page-header">
      <p class="ag-eyebrow">Agpeya · The Coptic Book of Hours</p>
      <p class="ag-subtitle">据科普特正教现行本改订，天主教术语版，草稿，留待校对科普特文源文献</p>
    </header>

    <section class="ag-tools no-print" aria-label="日期与设置">
      <div class="ag-datebar">
        <div class="ag-date-main">{{ dateText }}</div>
        <div class="ag-date-note">科普特历与瞻礼单：待制作</div>
      </div>
      <div class="ag-row">
        <button class="ag-icon-button" type="button" aria-label="前一天" title="前一天" @click="shiftDay(-1)">
          <span class="i-ri-arrow-left-s-line" aria-hidden="true" />
        </button>
        <label class="ag-date-field">
          <span class="ag-sr">日期</span>
          <input :value="dateIso" type="date" @change="onDateInput">
        </label>
        <button class="ag-icon-button" type="button" aria-label="后一天" title="后一天" @click="shiftDay(1)">
          <span class="i-ri-arrow-right-s-line" aria-hidden="true" />
        </button>
        <button class="ag-command" type="button" @click="date = new Date()">今天</button>
        <span class="ag-seg" role="group" aria-label="显示">
          <button type="button" :class="{ 'is-on': !parallel }" :aria-pressed="!parallel" @click="setMode('zh')">仅中文</button>
          <button type="button" :class="{ 'is-on': parallel }" :aria-pressed="parallel" @click="setMode('parallel')">中英对照</button>
        </span>
        <button class="ag-command" type="button" title="字号减小" aria-label="字号减小" @click="setScale(scale - 0.08)">A−</button>
        <button class="ag-command" type="button" title="字号增大" aria-label="字号增大" @click="setScale(scale + 0.08)">A＋</button>
      </div>
      <nav class="ag-hour-tabs" aria-label="选择时辰">
        <button
          v-for="(h, k) in hours"
          :key="h.slug"
          type="button"
          :class="{ 'is-current': k === index }"
          :aria-current="k === index ? 'page' : undefined"
          @click="go(k)"
        >
          {{ h.zh }}<small>{{ h.en }}</small>
        </button>
      </nav>
    </section>

    <p v-if="error" class="ag-status">{{ error }}</p>
    <p v-else-if="!data" class="ag-status">加载中……</p>

    <article v-if="hour" class="ag-office" aria-live="polite">
      <header class="ag-office-header">
        <p class="ag-hour-title">{{ hour.en }}</p>
        <h2 id="ag-top">{{ hour.zh }}</h2>
        <p class="ag-sub">{{ hour.sub }}</p>
        <p class="ag-pages">Nadian {{ hour.pages.replace('Nadian ', '') }}</p>
        <p v-if="parallel && data" class="ag-source">{{ data.enSource }}</p>
      </header>

      <template v-for="(s, k) in hour.sections" :key="`${hour.slug}-${k}`">
        <h3 v-if="s.title" :id="`ag-sec-${k}`" class="ag-sec-title">{{ s.title }}</h3>
        <template v-for="(it, j) in s.items" :key="j">
          <!-- 普通段落 -->
          <div v-if="it.t === 'p' || it.t === 'h'" :class="parallel ? 'ag-pair' : 'ag-single'">
            <p v-if="parallel" class="ag-en" lang="en">{{ it.en }}</p>
            <p class="ag-zh ag-p"><template v-for="(l, li) in lines(it.text)" :key="li"><br v-if="li">{{ l }}</template></p>
          </div>
          <!-- 说明（红色斜体） -->
          <div v-else-if="it.t === 'rubric'" :class="parallel ? 'ag-pair' : 'ag-single'">
            <p v-if="parallel" class="ag-en ag-rubric" lang="en">{{ it.en }}</p>
            <p class="ag-zh ag-rubric">{{ it.text }}</p>
          </div>
          <!-- 圣咏、福音 -->
          <section v-else :class="it.t === 'psalm' ? 'ag-ps' : 'ag-gospel'">
            <div :class="parallel ? 'ag-pair' : 'ag-single'">
              <p v-if="parallel" class="ag-en ag-title-en" lang="en">{{ enTitle(it) }}</p>
              <h4 :class="it.t === 'psalm' ? 'ag-ps-title' : 'ag-gospel-title'">{{ it.title }}</h4>
            </div>
            <template v-for="(v, vi) in it.verses" :key="vi">
              <div :class="parallel ? 'ag-pair ag-vpair' : 'ag-single'">
                <p v-if="parallel" class="ag-en" :class="{ 'is-same': v.same }" lang="en"><template v-if="v.same">〃</template><template v-else>{{ v.en }}</template></p>
                <p v-if="v.end" class="ag-zh ag-alleluia">{{ v.text }}</p>
                <p v-else-if="v.refrain" class="ag-zh ag-refrain">{{ v.text }}</p>
                <p v-else class="ag-zh ag-verse"><span class="ag-vn">{{ v.n }}</span>{{ v.text }}</p>
              </div>
            </template>
          </section>
        </template>
      </template>
    </article>

    <nav v-if="hour" class="ag-bottom-nav no-print" aria-label="上一时辰、下一时辰">
      <button class="ag-bottom-btn" type="button" :disabled="index === 0" @click="go(index - 1)">
        <small>‹ 上一时辰</small>
        <strong>{{ index > 0 ? `${hours[index - 1].zh} · ${hours[index - 1].en}` : '—' }}</strong>
      </button>
      <button class="ag-bottom-btn is-next" type="button" :disabled="index >= hours.length - 1" @click="go(index + 1)">
        <small>下一时辰 ›</small>
        <strong>{{ index < hours.length - 1 ? `${hours[index + 1].zh} · ${hours[index + 1].en}` : '—' }}</strong>
      </button>
    </nav>
    <p class="ag-foot">圣咏、福音节号用思高的；红色斜体为说明或指示，不用念。</p>
  </main>
</template>

<style scoped>
.ag-page {
  --lh-red: #b3261e;
  --lh-heading: #6d3530;
  --ag-scale: 1;
  width: 100%;
  margin-inline: auto;
  padding: 1rem clamp(0.5rem, 2vw, 1.5rem) 3rem;
  color: var(--va-c-text);
}
html.dark .ag-page { --lh-red: #ee9d97; --lh-heading: #f0b3ad; }

.ag-page-header { margin-bottom: 1.1rem; text-align: center; }
.ag-eyebrow, .ag-subtitle { margin: 0.2rem 0; color: var(--va-c-text-light); }
.ag-eyebrow { font-size: 0.78rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em; }
.ag-subtitle { font-size: 0.88rem; }

.ag-tools { margin-bottom: 1.5rem; padding-block: 0.8rem; border-block: 1px solid var(--va-c-divider); font-family: var(--va-font-sans, system-ui, sans-serif); font-size: 0.82rem; }
.ag-datebar { margin-bottom: 0.7rem; text-align: center; }
.ag-date-main { font-size: 1.25rem; font-weight: 700; letter-spacing: 0.03em; }
.ag-date-note { margin-top: 0.15rem; color: var(--va-c-text-light); font-size: 0.78rem; }
.ag-row { display: flex; flex-wrap: wrap; gap: 0.55rem; align-items: center; justify-content: center; }
.ag-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
.ag-date-field input { min-height: 2.5rem; padding-inline: 0.55rem; border: 1px solid var(--va-c-divider); border-radius: 4px; background: var(--va-c-bg); color: var(--va-c-text); }
.ag-icon-button, .ag-command, .ag-hour-tabs button, .ag-seg button { min-height: 2.5rem; border: 1px solid var(--va-c-divider); border-radius: 4px; background: var(--va-c-bg); color: var(--va-c-text); cursor: pointer; }
.ag-icon-button { display: inline-grid; width: 2.5rem; padding: 0; place-items: center; font-size: 1.1rem; }
.ag-command { padding-inline: 0.75rem; }
.ag-seg { display: inline-flex; }
.ag-seg button { padding-inline: 0.75rem; border-radius: 0; }
.ag-seg button:first-child { border-radius: 4px 0 0 4px; }
.ag-seg button:last-child { margin-left: -1px; border-radius: 0 4px 4px 0; }
.ag-seg button.is-on { position: relative; border-color: var(--lh-red); background: color-mix(in srgb, var(--lh-red) 12%, var(--va-c-bg)); color: var(--lh-red); font-weight: 700; }
.ag-icon-button:hover, .ag-command:hover, .ag-hour-tabs button:hover, .ag-seg button:hover { border-color: var(--lh-red); }
.ag-icon-button:focus-visible, .ag-command:focus-visible, .ag-hour-tabs button:focus-visible, .ag-seg button:focus-visible, .ag-page input:focus-visible { outline: 3px solid var(--va-c-primary); outline-offset: 2px; }

/* 时辰标签与罗马大日课页同一形式：宽屏一行均分，手机两列；中文名在上、英文名小字在下 */
.ag-hour-tabs { display: grid; grid-template-columns: repeat(9, minmax(0, 1fr)); gap: 0.3rem; margin-top: 0.8rem; }
.ag-hour-tabs button { min-width: 0; padding: 0.4rem 0.25rem; overflow-wrap: break-word; }
.ag-hour-tabs small { display: block; font-size: 0.72em; font-weight: 400; line-height: 1.2; opacity: 0.85; }
.ag-hour-tabs button.is-current { border-color: var(--lh-red); background: color-mix(in srgb, var(--lh-red) 12%, var(--va-c-bg)); color: var(--lh-red); font-weight: 700; }
/* 按工具栏自身宽度（本页有左右侧栏，不能按窗口）：放不下 9 个一行时排成 3×3；
   手机两列，与罗马大日课页相同，最后一个（杂祷）占满一行 */
.ag-tools { container-type: inline-size; }
@container (width < 46rem) { .ag-tools .ag-hour-tabs { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
@container (width < 30rem) {
  .ag-tools .ag-hour-tabs { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .ag-tools .ag-hour-tabs button:last-child:nth-child(odd) { grid-column: 1 / -1; }
}

.ag-status { max-width: 46rem; margin: 1rem auto; padding: 0.75rem 1rem; border-left: 3px solid var(--va-c-primary); background: color-mix(in srgb, var(--va-c-primary) 8%, transparent); }

.ag-office { max-width: 46rem; margin-inline: auto; font-family: Georgia, 'Times New Roman', serif; font-size: calc(1.04rem * var(--ag-scale)); line-height: 1.85; overflow-wrap: break-word; }
.is-parallel .ag-office { max-width: 64rem; }
.ag-office-header { margin: 0 auto 1.6rem; padding: 1.1rem 0 0.9rem; border-block: 1px solid var(--va-c-divider); text-align: center; }
.ag-hour-title { margin: 0.2rem 0; color: var(--lh-red); font-size: 1.05rem; font-variant: small-caps; font-weight: 700; letter-spacing: 0.04em; }
.ag-office-header h2 { margin: 0.25rem 0; padding: 0; border: 0; font-size: 1.5rem; line-height: 1.35; letter-spacing: 0.08em; }
.ag-office-header h2::before { content: none; }
.ag-sub { margin: 0.1rem 0; color: var(--va-c-text-light); font-size: 0.88rem; }
.ag-pages { margin: 0.15rem 0; color: var(--va-c-text-light); font-family: var(--va-font-sans, system-ui, sans-serif); font-size: 0.74rem; }
.ag-source { max-width: 40rem; margin: 0.5rem auto 0; color: var(--va-c-text-light); font-family: var(--va-font-sans, system-ui, sans-serif); font-size: 0.74rem; line-height: 1.6; }

.ag-sec-title { margin: 2rem 0 0.4rem; padding: 0; border: 0; color: var(--lh-heading); font-size: 1.04em; font-weight: 700; scroll-margin-top: 4rem; }
.ag-sec-title::before { content: none; }
/* 中英对照：英文在左、中文在右（同站内时辰礼仪的中拉对照）；窄屏上下叠放，英文在前 */
.ag-pair { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); column-gap: 1.6rem; align-items: start; }
.ag-vpair { margin-bottom: 0.1rem; }
.ag-single { display: block; }
.ag-single .ag-en { display: none; }
.ag-en { margin: 0.4rem 0; padding-right: 0.2rem; color: color-mix(in srgb, var(--va-c-text) 82%, transparent); font-size: 0.93em; line-height: 1.7; }
.ag-en.is-same { color: var(--va-c-text-light); }
.ag-vpair .ag-en { margin: 0; }
.ag-title-en { color: var(--lh-red); font-weight: 700; }
.ag-p { margin: 0.4rem 0; }
.ag-rubric { margin: 0.5rem 0; color: var(--lh-red); font-size: 0.86em; font-style: italic; }
.ag-en.ag-rubric { font-size: 0.82em; }
.ag-ps, .ag-gospel { margin: 1rem 0; }
.ag-ps-title, .ag-gospel-title { margin: 0 0 0.35rem; padding: 0; border: 0; color: var(--lh-red); font-size: 1em; font-weight: 700; }
.ag-ps-title::before, .ag-gospel-title::before { content: none; }
.ag-gospel-title { font-style: italic; }
.ag-verse { margin: 0; padding-left: 1.7em; text-indent: -1.7em; }
.ag-vn { display: inline-block; min-width: 1.7em; color: var(--va-c-text-light); font-family: var(--va-font-sans, system-ui, sans-serif); font-size: 0.7em; text-indent: 0; vertical-align: 0.12em; }
.ag-refrain { margin: 0.25rem 0; padding-left: 1.7em; color: var(--lh-red); font-size: 0.92em; }
.ag-alleluia { margin: 0.35rem 0 0; padding-left: 1.7em; font-style: italic; }
.ag-zh { margin-top: 0; margin-bottom: 0; }
.ag-pair .ag-zh.ag-p, .ag-single .ag-zh.ag-p { margin: 0.4rem 0; }
.ag-pair .ag-zh.ag-rubric { margin: 0.4rem 0; }
@media (max-width: 52rem) {
  .ag-pair { grid-template-columns: 1fr; row-gap: 0; }
  .ag-pair .ag-en { margin-bottom: 0; padding-left: 1.7em; font-size: 0.88em; }
  .ag-pair .ag-en:empty { display: none; }
  .ag-vpair { margin-bottom: 0.45rem; }
}

.ag-bottom-nav { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.75rem; max-width: 46rem; margin: 2.2rem auto 1rem; padding-top: 1.25rem; border-top: 1px solid var(--va-c-divider); font-family: var(--va-font-sans, system-ui, sans-serif); }
.ag-bottom-btn { display: flex; flex-direction: column; gap: 0.12rem; padding: 0.7rem 0.95rem; border: 1px solid var(--va-c-divider); border-radius: 6px; background: var(--va-c-bg); color: var(--va-c-text); cursor: pointer; text-align: left; }
.ag-bottom-btn.is-next { align-items: flex-end; text-align: right; }
.ag-bottom-btn small { color: var(--va-c-text-light); font-size: 0.74rem; }
.ag-bottom-btn strong { font-size: 0.9rem; font-weight: 600; }
.ag-bottom-btn:hover:not(:disabled) { border-color: var(--lh-red); background: color-mix(in srgb, var(--lh-red) 5%, var(--va-c-bg)); }
.ag-bottom-btn:disabled { opacity: 0.42; cursor: not-allowed; }
@media (max-width: 34rem) { .ag-bottom-nav { grid-template-columns: 1fr; } }
.ag-foot { max-width: 46rem; margin: 1rem auto 0; color: var(--va-c-text-light); font-family: var(--va-font-sans, system-ui, sans-serif); font-size: 0.78rem; text-align: center; }
@media (max-width: 760px) {
  .ag-page { overflow-x: clip; }
}
</style>
