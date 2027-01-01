<script setup lang="ts">
// 圣经：拉丁（西斯笃克肋孟武加大）× 中文（萧静山《新经全集》）对照。目前只有四福音，之后会加入其他版本与注释。
// 版式、工具栏、字号/栏宽/显示方式的保存方式照时辰礼仪页（pages/liturgia-horarum/index.vue）。
// 卷目放在右侧栏（.yun-aside）里；窄屏侧栏收起时，页内有一份同样的卷目。
// 数据层见 features/biblia/data.ts；说明见 docs/status/bible-xiao.md。
import { useHead } from '@unhead/vue'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { chapterRows, glossSegments, loadBooks, loadLatin, loadZh, type BookInfo, type LatinBook, type ZhBook, type ZhNote } from '../../features/biblia/data'

useHead({
  title: '圣经',
  htmlAttrs: { lang: 'zh-CN' },
  meta: [{ name: 'robots', content: 'noindex' }],
})

type Display = 'latin' | 'chinese' | 'parallel'
const KEY = 'biblia.'
const DEFAULT = { id: 'jo', c: 1 } // 第一次进入：若望福音第 1 章

const books = ref<BookInfo[]>([])
const bookId = ref(DEFAULT.id)
const chapter = ref(DEFAULT.c)
const display = ref<Display>('parallel')
const fontScale = ref(1)
const zhFontScale = ref(1)
const columnWidth = ref(50)
const latin = ref<LatinBook | null>(null)
const zh = ref<ZhBook | null>(null)
const loading = ref(true)
const message = ref('')
const asideReady = ref(false)
const openNote = ref<number | null>(null)
let ready = false
let ticket = 0

const book = computed(() => books.value.find((b) => b.id === bookId.value))
const rows = computed(() => (latin.value ? chapterRows(latin.value, zh.value, chapter.value) : []))
const zhChapter = computed(() => zh.value?.chapters.find((c) => c.n === chapter.value))
const hasZh = computed(() => !!zhChapter.value?.verses.length)
const shownDisplay = computed<Display>(() => (hasZh.value ? display.value : 'latin'))
const chapterNums = computed(() => Array.from({ length: book.value?.chapters ?? 0 }, (_, i) => i + 1))
/** 卷目按组排列（福音、宗徒行实、保禄书信……）；简称取自 books.json 的 abbr */
const groups = computed(() => {
  const out: Array<{ name: string, items: BookInfo[] }> = []
  for (const b of books.value) {
    const g = out[out.length - 1]
    if (g && g.name === b.group)
      g.items.push(b)
    else
      out.push({ name: b.group, items: [b] })
  }
  return out
})
const clamp = (v: number, lo: number, hi: number, d: number) => Number.isFinite(v) && v > 0 ? Math.min(hi, Math.max(lo, v)) : d
const CN = '零一二三四五六七八九'
function cnNum(n: number): string {
  if (n < 10)
    return CN[n]
  if (n < 20)
    return `十${n % 10 ? CN[n % 10] : ''}`
  if (n < 100)
    return `${CN[Math.floor(n / 10)]}十${n % 10 ? CN[n % 10] : ''}`
  return String(n)
}

/** 本章注释，编号 1…n（按书中顺序）；a 为空的是全章总注，记号挂在章标题上 */
const notes = computed<Array<ZhNote & { no: number }>>(() => (zhChapter.value?.notes ?? []).map((n, i) => ({ ...n, no: i + 1 })))
const notesByVerse = computed(() => {
  const m = new Map<number, Array<ZhNote & { no: number }>>()
  for (const n of notes.value) {
    if (n.a == null)
      continue
    m.set(n.a, [...(m.get(n.a) ?? []), n])
  }
  return m
})
const chapterNotes = computed(() => notes.value.filter((n) => n.a == null))
const refText = (n: ZhNote) => (n.a == null ? '全章总注' : n.a === n.b ? `第 ${n.a} 节注释` : `第 ${n.a}—${n.b} 节注释`)
/** 点记号：开/关注释框 */
const toggleNote = (no: number) => { openNote.value = openNote.value === no ? null : no }
const onDocClick = (e: MouseEvent) => {
  if (openNote.value != null && !(e.target as HTMLElement).closest('.bb-fn-wrap'))
    openNote.value = null
}
const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') openNote.value = null }

onMounted(async () => {
  asideReady.value = !!document.querySelector('.yun-aside')
  document.addEventListener('click', onDocClick)
  document.addEventListener('keydown', onKey)
  const q = new URLSearchParams(location.search)
  let last: { id: string, c: number } | null = null
  try {
    fontScale.value = clamp(Number(localStorage.getItem(`${KEY}font`) ?? localStorage.getItem('liturgiaHorarum.font')), 0.9, 1.35, 1)
    zhFontScale.value = clamp(Number(localStorage.getItem(`${KEY}zhFont`) ?? localStorage.getItem('liturgiaHorarum.zhFont')), 0.9, 1.35, 1)
    columnWidth.value = clamp(Number(localStorage.getItem(`${KEY}columnWidth`) ?? localStorage.getItem('liturgiaHorarum.columnWidth')), 35, 65, 50)
    const d = localStorage.getItem(`${KEY}display`) ?? localStorage.getItem('liturgiaHorarum.display')
    if (d === 'latin' || d === 'chinese' || d === 'parallel')
      display.value = d
    last = JSON.parse(localStorage.getItem(`${KEY}last`) ?? 'null')
  }
  catch {}
  try {
    books.value = await loadBooks()
  }
  catch (e) {
    message.value = `无法加载书目：${(e as Error).message}`
    loading.value = false
    return
  }
  // 位置优先级：网址参数 > 上次读到的位置 > 若望福音第 1 章
  const valid = (id: string | null, c: number) => !!id && books.value.some((b) => b.id === id && Number.isInteger(c) && c >= 1 && c <= b.chapters)
  const qb = q.get('b')
  const qc = Number(q.get('c') ?? 1)
  if (valid(qb, qc)) {
    bookId.value = qb!
    chapter.value = qc
  }
  else if (last && valid(last.id, last.c)) {
    bookId.value = last.id
    chapter.value = last.c
  }
  ready = true
  await load()
  const hash = location.hash.replace('#', '')
  if (hash)
    requestAnimationFrame(() => document.getElementById(hash)?.scrollIntoView({ block: 'center' }))
})

onBeforeUnmount(() => {
  document.removeEventListener('click', onDocClick)
  document.removeEventListener('keydown', onKey)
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

async function load() {
  const mine = ++ticket
  loading.value = true
  message.value = ''
  try {
    const [la, zhBook] = await Promise.all([loadLatin(bookId.value), loadZh(bookId.value).catch(() => null)])
    if (mine !== ticket)
      return
    latin.value = la
    zh.value = zhBook
  }
  catch (e) {
    if (mine === ticket)
      message.value = `无法加载：${(e as Error).message}`
  }
  finally {
    if (mine === ticket)
      loading.value = false
  }
}

function go(id: string, c: number) {
  const bookChanged = id !== bookId.value
  bookId.value = id
  chapter.value = c
  openNote.value = null
  try {
    localStorage.setItem(`${KEY}last`, JSON.stringify({ id, c }))
  }
  catch {}
  const url = new URL(location.href)
  url.searchParams.set('b', id)
  url.searchParams.set('c', String(c))
  url.hash = ''
  history.replaceState(null, '', url)
  if (bookChanged)
    load()
  nextTick(() => window.scrollTo({ top: 0 }))
}
const prev = computed(() => {
  if (chapter.value > 1)
    return { id: bookId.value, c: chapter.value - 1 }
  const i = books.value.findIndex((b) => b.id === bookId.value)
  return i > 0 ? { id: books.value[i - 1].id, c: books.value[i - 1].chapters } : null
})
const next = computed(() => {
  if (book.value && chapter.value < book.value.chapters)
    return { id: bookId.value, c: chapter.value + 1 }
  const i = books.value.findIndex((b) => b.id === bookId.value)
  return i >= 0 && i < books.value.length - 1 ? { id: books.value[i + 1].id, c: 1 } : null
})
</script>

<template>
  <main class="bb-page">
    <header class="bb-header">
      <p class="bb-eyebrow">Biblia Sacra</p>
      <h1>圣经</h1>
      <p class="bb-subtitle">
        <span lang="la">Biblia Sacra Vulgatæ Editionis, Sixti V Pontificis Maximi jussu recognita, atque Clementis VIII auctoritate edita</span><br>
        中文：萧静山《新经全集》（1981 年中国天主教教务委员会准本）
      </p>
    </header>

    <section class="bb-tools no-print" aria-label="卷章与显示设置">
      <!-- 窄屏（右侧栏收起时）用的卷目；宽屏时卷目在右侧栏 -->
      <nav class="bb-tabs bb-tabs-inline" aria-label="选择卷">
        <label class="bb-field">
          <span>卷</span>
          <select :value="bookId" aria-label="卷" @change="go(($event.target as HTMLSelectElement).value, 1)">
            <optgroup v-for="g in groups" :key="g.name" :label="g.name">
              <option v-for="b in g.items" :key="b.id" :value="b.id">{{ b.zh }}</option>
            </optgroup>
          </select>
        </label>
      </nav>

      <div class="bb-row">
        <button class="bb-icon" type="button" :disabled="!prev" aria-label="上一章" title="上一章" @click="prev && go(prev.id, prev.c)">
          <span class="i-ri-arrow-left-s-line" aria-hidden="true" />
        </button>
        <label class="bb-field">
          <span>第</span>
          <select :value="chapter" aria-label="章" @change="go(bookId, Number(($event.target as HTMLSelectElement).value))">
            <option v-for="n in chapterNums" :key="n" :value="n">{{ n }}</option>
          </select>
          <span>章</span>
        </label>
        <button class="bb-icon" type="button" :disabled="!next" aria-label="下一章" title="下一章" @click="next && go(next.id, next.c)">
          <span class="i-ri-arrow-right-s-line" aria-hidden="true" />
        </button>
      </div>

      <div class="bb-row">
        <label class="bb-field">
          <span>显示</span>
          <select v-model="display">
            <option value="latin">拉丁</option>
            <option value="chinese" :disabled="!hasZh">中文</option>
            <option value="parallel" :disabled="!hasZh">对照</option>
          </select>
        </label>
        <label class="bb-field">
          <span>拉丁字号</span>
          <input v-model.number="fontScale" type="range" min="0.9" max="1.35" step="0.05">
        </label>
        <label v-if="shownDisplay !== 'latin'" class="bb-field">
          <span>中文字号</span>
          <input v-model.number="zhFontScale" type="range" min="0.9" max="1.35" step="0.05">
        </label>
        <label v-if="shownDisplay === 'parallel'" class="bb-field">
          <span>拉丁栏宽 {{ columnWidth }}%</span>
          <input v-model.number="columnWidth" type="range" min="35" max="65" step="1">
        </label>
      </div>
    </section>

    <!-- 右侧栏：选卷（以后加入思高、希腊文、希伯来文等版本时，在此按约/类分组） -->
    <Teleport v-if="asideReady" to=".yun-aside">
      <nav class="bb-aside no-print" aria-label="选择卷">
        <h2>圣经</h2>
        <template v-for="g in groups" :key="g.name">
          <h3>{{ g.name }}</h3>
          <div class="bb-aside-grid">
            <button v-for="b in g.items" :key="b.id" type="button" :class="{ 'is-current': bookId === b.id }" :title="`${b.zh} · ${b.la}`" :aria-label="b.zh" @click="go(b.id, 1)">
              {{ b.abbr }}
            </button>
          </div>
        </template>
      </nav>
    </Teleport>

    <section v-if="loading && !latin" class="bb-status" role="status" aria-live="polite">正在加载经文……</section>
    <section v-else-if="message" class="bb-status is-error" role="alert">{{ message }}</section>

    <article
      v-if="latin && book"
      class="bb-chapter"
      :class="{ 'is-loading': loading }"
      :style="{ '--bb-font-scale': fontScale, '--bb-zh-font-scale': zhFontScale, '--bb-column-width': `${columnWidth}%` }"
    >
      <header class="bb-chapter-header">
        <h2 lang="la">{{ book.la }}<small>Caput {{ chapter }}</small></h2>
        <p v-if="shownDisplay !== 'latin'" class="bb-title-zh" lang="zh-CN">
          {{ book.zh }}　第{{ cnNum(chapter) }}章<template v-if="zhChapter?.title">　{{ zhChapter.title }}</template>
          <span v-for="n in chapterNotes" :key="n.no" class="bb-fn-wrap">
            <button type="button" class="bb-fn" :aria-expanded="openNote === n.no" :title="refText(n)" @click.stop="toggleNote(n.no)">{{ n.no }}</button>
            <span v-if="openNote === n.no" class="bb-pop" role="note"><b>{{ refText(n) }}</b>{{ n.text }}</span>
          </span>
        </p>
        <p v-if="zhChapter?.intro && shownDisplay !== 'latin'" class="bb-intro" lang="zh-CN">{{ zhChapter.intro }}</p>
        <p v-if="!hasZh" class="bb-note-missing">此章中文尚未录入。</p>
      </header>

      <template v-for="r in rows" :key="r.v">
        <div v-if="r.zh?.h && shownDisplay !== 'latin'" class="bb-heading-row" :class="{ 'bb-parallel': shownDisplay === 'parallel' }">
          <div v-if="shownDisplay === 'parallel'" class="bb-cell" />
          <h3 class="bb-heading" lang="zh-CN">{{ r.zh.h }}</h3>
        </div>
        <div :id="`v${r.v}`" class="bb-verse" :class="{ 'bb-parallel': shownDisplay === 'parallel', 'is-para': r.zh?.pb }">
          <p v-if="shownDisplay !== 'chinese'" class="bb-cell bb-la" lang="la">
            <sup class="bb-num">{{ r.v }}</sup>{{ r.la }}
          </p>
          <p v-if="shownDisplay !== 'latin'" class="bb-cell bb-zh" lang="zh-CN">
            <sup class="bb-num">{{ r.v }}</sup><template v-if="r.zh"><template v-for="(s, i) in glossSegments(r.zh.text, r.zh.g)" :key="i"><small v-if="s.small" class="bb-gloss">{{ s.t }}</small><template v-else>{{ s.t }}</template></template></template>
            <span v-for="n in notesByVerse.get(r.v) ?? []" :key="n.no" class="bb-fn-wrap">
              <button type="button" class="bb-fn" :aria-expanded="openNote === n.no" :title="refText(n)" @click.stop="toggleNote(n.no)">{{ n.no }}</button>
              <span v-if="openNote === n.no" class="bb-pop" role="note"><b>{{ refText(n) }}</b>{{ n.text }}</span>
            </span>
          </p>
        </div>
      </template>

      <section v-if="notes.length && shownDisplay !== 'latin'" class="bb-notes" lang="zh-CN">
        <h3>注释</h3>
        <p v-for="n in notes" :key="n.no">
          <span class="bb-ref"><span class="bb-fn bb-fn-static">{{ n.no }}</span>{{ refText(n) }}</span>{{ n.text }}
        </p>
      </section>

      <nav class="bb-pager no-print" aria-label="章导航">
        <button type="button" :disabled="!prev" @click="prev && go(prev.id, prev.c)">← 上一章</button>
        <button type="button" :disabled="!next" @click="next && go(next.id, next.c)">下一章 →</button>
      </nav>
    </article>
  </main>
</template>

<style scoped>
.bb-page {
  width: min(100%, 64rem);
  margin-inline: auto;
  padding: 1rem clamp(0.75rem, 3vw, 2rem) 3rem;
  background: var(--va-c-bg-opacity, var(--va-c-bg));
  color: var(--va-c-text);
}

.bb-header { margin-bottom: 1.25rem; text-align: center; }
.bb-eyebrow, .bb-subtitle { margin: 0.2rem 0; color: var(--va-c-text-light); }
.bb-eyebrow { font-size: 0.78rem; font-weight: 700; text-transform: uppercase; }
.bb-subtitle { font-size: 0.85rem; line-height: 1.6; }
.bb-header h1 { margin: 0.25rem 0; font-size: clamp(1.7rem, 4vw, 2.35rem); line-height: 1.2; letter-spacing: 0; }

.bb-tools {
  margin-bottom: 1.5rem;
  padding-block: 0.8rem;
  border-block: 1px solid var(--va-c-divider);
  font-family: var(--va-font-sans, system-ui, sans-serif);
  font-size: 0.82rem;
}
.bb-row { display: flex; flex-wrap: wrap; gap: 0.55rem; align-items: center; justify-content: center; }
.bb-tabs-inline + .bb-row, .bb-row + .bb-row { margin-top: 0.55rem; }
.bb-tabs-inline { display: flex; flex-wrap: wrap; gap: 0.4rem; justify-content: center; }
/* 宽屏：卷目在右侧栏，页内这份隐藏 */
@media (min-width: 1280px) {
  .bb-tabs-inline { display: none; }
}
.bb-icon, .bb-pager button {
  min-height: 2.5rem;
  border: 1px solid var(--va-c-divider);
  border-radius: 4px;
  background: var(--va-c-bg);
  color: var(--va-c-text);
  cursor: pointer;
}
.bb-icon { display: inline-grid; width: 2.5rem; padding: 0; place-items: center; font-size: 1.1rem; }
.bb-icon:disabled, .bb-pager button:disabled { cursor: not-allowed; opacity: 0.42; }
.bb-field { display: inline-flex; gap: 0.4rem; align-items: center; }
.bb-field select {
  min-height: 2.5rem;
  padding-inline: 0.55rem;
  border: 1px solid var(--va-c-divider);
  border-radius: 4px;
  background: var(--va-c-bg);
  color: var(--va-c-text);
}
.bb-icon:focus-visible, .bb-page select:focus-visible, .bb-pager button:focus-visible, .bb-fn:focus-visible {
  outline: 3px solid var(--va-c-primary);
  outline-offset: 2px;
}

.bb-status { padding: 1rem; text-align: center; color: var(--va-c-text-light); }
.bb-status.is-error { color: #b3261e; }

.bb-chapter.is-loading { opacity: 0.6; }
.bb-chapter-header { margin-bottom: 1.2rem; text-align: center; }
.bb-chapter-header h2 { margin: 0; font-size: 1.35rem; line-height: 1.3; letter-spacing: 0; }
.bb-chapter-header h2 small { margin-left: 0.6em; color: var(--va-c-text-light); font-size: 0.8em; font-weight: 400; }
.bb-title-zh { margin: 0.3rem 0 0; font-size: calc(1.05rem * var(--bb-zh-font-scale, 1)); }
.bb-intro { margin: 0.3rem 0 0; color: var(--va-c-text-light); font-size: calc(0.85rem * var(--bb-zh-font-scale, 1)); }
.bb-note-missing { margin: 0.4rem 0 0; color: var(--va-c-text-light); font-size: 0.85rem; }

.bb-verse { margin: 0 0 0.35rem; }
.bb-verse.is-para { margin-top: 0.9rem; }
.bb-parallel {
  display: grid;
  grid-template-columns: minmax(0, var(--bb-column-width, 50%)) minmax(0, 1fr);
  gap: 0 1.4rem;
  align-items: start;
}
.bb-cell { margin: 0; }
/* 诗体：拉丁文里的“/”已在数据里换成换行；续行缩进一点 */
.bb-la { white-space: pre-line; font-size: calc(1rem * var(--bb-font-scale, 1)); line-height: 1.7; }
.bb-zh { font-size: calc(1rem * var(--bb-zh-font-scale, 1)); line-height: 1.85; }
.bb-num { margin-right: 0.3em; color: var(--va-c-text-light); font-size: 0.7em; font-family: var(--va-font-sans, system-ui, sans-serif); }
.bb-gloss { color: var(--va-c-text-light); font-size: 0.82em; }
.bb-heading-row { margin-top: 1.1rem; }
.bb-heading { margin: 0; color: #6d3530; font-size: calc(0.95rem * var(--bb-zh-font-scale, 1)); font-weight: 700; letter-spacing: 0; }
@media (max-width: 40rem) {
  .bb-parallel { grid-template-columns: 1fr; }
  .bb-parallel > .bb-zh { margin-bottom: 0.7rem; padding-left: 0.8rem; border-left: 2px solid var(--va-c-divider); }
}

/* 注释记号：节末右上角的小数字，点开注释框 */
.bb-fn-wrap { position: relative; display: inline-block; }
.bb-fn {
  margin-left: 0.15em;
  padding: 0 0.3em;
  min-width: 1.1em;
  border: 1px solid var(--va-c-primary);
  border-radius: 999px;
  background: transparent;
  color: var(--va-c-primary);
  font: 700 0.62rem/1.35 var(--va-font-sans, system-ui, sans-serif);
  vertical-align: super;
  cursor: pointer;
}
.bb-fn[aria-expanded='true'], .bb-fn-static { background: var(--va-c-primary); color: #fff; }
.bb-fn-static { display: inline-block; margin: 0 0.5em 0 0; vertical-align: baseline; cursor: default; }
.bb-pop {
  position: absolute;
  z-index: 20;
  top: 1.7em;
  left: -1rem;
  width: min(24rem, 78vw);
  padding: 0.7rem 0.85rem;
  border: 1px solid var(--va-c-divider);
  border-radius: 6px;
  background: var(--va-c-bg);
  box-shadow: 0 6px 22px rgba(0, 0, 0, 0.18);
  color: var(--va-c-text);
  font-size: calc(0.88rem * var(--bb-zh-font-scale, 1));
  line-height: 1.75;
  text-align: left;
  white-space: pre-line;
}
.bb-pop b { display: block; margin-bottom: 0.25rem; color: var(--va-c-primary); font-size: 0.85em; }

.bb-notes { margin-top: 2rem; padding-top: 0.8rem; border-top: 1px solid var(--va-c-divider); font-size: calc(0.9rem * var(--bb-zh-font-scale, 1)); line-height: 1.8; color: var(--va-c-text-light); }
.bb-notes h3 { margin: 0 0 0.4rem; font-size: 1rem; letter-spacing: 0; }
.bb-notes p { margin: 0 0 0.6rem; white-space: pre-line; }
.bb-ref { margin-right: 0.6em; font-weight: 700; color: var(--va-c-text); }

.bb-pager { display: flex; justify-content: space-between; margin-top: 2rem; }
.bb-pager button { padding-inline: 1rem; }

/* 右侧栏选卷（Teleport 进 .yun-aside，故用 :global） */
:global(.bb-aside) { width: 100%; padding: 0.5rem 0.9rem 1rem; }
:global(.bb-aside h2) { margin: 0 0 0.6rem; font-size: 1.15rem; letter-spacing: 0; }
:global(.bb-aside h3) { margin: 0.8rem 0 0.4rem; color: var(--va-c-text-light); font-size: 0.85rem; font-weight: 600; letter-spacing: 0; }
:global(.bb-aside-grid) { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 0.4rem; }
:global(.bb-aside-grid button) {
  min-height: 2.4rem;
  border: 1px solid transparent;
  border-radius: 4px;
  background: transparent;
  color: var(--va-c-text);
  font-size: 0.9rem;
  cursor: pointer;
}
:global(.bb-aside-grid button:hover) { background: var(--va-c-bg-soft, rgba(127, 127, 127, 0.12)); }
:global(.bb-aside-grid button.is-current) { background: var(--va-c-primary); color: #fff; }
</style>
