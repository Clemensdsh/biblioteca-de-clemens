<script setup lang="ts">
// 圣经：拉丁（西斯笃克肋孟武加大）× 中文（萧静山《新经全集》）对照。目前只有四福音。
// 版式、工具栏、字号/栏宽/显示方式的保存方式照时辰礼仪页（pages/liturgia-horarum/index.vue）。
// 数据层见 features/biblia/data.ts；说明见 docs/status/bible-xiao.md。
import { useHead } from '@unhead/vue'
import { computed, onMounted, ref, watch } from 'vue'
import { chapterRows, glossSegments, loadBooks, loadLatin, loadZh, type BookInfo, type LatinBook, type ZhBook } from '../../features/biblia/data'

useHead({
  title: '圣经（武加大 · 萧译）',
  htmlAttrs: { lang: 'zh-CN' },
  meta: [{ name: 'robots', content: 'noindex' }],
})

type Display = 'latin' | 'chinese' | 'parallel'
const KEY = 'biblia.'

const books = ref<BookInfo[]>([])
const bookId = ref('mt')
const chapter = ref(1)
const display = ref<Display>('parallel')
const fontScale = ref(1)
const zhFontScale = ref(1)
const columnWidth = ref(50)
const latin = ref<LatinBook | null>(null)
const zh = ref<ZhBook | null>(null)
const loading = ref(true)
const message = ref('')
let ready = false
let ticket = 0

const book = computed(() => books.value.find((b) => b.id === bookId.value))
const rows = computed(() => (latin.value ? chapterRows(latin.value, zh.value, chapter.value) : []))
const zhChapter = computed(() => zh.value?.chapters.find((c) => c.n === chapter.value))
const hasZh = computed(() => !!zhChapter.value?.verses.length)
const shownDisplay = computed<Display>(() => (hasZh.value ? display.value : 'latin'))
const chapterNums = computed(() => Array.from({ length: book.value?.chapters ?? 0 }, (_, i) => i + 1))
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

onMounted(async () => {
  const q = new URLSearchParams(location.search)
  try {
    fontScale.value = clamp(Number(localStorage.getItem(`${KEY}font`) ?? localStorage.getItem('liturgiaHorarum.font')), 0.9, 1.35, 1)
    zhFontScale.value = clamp(Number(localStorage.getItem(`${KEY}zhFont`) ?? localStorage.getItem('liturgiaHorarum.zhFont')), 0.9, 1.35, 1)
    columnWidth.value = clamp(Number(localStorage.getItem(`${KEY}columnWidth`) ?? localStorage.getItem('liturgiaHorarum.columnWidth')), 35, 65, 50)
    const d = localStorage.getItem(`${KEY}display`) ?? localStorage.getItem('liturgiaHorarum.display')
    if (d === 'latin' || d === 'chinese' || d === 'parallel')
      display.value = d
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
  const qb = q.get('b')
  if (qb && books.value.some((b) => b.id === qb))
    bookId.value = qb
  const qc = Number(q.get('c'))
  if (Number.isInteger(qc) && qc >= 1 && qc <= (book.value?.chapters ?? 1))
    chapter.value = qc
  ready = true
  await load()
  const hash = location.hash.replace('#', '')
  if (hash)
    requestAnimationFrame(() => document.getElementById(hash)?.scrollIntoView({ block: 'center' }))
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
  const url = new URL(location.href)
  url.searchParams.set('b', id)
  url.searchParams.set('c', String(c))
  url.hash = ''
  history.replaceState(null, '', url)
  if (bookChanged)
    load()
  window.scrollTo({ top: 0 })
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
const refText = (a: number | null, b: number | null) => (a == null ? '本章' : a === b ? `${a}` : `${a}—${b}`)
</script>

<template>
  <main class="bb-page">
    <header class="bb-header">
      <p class="bb-eyebrow">Biblia Sacra · Vulgata Clementina</p>
      <h1>圣经</h1>
      <p class="bb-subtitle">拉丁：西斯笃克肋孟武加大；中文：萧静山《新经全集》（1981 年中国天主教教务委员会准本）</p>
    </header>

    <section class="bb-tools no-print" aria-label="卷章与显示设置">
      <nav class="bb-tabs" aria-label="选择卷">
        <button
          v-for="b in books"
          :key="b.id"
          type="button"
          :class="{ 'is-current': bookId === b.id }"
          :aria-current="bookId === b.id ? 'page' : undefined"
          @click="go(b.id, 1)"
        >
          <span lang="la">{{ b.la.replace('Evangelium secundum ', '') }}</span><small>{{ b.zh }}</small>
        </button>
      </nav>

      <div class="bb-row">
        <button class="bb-icon" type="button" :disabled="!prev" aria-label="上一章" title="上一章" @click="prev && go(prev.id, prev.c)">
          <span class="i-ri-arrow-left-s-line" aria-hidden="true" />
        </button>
        <label class="bb-field">
          <span>章</span>
          <select :value="chapter" @change="go(bookId, Number(($event.target as HTMLSelectElement).value))">
            <option v-for="n in chapterNums" :key="n" :value="n">{{ n }}</option>
          </select>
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
        </p>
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
          </p>
        </div>
      </template>

      <section v-if="zhChapter?.notes.length && shownDisplay !== 'latin'" class="bb-notes" lang="zh-CN">
        <h3>注释</h3>
        <p v-for="(n, i) in zhChapter.notes" :key="i">
          <a v-if="n.a != null" class="bb-ref" :href="`#v${n.a}`">{{ refText(n.a, n.b) }}</a><span v-else class="bb-ref">本章</span>{{ n.text }}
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
.bb-subtitle { font-size: 0.85rem; }
.bb-header h1 { margin: 0.25rem 0; font-size: clamp(1.7rem, 4vw, 2.35rem); line-height: 1.2; letter-spacing: 0; }

.bb-tools {
  margin-bottom: 1.5rem;
  padding-block: 0.8rem;
  border-block: 1px solid var(--va-c-divider);
  font-family: var(--va-font-sans, system-ui, sans-serif);
  font-size: 0.82rem;
}
.bb-row { display: flex; flex-wrap: wrap; gap: 0.55rem; align-items: center; justify-content: center; }
.bb-tabs + .bb-row, .bb-row + .bb-row { margin-top: 0.55rem; }
.bb-tabs { display: flex; flex-wrap: wrap; gap: 0.4rem; justify-content: center; }
.bb-tabs button, .bb-icon, .bb-pager button {
  min-height: 2.5rem;
  border: 1px solid var(--va-c-divider);
  border-radius: 4px;
  background: var(--va-c-bg);
  color: var(--va-c-text);
  cursor: pointer;
}
.bb-tabs button { display: grid; padding: 0.2rem 0.8rem; text-align: center; line-height: 1.25; }
.bb-tabs button small { color: var(--va-c-text-light); }
.bb-tabs button.is-current { border-color: var(--va-c-primary); font-weight: 700; }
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
.bb-tabs button:focus-visible, .bb-icon:focus-visible, .bb-page select:focus-visible, .bb-pager button:focus-visible {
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
.bb-la { font-size: calc(1rem * var(--bb-font-scale, 1)); line-height: 1.7; }
.bb-zh { font-size: calc(1rem * var(--bb-zh-font-scale, 1)); line-height: 1.85; }
.bb-num { margin-right: 0.3em; color: var(--va-c-text-light); font-size: 0.7em; font-family: var(--va-font-sans, system-ui, sans-serif); }
.bb-gloss { color: var(--va-c-text-light); font-size: 0.82em; }
.bb-heading-row { margin-top: 1.1rem; }
.bb-heading { margin: 0; color: #6d3530; font-size: calc(0.95rem * var(--bb-zh-font-scale, 1)); font-weight: 700; letter-spacing: 0; }
@media (max-width: 40rem) {
  .bb-parallel { grid-template-columns: 1fr; }
  .bb-parallel > .bb-zh { margin-bottom: 0.7rem; padding-left: 0.8rem; border-left: 2px solid var(--va-c-divider); }
}

.bb-notes { margin-top: 2rem; padding-top: 0.8rem; border-top: 1px solid var(--va-c-divider); font-size: calc(0.9rem * var(--bb-zh-font-scale, 1)); line-height: 1.8; color: var(--va-c-text-light); }
.bb-notes h3 { margin: 0 0 0.4rem; font-size: 1rem; letter-spacing: 0; }
.bb-notes p { margin: 0 0 0.5rem; white-space: pre-line; }
.bb-ref { margin-right: 0.5em; font-weight: 700; color: var(--va-c-text); text-decoration: none; }

.bb-pager { display: flex; justify-content: space-between; margin-top: 2rem; }
.bb-pager button { padding-inline: 1rem; }
</style>
