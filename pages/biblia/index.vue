<script setup lang="ts">
// 圣经：左右两栏各选一个版本（拉丁克肋孟武加大、萧静山《新经全集》、思高圣经），可选同一版本，也可一栏选“空”变成单栏。
// 第一次进入：左栏拉丁、右栏新经全集，若望福音第 1 章；之后记住上次的选择。目前只有新约。
// 版式、工具栏、字号/栏宽的保存方式照时辰礼仪页（pages/liturgia-horarum/index.vue）。
// 卷目放在右侧栏（.yun-aside）里；窄屏侧栏收起时，页内有一个下拉选单。
// 数据层见 features/biblia/data.ts；说明见 docs/status/bible-xiao.md。
import { useHead } from '@unhead/vue'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import {
  chapterOf, chapterRows, DEFAULT_LEFT, DEFAULT_RIGHT, glossSegments, loadBooks, loadFeatures, loadVersion, nameOfBook, NONE_LABEL, VERSIONS,
  type BookInfo, type Features, type Naming, type Side, type VBook, type VersionId, type ZhNote,
} from '../../features/biblia/data'
import { loadGlossaChapter, type GlossaChapter } from '../../features/biblia/glossa'
import { isWord, loadLaChapter, loadLaDict, morphZh, type LaChapter, type LaGloss, type LaToken } from '../../features/biblia/latinMorph'

useHead({
  title: '圣经',
  htmlAttrs: { lang: 'zh-CN' },
  meta: [{ name: 'robots', content: 'noindex' }],
})

const KEY = 'biblia.'
const DEFAULT = { id: 'jo', c: 1 } // 第一次进入：若望福音第 1 章

const books = ref<BookInfo[]>([])
const bookId = ref(DEFAULT.id)
const chapter = ref(DEFAULT.c)
const left = ref<Side>(DEFAULT_LEFT)
const right = ref<Side>(DEFAULT_RIGHT)
const fontScale = ref(1.2)
const zhFontScale = ref(1.2)
const columnWidth = ref(53)
const vbooks = ref<[VBook | null, VBook | null]>([null, null])
const loading = ref(true)
const message = ref('')
const asideReady = ref(false)
/** 卷名用语：auto＝随所选版本（先看左栏、再看右栏的中文版本：和合本用新教用语，其余用思高用语） */
const naming = ref<'auto' | Naming>('auto')
const openNote = ref<string | null>(null)
/** 拉丁逐词：开关、当前章的逐词数据、释义词典、词义卡片 */
const features = ref<Features>({ interlinearLa: [], glossa: [] })
/** 这一卷有没有逐词/Glossa 数据：没有就不显示开关，并当作关闭（开关的偏好另存，补上数据的卷会恢复） */
const interAvail = computed(() => features.value.interlinearLa.includes(bookId.value))
const glossaAvail = computed(() => features.value.glossa.includes(bookId.value))
const interlinear = ref(false)
const laChapter = ref<LaChapter | null>(null)
const laDict = ref<Record<string, LaGloss> | null>(null)
const card = ref<{ tok: LaToken, x: number, y: number, pinned: boolean } | null>(null)
/** Glossa Ordinaria（试验）：开关、当前章数据；勾选后在拉丁经文所在行的下面以缩进的整段显示 */
const glossa = ref(false)
const glossaChapter = ref<GlossaChapter | null>(null)

let ready = false
let ticket = 0

const book = computed(() => books.value.find((b) => b.id === bookId.value))
const sides = computed<Side[]>(() => [left.value, right.value])
const active = computed(() => [0, 1].filter((i) => sides.value[i] !== 'none'))
const twoCols = computed(() => active.value.length === 2)
const langOf = (i: number) => VERSIONS.find((v) => v.id === sides.value[i])?.lang ?? 'zh-CN'
const labelOf = (i: number) => VERSIONS.find((v) => v.id === sides.value[i])?.label ?? ''
const anyLatin = computed(() => active.value.some((i) => langOf(i) === 'la'))
const anyGreek = computed(() => active.value.some((i) => langOf(i) === 'grc'))
const anyWest = computed(() => anyLatin.value || anyGreek.value)
const isZh = (i: number) => langOf(i) === 'zh-CN'
const anyZh = computed(() => active.value.some(isZh))
/** 实际采用的卷名用语 */
const scheme = computed<Naming>(() => {
  if (naming.value !== 'auto')
    return naming.value
  const zhSide = active.value.find(isZh)
  return zhSide != null && sides.value[zhSide] === 'cuv' ? 'cuv' : 'sigao'
})
const nameOf = (b: BookInfo) => nameOfBook(b, scheme.value)
const rows = computed(() => chapterRows(active.value.includes(0) ? vbooks.value[0] : null, active.value.includes(1) ? vbooks.value[1] : null, chapter.value))
const chapters = computed(() => [0, 1].map((i) => (sides.value[i] === 'none' ? undefined : chapterOf(vbooks.value[i], chapter.value))))
const chapterNums = computed(() => Array.from({ length: book.value?.chapters ?? 0 }, (_, i) => i + 1))
/** 章标题用的中文卷名：取第一个中文栏所选版本自己的卷名（萧译“宗徒行实”、思高“宗徒大事录”） */
const zhName = computed(() => {
  const i = active.value.find(isZh)
  return (i != null ? vbooks.value[i]?.name : null) ?? (book.value ? nameOf(book.value).zh : '')
})
/** 原书印在章标题行上的大标题：在正文里作为大标题显示（不放进顶部的“卷名 第几章”），放在印有它的那个中文栏里 */
const majorTitle = computed(() => {
  const i = active.value.find((k) => isZh(k) && chapters.value[k]?.title)
  return i != null ? { i, text: chapters.value[i]!.title! } : null
})
const zhIntro = computed(() => {
  const i = active.value.find((k) => langOf(k) !== 'la')
  return i != null ? chapters.value[i]?.intro : undefined
})
const missing = computed(() => active.value.filter((i) => !chapters.value[i]?.verses.length).map((i) => labelOf(i)))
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

/** 卷目按组排列；简称取自 books.json 的 abbr */
const groups = computed(() => {
  const out: Array<{ name: string, items: BookInfo[] }> = []
  for (const b of books.value) {
    const g = out[out.length - 1]
    const gn = nameOf(b).group
    if (g && g.name === gn)
      g.items.push(b)
    else
      out.push({ name: gn, items: [b] })
  }
  return out
})

/** 各栏的注释，编号 1…n；a 为空的是全章总注，记号挂在章标题上 */
type N = ZhNote & { no: number, key: string }
const notes = computed<N[][]>(() => [0, 1].map((i) => (chapters.value[i]?.notes ?? []).map((n, k) => ({ ...n, no: k + 1, key: `${i}-${k + 1}` }))))
const notesByVerse = computed(() => notes.value.map((list) => {
  const m = new Map<number, N[]>()
  for (const n of list) {
    if (n.a != null)
      m.set(n.a, [...(m.get(n.a) ?? []), n])
  }
  return m
}))
const refText = (n: ZhNote) => (n.a == null ? '全章总注' : n.a === n.b ? `第 ${n.a} 节注释` : `第 ${n.a}—${n.b} 节注释`)
const popPos = ref<{ x: number, y: number, above: boolean } | null>(null)
const openNoteData = computed(() => (openNote.value ? notes.value.flat().find((n) => n.key === openNote.value) : undefined))
const popStyle = computed(() => (popPos.value ? (popPos.value.above ? { left: `${popPos.value.x}px`, bottom: `${popPos.value.y}px` } : { left: `${popPos.value.x}px`, top: `${popPos.value.y}px` }) : {}))
/** 注释框：固定定位、限制在视口内（靠近右缘或下缘时自动左移/翻到记号上方），避免被右侧栏或屏幕边缘截掉 */
function toggleNote(key: string, e: MouseEvent) {
  if (openNote.value === key) {
    openNote.value = null
    return
  }
  const r = (e.currentTarget as HTMLElement).getBoundingClientRect()
  const w = Math.min(384, window.innerWidth - 16)
  const above = r.bottom > window.innerHeight * 0.55
  popPos.value = { x: Math.max(8, Math.min(r.left - 16, window.innerWidth - w - 8)), y: above ? window.innerHeight - r.top + 6 : r.bottom + 6, above }
  openNote.value = key
}
const closeNote = () => { openNote.value = null }
const onDocClick = (e: MouseEvent) => {
  const el = e.target as HTMLElement
  if (openNote.value != null && !el.closest('.bb-fn-wrap') && !el.closest('.bb-pop'))
    openNote.value = null
  if (card.value?.pinned && !el.closest('.bb-card') && !el.closest('[data-w]'))
    card.value = null
}
const onKey = (e: KeyboardEvent) => {
  if (e.key === 'Escape') {
    openNote.value = null
    card.value = null
  }
}

/** 拉丁逐词：只在某一栏选了拉丁本、且这一章有逐词数据时生效 */
const latinSide = computed(() => sides.value.findIndex((s) => s === 'vulg'))
const interOn = computed(() => interlinear.value && interAvail.value && latinSide.value >= 0 && !!laChapter.value)
const laVerse = (v: number) => (interOn.value ? laChapter.value!.verses.find((x) => x.v === v) : undefined)
const glossOf = (t: LaToken) => laDict.value?.[t.l]
async function loadInter() {
  if (!interlinear.value || !interAvail.value || latinSide.value < 0) {
    laChapter.value = null
    return
  }
  const [ch, dict] = await Promise.all([loadLaChapter(bookId.value, chapter.value).catch(() => null), laDict.value ? Promise.resolve(laDict.value) : loadLaDict().catch(() => null)])
  laChapter.value = ch
  laDict.value = dict
}
watch([interlinear, bookId, chapter, left, right], () => {
  card.value = null
  if (ready)
    loadInter()
  try {
    localStorage.setItem(`${KEY}interlinear`, interlinear.value ? '1' : '0')
  }
  catch {}
})

/** 词义卡片：单例；悬停预览，点击钉住（再点或点空白处关闭），事件委托在栏容器上 */
function tokenFrom(e: Event): { tok: LaToken, el: HTMLElement } | null {
  const el = (e.target as HTMLElement).closest<HTMLElement>('[data-w]')
  if (!el || !laChapter.value)
    return null
  const [v, li, ti] = el.dataset.w!.split('.').map(Number)
  const tok = laChapter.value.verses.find((x) => x.v === v)?.lines[li]?.[ti]
  return tok ? { tok, el } : null
}
function placeCard(el: HTMLElement, tok: LaToken, pinned: boolean) {
  const r = el.getBoundingClientRect()
  const w = Math.min(320, window.innerWidth - 16)
  card.value = { tok, x: Math.max(8, Math.min(r.left, window.innerWidth - w - 8)), y: r.bottom + 6, pinned }
}
function onWordOver(e: MouseEvent) {
  if (card.value?.pinned)
    return
  const h = tokenFrom(e)
  if (h)
    placeCard(h.el, h.tok, false)
}
function onWordOut(e: MouseEvent) {
  if (!card.value?.pinned && !(e.relatedTarget as HTMLElement | null)?.closest?.('[data-w]'))
    card.value = null
}
function onWordClick(e: MouseEvent) {
  const h = tokenFrom(e)
  if (!h)
    return
  e.stopPropagation()
  if (card.value?.pinned && card.value.tok === h.tok)
    card.value = null
  else
    placeCard(h.el, h.tok, true)
}

const glossaOn = computed(() => glossa.value && glossaAvail.value && latinSide.value >= 0 && !!glossaChapter.value)
const glossaByVerse = computed(() => new Map((glossaChapter.value?.verses ?? []).map((v) => [v.v, v])))
async function loadGlossa() {
  glossaChapter.value = glossa.value && glossaAvail.value && latinSide.value >= 0 ? await loadGlossaChapter(bookId.value, chapter.value) : null
}
watch([glossa, bookId, chapter, left, right], () => {
  if (ready)
    loadGlossa()
  try {
    localStorage.setItem(`${KEY}glossa`, glossa.value ? '1' : '0')
  }
  catch {}
})

const isNaming = (s: string | null): s is 'auto' | Naming => s === 'auto' || s === 'sigao' || s === 'cuv'
const isSide = (s: string | null): s is Side => s === 'none' || VERSIONS.some((v) => v.id === s)

onMounted(async () => {
  asideReady.value = !!document.querySelector('.yun-aside')
  document.addEventListener('click', onDocClick)
  document.addEventListener('keydown', onKey)
  window.addEventListener('scroll', closeNote, { passive: true })
  const q = new URLSearchParams(location.search)
  let last: { id: string, c: number } | null = null
  try {
    // 缺省：拉丁字号 1.2、中文字号 1.2、左栏宽 53%（不再沿用时辰礼仪页的设置）
    fontScale.value = clamp(Number(localStorage.getItem(`${KEY}font`) ?? 1.2), 0.9, 1.35, 1.2)
    zhFontScale.value = clamp(Number(localStorage.getItem(`${KEY}zhFont`) ?? 1.2), 0.9, 1.35, 1.2)
    columnWidth.value = clamp(Number(localStorage.getItem(`${KEY}columnWidth`) ?? 53), 35, 65, 53)
    const l = localStorage.getItem(`${KEY}left`)
    const r = localStorage.getItem(`${KEY}right`)
    if (isSide(l) && isSide(r) && !(l === 'none' && r === 'none')) {
      left.value = l
      right.value = r
    }
    last = JSON.parse(localStorage.getItem(`${KEY}last`) ?? 'null')
    interlinear.value = localStorage.getItem(`${KEY}interlinear`) === '1'
    glossa.value = localStorage.getItem(`${KEY}glossa`) === '1'
    const nm = localStorage.getItem(`${KEY}naming`)
    if (isNaming(nm))
      naming.value = nm
  }
  catch {}
  // 网址参数 ?l=vulg&r=sigao 优先（none 表示空）
  const ql = q.get('l')
  const qr = q.get('r')
  if (isSide(ql) && isSide(qr) && !(ql === 'none' && qr === 'none')) {
    left.value = ql
    right.value = qr
  }
  try {
    ;[books.value, features.value] = await Promise.all([loadBooks(), loadFeatures()])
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
  loadInter()
  loadGlossa()
  const hash = location.hash.replace('#', '')
  if (hash)
    requestAnimationFrame(() => document.getElementById(hash)?.scrollIntoView({ block: 'center' }))
})

onBeforeUnmount(() => {
  document.removeEventListener('click', onDocClick)
  document.removeEventListener('keydown', onKey)
  window.removeEventListener('scroll', closeNote)
})

watch([fontScale, zhFontScale, columnWidth, left, right, naming], () => {
  if (!ready)
    return
  try {
    localStorage.setItem(`${KEY}font`, String(fontScale.value))
    localStorage.setItem(`${KEY}zhFont`, String(zhFontScale.value))
    localStorage.setItem(`${KEY}columnWidth`, String(columnWidth.value))
    localStorage.setItem(`${KEY}left`, left.value)
    localStorage.setItem(`${KEY}right`, right.value)
    localStorage.setItem(`${KEY}naming`, naming.value)
  }
  catch {}
  syncUrl()
})

// 两栏都选“空”没有意义：退回刚才的选择
watch([left, right], ([l, r], [pl, pr]) => {
  if (l === 'none' && r === 'none') {
    if (l !== pl)
      left.value = pl
    else
      right.value = pr
    return
  }
  if (ready && (l !== pl || r !== pr))
    load()
})

async function load() {
  const mine = ++ticket
  loading.value = true
  message.value = ''
  try {
    const get = (s: Side) => (s === 'none' ? Promise.resolve(null) : loadVersion(s as VersionId, bookId.value).catch(() => null))
    const [a, b] = await Promise.all([get(left.value), get(right.value)])
    if (mine !== ticket)
      return
    vbooks.value = [a, b]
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

function syncUrl() {
  const url = new URL(location.href)
  url.searchParams.set('b', bookId.value)
  url.searchParams.set('c', String(chapter.value))
  url.searchParams.set('l', left.value)
  url.searchParams.set('r', right.value)
  url.hash = ''
  history.replaceState(null, '', url)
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
  syncUrl()
  if (bookChanged)
    load()
  nextTick(() => window.scrollTo({ top: 0 }))
}
function swap() {
  const l = left.value
  left.value = right.value
  right.value = l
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
        中文：萧静山《新经全集》（1981 年中国天主教教务委员会准本）、思高圣经、官话和合本（1919）
      </p>
      <p class="bb-credit">
        希腊文：<a href="https://github.com/LogosBible/SBLGNT" target="_blank" rel="noopener">SBL Greek New Testament</a> © 2010 Society of Biblical Literature and Logos Bible Software（CC BY 4.0，已略去校勘记号；约 7:53–8:11 据 Nestle 1904 补入）；
        和合本数据：<a href="https://github.com/Ezra-Zhao/bible-cuv-dataset" target="_blank" rel="noopener">bible-cuv-dataset</a>（CC BY 4.0，圣经公会电子本字形）。和合本为新教译本，列入仅供对照。
        Glossa Ordinaria（中世纪标准注释）：Migne《拉丁教父全集》第 113–114 卷所载 1880 年版（题为 Walafrid Strabo 作，实为后世集成的晚期通行本，不是校勘本），拉丁文据 <a href="https://ebible.org/find/details.php?id=latVUC" target="_blank" rel="noopener">eBible.org 的 latVUC 数据</a>（公有领域）；中文为机器试译，待校。
      </p>
    </header>

    <section class="bb-tools no-print" aria-label="卷章与版本设置">
      <!-- 窄屏（右侧栏收起时）用的卷目；宽屏时卷目在右侧栏 -->
      <nav class="bb-tabs bb-tabs-inline" aria-label="选择卷">
        <label class="bb-field">
          <span>卷</span>
          <select :value="bookId" aria-label="卷" @change="go(($event.target as HTMLSelectElement).value, 1)">
            <optgroup v-for="g in groups" :key="g.name" :label="g.name">
              <option v-for="b in g.items" :key="b.id" :value="b.id">{{ nameOf(b).zh }}</option>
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
          <span>左栏</span>
          <select v-model="left" aria-label="左栏版本">
            <option v-for="v in VERSIONS" :key="v.id" :value="v.id">{{ v.label }}</option>
            <option value="none">{{ NONE_LABEL }}</option>
          </select>
        </label>
        <button class="bb-icon" type="button" aria-label="左右栏对调" title="左右栏对调" @click="swap">
          <span class="i-ri-arrow-left-right-line" aria-hidden="true" />
        </button>
        <label class="bb-field">
          <span>右栏</span>
          <select v-model="right" aria-label="右栏版本">
            <option v-for="v in VERSIONS" :key="v.id" :value="v.id">{{ v.label }}</option>
            <option value="none">{{ NONE_LABEL }}</option>
          </select>
        </label>
      </div>

      <div class="bb-row">
        <label class="bb-field" title="右侧卷目的卷名、简称和分组用哪套用语。随版本：取左栏的中文版本（左栏不是中文就取右栏的），是和合本就用和合本用语，否则用思高用语；左右都是中文时以左栏为准，也可手动指定">
          <span>卷名用语</span>
          <select v-model="naming" aria-label="卷名用语">
            <option value="auto">随版本（当前：{{ scheme === 'cuv' ? '和合本' : '思高' }}）</option>
            <option value="sigao">思高（天主教）</option>
            <option value="cuv">和合本（新教）</option>
          </select>
        </label>
        <label v-if="latinSide >= 0 && glossaAvail" class="bb-field bb-check" title="在有注释的节下面缩进显示中世纪标准注释 Glossa Ordinaria（中文试译＋拉丁原文）。目前只有玛窦福音（试验）">
          <input v-model="glossa" type="checkbox">
          <span>Glossa Ordinaria注释（试验）</span>
        </label>
        <label v-if="latinSide >= 0 && interAvail" class="bb-field bb-check" title="拉丁原文每词下显示中文简义，悬停或点击看词元与词形（试验，机器生成）">
          <input v-model="interlinear" type="checkbox">
          <span>拉丁逐词（试验）</span>
        </label>
        <label v-if="anyWest" class="bb-field">
          <span>拉丁字号</span>
          <input v-model.number="fontScale" type="range" min="0.9" max="1.35" step="0.05">
        </label>
        <label v-if="anyZh" class="bb-field">
          <span>中文字号</span>
          <input v-model.number="zhFontScale" type="range" min="0.9" max="1.35" step="0.05">
        </label>
        <label v-if="twoCols" class="bb-field">
          <span>左栏宽度 {{ columnWidth }}%</span>
          <input v-model.number="columnWidth" type="range" min="35" max="65" step="1">
        </label>
      </div>
    </section>

    <!-- 右侧栏：选卷（以后加入希腊文、希伯来文等版本时，在此按约/类分组） -->
    <Teleport v-if="asideReady" to=".yun-aside">
      <nav class="bb-aside no-print" aria-label="选择卷">
        <h2>圣经</h2>
        <template v-for="g in groups" :key="g.name">
          <h3>{{ g.name }}</h3>
          <div class="bb-aside-grid">
            <button v-for="b in g.items" :key="b.id" type="button" :class="{ 'is-current': bookId === b.id }" :title="`${nameOf(b).zh} · ${b.la}`" :aria-label="nameOf(b).zh" @click="go(b.id, 1)">
              {{ nameOf(b).abbr }}
            </button>
          </div>
        </template>
      </nav>
    </Teleport>

    <!-- 词义卡片（单例） -->
    <div v-if="card" class="bb-card no-print" :style="{ left: `${card.x}px`, top: `${card.y}px` }" role="tooltip">
      <p class="bb-card-t"><span lang="la">{{ card.tok.t }}</span><small v-if="card.tok.l.toLowerCase() !== card.tok.t.toLowerCase()"> ← <span lang="la">{{ card.tok.l }}</span></small></p>
      <p class="bb-card-g">{{ glossOf(card.tok)?.g ?? '（暂无释义）' }}<small v-if="glossOf(card.tok)?.n">　{{ glossOf(card.tok)?.n }}</small></p>
      <p class="bb-card-m">{{ morphZh(card.tok.p, card.tok.m) }}</p>
      <p v-if="card.tok.u" class="bb-card-u">两个标注模型意见不一致，词性与词形仅供参考</p>
    </div>

    <div v-if="openNoteData" class="bb-pop no-print" :style="popStyle" role="note"><b>{{ refText(openNoteData) }}</b>{{ openNoteData.text }}</div>

    <section v-if="loading && !vbooks[0] && !vbooks[1]" class="bb-status" role="status" aria-live="polite">正在加载经文……</section>
    <section v-else-if="message" class="bb-status is-error" role="alert">{{ message }}</section>

    <article
      v-if="book && (vbooks[0] || vbooks[1] || !loading)"
      class="bb-chapter"
      :class="{ 'is-loading': loading }"
      :style="{ '--bb-font-scale': fontScale, '--bb-zh-font-scale': zhFontScale, '--bb-column-width': `${columnWidth}%` }"
    >
      <header class="bb-chapter-header">
        <h2 v-if="anyLatin" lang="la">{{ book.la }}<small>Caput {{ chapter }}</small></h2>
        <h2 v-else-if="anyGreek" lang="grc">{{ vbooks[active.find((k) => langOf(k) === 'grc')!]?.name }}<small>κεφ. {{ chapter }}</small></h2>
        <p v-if="anyZh" class="bb-title-zh" lang="zh-CN">
          {{ zhName }}　第{{ cnNum(chapter) }}章
          <template v-for="i in active" :key="`t${i}`">
            <span v-for="n in notes[i].filter((x) => x.a == null)" :key="n.key" class="bb-fn-wrap">
              <button type="button" class="bb-fn" :aria-expanded="openNote === n.key" :title="refText(n)" @click.stop="toggleNote(n.key, $event)">{{ n.no }}</button>
            </span>
          </template>
        </p>
        <p v-if="zhIntro && anyZh" class="bb-intro" lang="zh-CN">{{ zhIntro }}</p>
        <p v-if="!loading && missing.length" class="bb-note-missing">此章尚未录入：{{ missing.join('、') }}。</p>
        <p v-if="interlinear && interAvail && latinSide >= 0 && !laChapter && !loading" class="bb-note-missing">此章暂无拉丁逐词数据（目前只有四福音）。</p>
        <p v-if="glossa && glossaAvail && latinSide >= 0 && !glossaChapter && !loading" class="bb-note-missing">此章暂无 Glossa Ordinaria 注释数据（目前只有玛窦福音，作试验）。</p>
        <p v-if="interOn" class="bb-note-missing">逐词的词元、词形由 LatinCy 自动标注，中文简义为机器生成，均待校对。</p>
      </header>

      <div v-if="majorTitle" class="bb-heading-row bb-major-row" :class="{ 'bb-parallel': twoCols }">
        <div v-for="i in active" :key="i" class="bb-cell">
          <h3 v-if="i === majorTitle.i" class="bb-heading bb-major" lang="zh-CN">{{ majorTitle.text }}</h3>
        </div>
      </div>

      <template v-for="r in rows" :key="r.v">
        <div v-if="active.some((i) => r.cells[i]?.h)" class="bb-heading-row" :class="{ 'bb-parallel': twoCols }">
          <div v-for="i in active" :key="i" class="bb-cell">
            <h3 v-if="r.cells[i]?.h" class="bb-heading" lang="zh-CN">{{ r.cells[i]!.h }}</h3>
          </div>
        </div>
        <div :id="`v${r.v}`" class="bb-verse" :class="{ 'bb-parallel': twoCols, 'is-para': active.some((i) => r.cells[i]?.pb) }">
          <p
            v-for="i in active"
            :key="i"
            class="bb-cell"
            :class="langOf(i) === 'zh-CN' ? 'bb-zh' : 'bb-la'"
            :lang="langOf(i)"
          >
            <sup class="bb-num">{{ r.v }}</sup><template v-if="i === latinSide && laVerse(r.v)"><template v-for="(line, li) in laVerse(r.v)!.lines" :key="li"><br v-if="li > 0"><template v-for="(tok, ti) in line" :key="ti"><span v-if="isWord(tok)" class="bb-w" :data-w="`${r.v}.${li}.${ti}`" @mouseover="onWordOver" @mouseout="onWordOut" @click="onWordClick"><span class="bb-w-t">{{ tok.t }}</span><span class="bb-w-g">{{ glossOf(tok)?.g ?? '' }}</span></span><span v-else class="bb-w-p">{{ tok.t }}</span></template></template></template><template v-else-if="r.cells[i]"><template v-for="(s, k) in glossSegments(r.cells[i]!.text, r.cells[i]!.g)" :key="k"><small v-if="s.small" class="bb-gloss">{{ s.t }}</small><template v-else>{{ s.t }}</template></template></template>
            <span v-for="n in notesByVerse[i].get(r.v) ?? []" :key="n.key" class="bb-fn-wrap">
              <button type="button" class="bb-fn" :aria-expanded="openNote === n.key" :title="refText(n)" @click.stop="toggleNote(n.key, $event)">{{ n.no }}</button>
            </span>
          </p>
        </div>
        <div v-if="glossaOn && glossaByVerse.get(r.v)" class="bb-glossa">
          <div v-for="(n, k) in glossaByVerse.get(r.v)!.notes" :key="k" class="bb-glossa-item">
            <p class="bb-glossa-lemma"><span lang="la">{{ n.lemma || '（序言或总注）' }}</span><small v-if="n.lz">　{{ n.lz }}</small></p>
            <p v-if="n.zh" class="bb-glossa-zh" lang="zh-CN">{{ n.zh }}</p>
            <p v-if="n.la" class="bb-glossa-la" :class="{ 'is-sub': n.zh }" lang="la">{{ n.la }}</p>
          </div>
          <p v-if="r.v === glossaChapter!.verses[glossaChapter!.verses.length - 1].v" class="bb-glossa-src">{{ glossaChapter!.src }}；中文为机器试译，待校。</p>
        </div>
      </template>

      <template v-for="i in active" :key="`n${i}`">
        <section v-if="notes[i].length" class="bb-notes" lang="zh-CN">
          <h3>注释<small v-if="twoCols">　{{ labelOf(i) }}</small></h3>
          <p v-for="n in notes[i]" :key="n.key">
            <span class="bb-ref"><span class="bb-fn bb-fn-static">{{ n.no }}</span>{{ refText(n) }}</span>{{ n.text }}
          </p>
        </section>
      </template>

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
.bb-credit { margin: 0.3rem 0 0; color: var(--va-c-text-light); font-size: 0.75rem; line-height: 1.6; }
.bb-credit a { color: inherit; text-decoration: underline; }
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
  max-width: 100%;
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
/* 诗体：拉丁文里的“/”已在数据里换成换行 */
.bb-la { white-space: pre-line; font-size: calc(1rem * var(--bb-font-scale, 1)); line-height: 1.7; }
.bb-la[lang='grc'] { white-space: normal; font-family: 'Gentium Plus', 'Times New Roman', 'Noto Serif', serif; }
.bb-zh { font-size: calc(1rem * var(--bb-zh-font-scale, 1)); line-height: 1.85; }
.bb-num { margin-right: 0.3em; color: var(--va-c-text-light); font-size: 0.7em; font-family: var(--va-font-sans, system-ui, sans-serif); }
.bb-gloss { color: var(--va-c-text-light); font-size: 0.82em; }
.bb-heading-row { margin-top: 1.1rem; }
.bb-major-row { margin-top: 0.2rem; }
.bb-major { font-size: calc(1.2rem * var(--bb-zh-font-scale, 1)); color: #8a3b2f; }
.bb-heading { margin: 0; color: #6d3530; font-size: calc(0.95rem * var(--bb-zh-font-scale, 1)); font-weight: 700; letter-spacing: 0; }
@media (max-width: 40rem) {
  .bb-parallel { grid-template-columns: 1fr; }
  .bb-parallel > .bb-cell + .bb-cell { margin-top: 0.3rem; padding-left: 0.8rem; border-left: 2px solid var(--va-c-divider); }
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
  position: fixed;
  z-index: 60;
  width: min(24rem, calc(100vw - 1rem));
  max-height: 55vh;
  overflow-y: auto;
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
.bb-glossa { margin: 0.15rem 0 0.7rem 1.6rem; padding-left: 0.9rem; border-left: 2px solid #4a7ebb; }
.bb-glossa-item + .bb-glossa-item { margin-top: 0.45rem; }
.bb-glossa p { margin: 0; }
.bb-glossa-lemma { font-size: calc(0.92rem * var(--bb-zh-font-scale, 1)); font-weight: 700; }
.bb-glossa-lemma small { color: var(--va-c-text-light); font-weight: 400; }
.bb-glossa-zh { font-size: calc(0.92rem * var(--bb-zh-font-scale, 1)); line-height: 1.8; }
.bb-glossa-la { font-size: calc(0.92rem * var(--bb-font-scale, 1)); line-height: 1.6; font-style: italic; color: var(--va-c-text); white-space: pre-line; }
.bb-glossa-la.is-sub { margin-top: 0.1rem; color: var(--va-c-text-light); font-size: calc(0.82rem * var(--bb-font-scale, 1)); }
.bb-glossa-src { margin-top: 0.4rem !important; color: var(--va-c-text-light); font-size: 0.75rem; }
.bb-pop b { display: block; margin-bottom: 0.25rem; color: var(--va-c-primary); font-size: 0.85em; }

.bb-notes { margin-top: 2rem; padding-top: 0.8rem; border-top: 1px solid var(--va-c-divider); font-size: calc(0.9rem * var(--bb-zh-font-scale, 1)); line-height: 1.8; color: var(--va-c-text-light); }
.bb-notes h3 { margin: 0 0 0.4rem; font-size: 1rem; letter-spacing: 0; }
.bb-notes h3 small { color: var(--va-c-text-light); font-weight: 400; }
.bb-notes p { margin: 0 0 0.6rem; white-space: pre-line; }
.bb-ref { margin-right: 0.6em; font-weight: 700; color: var(--va-c-text); }

/* 拉丁逐词：每词一列（原文在上、简义在下） */
.bb-check input { width: 1.1rem; height: 1.1rem; accent-color: var(--va-c-primary); }
.bb-w { display: inline-flex; flex-direction: column; align-items: flex-start; margin: 0 0.35em 0.45em 0; vertical-align: top; cursor: help; border-radius: 3px; }
.bb-w:hover { background: rgba(255, 140, 0, 0.14); }
.bb-w-t { white-space: nowrap; }
.bb-w-g { min-height: 1.2em; color: var(--va-c-text-light); font-size: 0.72em; line-height: 1.3; font-family: var(--va-font-sans, system-ui, sans-serif); }
.bb-w-p { margin-left: -0.3em; margin-right: 0.35em; vertical-align: top; display: inline-block; }
.bb-card {
  position: fixed;
  z-index: 40;
  width: min(20rem, calc(100vw - 1rem));
  padding: 0.65rem 0.85rem;
  border: 1px solid var(--va-c-divider);
  border-radius: 6px;
  background: var(--va-c-bg);
  box-shadow: 0 6px 22px rgba(0, 0, 0, 0.2);
  color: var(--va-c-text);
  font-family: var(--va-font-sans, system-ui, sans-serif);
  font-size: 0.85rem;
  line-height: 1.6;
  pointer-events: none;
}
.bb-card p { margin: 0; }
.bb-card-t { font-size: 1.05rem; font-weight: 700; }
.bb-card-t small { color: var(--va-c-text-light); font-weight: 400; }
.bb-card-g { font-size: 1rem; }
.bb-card-g small { color: var(--va-c-text-light); }
.bb-card-m { color: var(--va-c-text-light); }
.bb-card-u { margin-top: 0.2rem; color: #b3261e; font-size: 0.78rem; }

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
