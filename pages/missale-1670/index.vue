<script setup lang="ts">
import { useHead } from '@unhead/vue'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import M1670UnitCard from '../../components/missale1670/M1670UnitCard.vue'
import {
  byScript,
  leafImageUrl,
  Missale1670Loader,
  type Missale1670Leaf,
  type Missale1670Manifest,
  type Missale1670Section,
  type Missale1670SectionSummary,
  type ScriptMode,
} from '../../features/missale1670/data'

const description = '清康熙九年（1670）耶稣会士利类思译刻《弥撒经典》全五卷（特伦托礼罗马弥撒经书文言全译本），善本图文对照与结构化礼仪校勘版。'
useHead({
  title: '弥撒经典 (1670)',
  htmlAttrs: { lang: 'zh-CN' },
  link: [{ rel: 'canonical', href: 'https://clemensdsh.xyz/missale-1670/' }],
  meta: [
    { name: 'description', content: description },
    { name: 'robots', content: 'index,follow' },
    { property: 'og:title', content: '弥撒经典 (1670)' },
    { property: 'og:description', content: description },
    { property: 'og:type', content: 'website' },
    { property: 'og:url', content: 'https://clemensdsh.xyz/missale-1670/' },
  ],
})

const manifest = ref<Missale1670Manifest>()
const currentVol = ref<number>(1)
const section = ref<Missale1670Section>()
const sectionId = ref('')
const searchQuery = ref('')
const script = ref<ScriptMode>('hant')
const sideBySide = ref(true)
const showNotes = ref(true)
const fontScale = ref(1)
const activeLeafId = ref('')
const lightboxOpen = ref(false)
const loading = ref(false)
const errorMsg = ref('')

let loader: Missale1670Loader | undefined

const volSections = computed<Missale1670SectionSummary[]>(() => {
  if (!manifest.value)
    return []
  return manifest.value.sections.filter(s => s.volume === currentVol.value)
})

const searchMatches = computed<Missale1670SectionSummary[]>(() => {
  const q = searchQuery.value.trim().toLowerCase()
  if (!q || !manifest.value)
    return []
  return manifest.value.sections.filter(s =>
    s.titleHant.toLowerCase().includes(q)
    || s.titleHans.toLowerCase().includes(q)
    || (s.subtitleHant && s.subtitleHant.toLowerCase().includes(q))
    || (s.subtitleHans && s.subtitleHans.toLowerCase().includes(q))
    || (s.titleLa && s.titleLa.toLowerCase().includes(q)),
  ).slice(0, 30)
})

const currentSecIdxInVol = computed(() =>
  volSections.value.findIndex(s => s.id === sectionId.value),
)

const prevSection = computed<Missale1670SectionSummary | undefined>(() => {
  if (!manifest.value)
    return undefined
  const all = manifest.value.sections
  const idx = all.findIndex(s => s.id === sectionId.value)
  return idx > 0 ? all[idx - 1] : undefined
})

const nextSection = computed<Missale1670SectionSummary | undefined>(() => {
  if (!manifest.value)
    return undefined
  const all = manifest.value.sections
  const idx = all.findIndex(s => s.id === sectionId.value)
  return (idx >= 0 && idx < all.length - 1) ? all[idx + 1] : undefined
})

const volLeaves = computed<Missale1670Leaf[]>(() => {
  if (!manifest.value)
    return []
  return Object.values(manifest.value.leaves)
    .filter(lf => lf.volume === currentVol.value && !lf.isBlank)
    .sort((a, b) => a.pdfPage - b.pdfPage || (a.side === 'single' ? -1 : a.side === 'r' ? 0 : 1) - (b.side === 'single' ? -1 : b.side === 'r' ? 0 : 1))
})

const sectionLeaves = computed<Missale1670Leaf[]>(() => {
  if (!manifest.value || !section.value)
    return []
  return section.value.leafSpan
    .map(id => manifest.value!.leaves[id])
    .filter((x): x is Missale1670Leaf => Boolean(x))
})

const activeLeaf = computed<Missale1670Leaf | undefined>(() => {
  if (!manifest.value)
    return undefined
  return manifest.value.leaves[activeLeafId.value] ?? sectionLeaves.value[0] ?? volLeaves.value[0]
})

const activeLeafIdxInVol = computed(() =>
  volLeaves.value.findIndex(lf => lf.id === activeLeaf.value?.id),
)

/** 若用户在左侧翻书叶翻到了本卷其他篇目的书叶，提示一键同步右侧篇目 */
const leafOwnerSection = computed<Missale1670SectionSummary | undefined>(() => {
  if (!activeLeaf.value || !manifest.value)
    return undefined
  if (section.value?.leafSpan.includes(activeLeaf.value.id))
    return undefined
  return manifest.value.sections.find(s => s.leafSpan.includes(activeLeaf.value!.id))
})

const currentVolMeta = computed(() =>
  manifest.value?.volumes.find(v => v.volume === currentVol.value),
)

const langAttr = computed(() => (script.value === 'hans' ? 'zh-CN' : 'zh-Hant'))

onMounted(async () => {
  try {
    const savedScript = localStorage.getItem('missale1670.script')
    if (savedScript === 'hant' || savedScript === 'orig' || savedScript === 'hans')
      script.value = savedScript
    sideBySide.value = localStorage.getItem('missale1670.sideBySide') !== 'false'
    showNotes.value = localStorage.getItem('missale1670.notes') !== 'false'
    fontScale.value = Math.min(1.35, Math.max(0.9, Number(localStorage.getItem('missale1670.font')) || 1))
  }
  catch {}

  loader = new Missale1670Loader()
  window.addEventListener('keydown', onKeydown)
  window.addEventListener('popstate', syncFromUrl)

  try {
    loading.value = true
    manifest.value = await loader.manifest()
    await syncFromUrl()
  }
  catch (err) {
    errorMsg.value = `善本数据加载失败：${(err as Error).message}`
  }
  finally {
    loading.value = false
  }
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
  window.removeEventListener('popstate', syncFromUrl)
})

watch(script, (v) => {
  try { localStorage.setItem('missale1670.script', v) }
  catch {}
})
watch(sideBySide, (v) => {
  try { localStorage.setItem('missale1670.sideBySide', String(v)) }
  catch {}
})
watch(showNotes, (v) => {
  try { localStorage.setItem('missale1670.notes', String(v)) }
  catch {}
})
watch(fontScale, (v) => {
  try { localStorage.setItem('missale1670.font', String(v)) }
  catch {}
})

async function syncFromUrl() {
  if (!manifest.value || !loader)
    return
  const params = new URLSearchParams(window.location.search)
  const wantedSec = params.get('section')
  const wantedVol = Number(params.get('vol'))
  let targetSec = manifest.value.sections.find(s => s.id === wantedSec)
  if (!targetSec && wantedVol >= 1 && wantedVol <= 5)
    targetSec = manifest.value.sections.find(s => s.volume === wantedVol)
  if (!targetSec)
    targetSec = manifest.value.sections[0]
  if (targetSec)
    await loadSection(targetSec.id, params.get('leaf') || undefined, false)
}

async function selectVolume(vol: number) {
  if (!manifest.value)
    return
  const firstInVol = manifest.value.sections.find(s => s.volume === vol)
  if (firstInVol)
    await loadSection(firstInVol.id)
}

async function loadSection(id: string, wantedLeaf?: string, updateHistory = true) {
  if (!loader)
    return
  loading.value = true
  errorMsg.value = ''
  try {
    const data = await loader.section(id)
    section.value = data
    sectionId.value = id
    currentVol.value = data.volume
    activeLeafId.value = (wantedLeaf && data.leafSpan.includes(wantedLeaf))
      ? wantedLeaf
      : (data.leafSpan[0] ?? '')
    searchQuery.value = ''
    if (updateHistory) {
      pushUrl()
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }
  catch (err) {
    errorMsg.value = `篇目加载失败：${(err as Error).message}`
  }
  finally {
    loading.value = false
  }
}

function pushUrl() {
  const params = new URLSearchParams()
  if (currentVol.value)
    params.set('vol', String(currentVol.value))
  if (sectionId.value)
    params.set('section', sectionId.value)
  if (activeLeafId.value)
    params.set('leaf', activeLeafId.value)
  window.history.replaceState({}, '', `${window.location.pathname}?${params}`)
}

function onSelectLeaf(leafId: string, openModal: boolean) {
  activeLeafId.value = leafId
  pushUrl()
  if (openModal || !sideBySide.value || window.innerWidth < 980)
    lightboxOpen.value = true
}

function stepLeaf(delta: number) {
  const next = volLeaves.value[activeLeafIdxInVol.value + delta]
  if (next) {
    activeLeafId.value = next.id
    pushUrl()
  }
}

function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape') {
    lightboxOpen.value = false
  }
  else if (lightboxOpen.value && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
    stepLeaf(e.key === 'ArrowLeft' ? -1 : 1)
  }
}
</script>

<template>
  <main class="m16-page" :class="{ 'is-split': sideBySide }">
    <header class="m16-header" :lang="langAttr">
      <p class="m16-eyebrow" lang="la">
        {{ manifest?.book.titleLa || 'Missale Romanum · Sinice (1670)' }}
      </p>
      <h1>
        {{ byScript(script, manifest?.book.titleHant || '彌撒經典', manifest?.book.titleHans || '弥撒经典') }}
        <span class="m16-badge">{{ script === 'hans' ? '康熙九年善本·全五卷' : '康熙九年善本·全五卷' }}</span>
      </h1>
      <p v-if="manifest" class="m16-subtitle">
        {{ byScript(script, manifest.book.translatorHant, manifest.book.translatorHans) }} ·
        {{ byScript(script, manifest.book.editionHant, manifest.book.editionHans) }}
      </p>
    </header>

    <section class="m16-toolbar no-print" aria-label="五卷导航、篇目检索与显示控制">
      <!-- 五卷主切换栏 -->
      <nav v-if="manifest?.volumes.length" class="m16-vol-tabs" aria-label="选择卷次">
        <button
          v-for="v in manifest.volumes"
          :key="v.volume"
          type="button"
          :class="{ 'is-current': currentVol === v.volume }"
          @click="selectVolume(v.volume)"
        >
          <span class="m16-vol-name">{{ byScript(script, v.labelHant, v.labelHans) }}</span>
          <small>{{ byScript(script, v.slipSubtitleHant, v.slipSubtitleHans) }}</small>
        </button>
      </nav>

      <!-- 本卷篇目下拉跳转 + 前后篇 + 全书即时搜索 -->
      <div class="m16-nav-row">
        <button
          type="button"
          class="m16-step-btn"
          :disabled="!prevSection || loading"
          :title="prevSection ? byScript(script, prevSection.titleHant, prevSection.titleHans) : ''"
          @click="prevSection && loadSection(prevSection.id)"
        >
          ‹ {{ script === 'hans' ? '上一篇' : '上一篇' }}
        </button>

        <label class="m16-toc-select">
          <span class="sr-only">本卷篇目</span>
          <select
            :value="sectionId"
            @change="loadSection(($event.target as HTMLSelectElement).value)"
          >
            <option
              v-for="(sec, idx) in volSections"
              :key="sec.id"
              :value="sec.id"
            >
              {{ idx + 1 }}. {{ byScript(script, sec.titleHant, sec.titleHans) }}{{ sec.folioRange ? ` (${sec.folioRange})` : '' }}
            </option>
          </select>
        </label>

        <button
          type="button"
          class="m16-step-btn"
          :disabled="!nextSection || loading"
          :title="nextSection ? byScript(script, nextSection.titleHant, nextSection.titleHans) : ''"
          @click="nextSection && loadSection(nextSection.id)"
        >
          {{ script === 'hans' ? '下一篇' : '下一篇' }} ›
        </button>

        <div class="m16-search-box">
          <input
            v-model="searchQuery"
            type="search"
            :placeholder="script === 'hans' ? '全书检索篇目（如：圣诞、悔罪、沙勿略、已亡）' : '全書檢索篇目（如：聖誕、悔罪、沙勿略、已亡）'"
          >
          <ul v-if="searchMatches.length" class="m16-search-dropdown">
            <li v-for="m in searchMatches" :key="m.id">
              <button type="button" @click="loadSection(m.id)">
                <span class="m16-hit-vol">卷{{ m.volume }}</span>
                <span class="m16-hit-title">{{ byScript(script, m.titleHant, m.titleHans) }}</span>
                <small v-if="m.titleLa" lang="la">{{ m.titleLa }}</small>
              </button>
            </li>
          </ul>
        </div>
      </div>

      <!-- 繁简原貌与视图控制 -->
      <div class="m16-controls">
        <div class="m16-seg-group" role="group" aria-label="繁简与原貌切换">
          <button
            type="button"
            :class="{ 'is-active': script === 'hant' }"
            title="正体汉字 + 现代新式标点"
            @click="script = 'hant'"
          >
            繁體校點
          </button>
          <button
            type="button"
            :class="{ 'is-active': script === 'orig' }"
            title="保留康熙刻本异体字与原刻句读"
            @click="script = 'orig'"
          >
            繁體原貌
          </button>
          <button
            type="button"
            :class="{ 'is-active': script === 'hans' }"
            title="现代规范简体 + 新式标点"
            @click="script = 'hans'"
          >
            简体阅读
          </button>
        </div>

        <label class="m16-check m16-desktop-only">
          <input v-model="sideBySide" type="checkbox">
          <span>{{ script === 'hans' ? '并排图文对照' : '並排圖文對照' }}</span>
        </label>

        <label class="m16-check">
          <input v-model="showNotes" type="checkbox">
          <span>{{ script === 'hans' ? '显示译名与省文注' : '顯示譯名與省文注' }}</span>
        </label>

        <label class="m16-range">
          <span>{{ script === 'hans' ? '字号' : '字號' }}</span>
          <input v-model.number="fontScale" type="range" min="0.9" max="1.35" step="0.05">
        </label>
      </div>
    </section>

    <p v-if="loading" class="m16-status" role="status">
      正在载入善本经文与书叶……
    </p>
    <p v-else-if="errorMsg" class="m16-status is-error" role="alert">
      {{ errorMsg }}
    </p>

    <div v-if="section && !loading" class="m16-workspace" :style="{ '--m16-font-scale': fontScale }">
      <!-- 左侧：康熙刻本去水印原叶对照视窗 -->
      <aside v-if="sideBySide && activeLeaf" class="m16-scan-pane no-print" aria-label="原书扫描半叶对照">
        <div class="m16-scan-sticky">
          <div class="m16-scan-bar">
            <button type="button" :disabled="activeLeafIdxInVol <= 0" title="本卷上一半叶" @click="stepLeaf(-1)">
              ‹
            </button>
            <span class="m16-scan-caption" :lang="langAttr">
              {{ byScript(script, activeLeaf.folioHant, activeLeaf.folioHans) }}
              <small>（PDF p.{{ activeLeaf.pdfPage }}）</small>
            </span>
            <button type="button" :disabled="activeLeafIdxInVol >= volLeaves.length - 1" title="本卷下一半叶" @click="stepLeaf(1)">
              ›
            </button>
            <button type="button" class="m16-zoom-btn" @click="lightboxOpen = true">
              放大
            </button>
          </div>

          <div v-if="leafOwnerSection" class="m16-sync-banner" :lang="langAttr">
            <span>当前书叶属《{{ byScript(script, leafOwnerSection.titleHant, leafOwnerSection.titleHans) }}》</span>
            <button type="button" @click="loadSection(leafOwnerSection.id, activeLeaf.id)">
              同步右侧正文
            </button>
          </div>

          <div class="m16-scan-frame" @click="lightboxOpen = true">
            <img
              :src="leafImageUrl(activeLeaf)"
              :alt="byScript(script, activeLeaf.folioHant, activeLeaf.folioHans)"
              loading="eager"
            >
          </div>

          <div class="m16-leaf-strip" role="navigation" aria-label="本篇半叶快速跳转">
            <button
              v-for="lf in sectionLeaves"
              :key="lf.id"
              type="button"
              :class="{ 'is-current': lf.id === activeLeaf.id }"
              @click="onSelectLeaf(lf.id, false)"
            >
              {{ lf.folioShort.replace(/^卷[一二三四五]\s*/, '') }}
            </button>
          </div>
        </div>
      </aside>

      <!-- 右侧：朱墨双色层次化经文正文 -->
      <article class="m16-content">
        <header class="m16-sec-header" :lang="langAttr">
          <p class="m16-sec-crumb">
            {{ byScript(script, currentVolMeta?.labelHant, currentVolMeta?.labelHans) }}
            <template v-if="volSections.length">
              · 第 {{ currentSecIdxInVol + 1 }} / {{ volSections.length }} 篇
            </template>
            <template v-if="section.folioRange">
              · {{ section.folioRange }}
            </template>
          </p>
          <p v-if="section.titleLa" class="m16-sec-la" lang="la">
            {{ section.titleLa }}
          </p>
          <h2>{{ byScript(script, section.titleHant, section.titleHans) }}</h2>
          <p v-if="section.subtitleHant" class="m16-sec-sub">
            {{ byScript(script, section.subtitleHant, section.subtitleHans) }}
          </p>
        </header>

        <section
          v-for="group in section.groups"
          :key="group.id"
          class="m16-group"
        >
          <h3 v-if="section.groups.length > 1 || group.titleLa" class="m16-group-title" :lang="langAttr">
            <span>{{ byScript(script, group.titleHant, group.titleHans) }}</span>
            <small v-if="group.titleLa" lang="la">{{ group.titleLa }}</small>
          </h3>

          <M1670UnitCard
            v-for="u in group.units"
            :key="u.id"
            :unit="u"
            :leaves="manifest!.leaves"
            :script="script"
            :show-notes="showNotes"
            :active-leaf-id="activeLeaf?.id"
            @select-leaf="onSelectLeaf"
          />
        </section>

        <!-- 篇尾翻篇导航 -->
        <nav class="m16-bottom-nav no-print" aria-label="前后篇目切换">
          <button
            v-if="prevSection"
            type="button"
            class="m16-bottom-btn"
            @click="loadSection(prevSection.id)"
          >
            <small>‹ 上一篇</small>
            <span>{{ byScript(script, prevSection.titleHant, prevSection.titleHans) }}</span>
          </button>
          <span v-else />

          <button
            v-if="nextSection"
            type="button"
            class="m16-bottom-btn is-next"
            @click="loadSection(nextSection.id)"
          >
            <small>下一篇 ›</small>
            <span>{{ byScript(script, nextSection.titleHant, nextSection.titleHans) }}</span>
          </button>
        </nav>
      </article>
    </div>

    <footer v-if="manifest" class="m16-footer no-print" :lang="langAttr">
      <details>
        <summary>{{ script === 'hans' ? '凡例与数字化校勘说明' : '凡例與數字化校勘說明' }}</summary>
        <div>
          <p>{{ byScript(script, manifest.coverageNoteHant, manifest.coverageNoteHans) }}</p>
          <p>
            {{
              script === 'hans'
                ? '原刻本每页为九栏乌丝栏右起竖排，大字单行为经文祷词，双行小字为礼规（本站以朱红色排印），栏首并排小字为弥撒经文槽位名称（如进台经、陛经、延经、万日略经、献经、默祝文、序、领圣体、领圣体后祝文）。点击任意段落右上角的叶码即可同步切换或放大核对康熙刻本原叶图像。'
                : '原刻本每頁為九欄烏絲欄右起豎排，大字單行為經文禱詞，雙行小字為禮規（本站以朱紅色排印），欄首並排小字為彌撒經文槽位名稱（如進臺經、陛經、延經、萬日略經、獻經、默祝文、序、領聖體、領聖體後祝文）。點擊任意段落右上角的葉碼即可同步切換或放大核對康熙刻本原葉圖像。'
            }}
          </p>
        </div>
      </details>
    </footer>

    <!-- 全屏原书扫描页核对弹窗 -->
    <div
      v-if="lightboxOpen && activeLeaf"
      class="m16-lightbox"
      role="dialog"
      aria-label="康熙刻本原叶大图"
      @click.self="lightboxOpen = false"
    >
      <figure>
        <img
          :src="leafImageUrl(activeLeaf)"
          :alt="byScript(script, activeLeaf.folioHant, activeLeaf.folioHans)"
        >
        <figcaption>
          <button type="button" :disabled="activeLeafIdxInVol <= 0" @click="stepLeaf(-1)">
            ‹ 上一叶
          </button>
          <span>
            {{ byScript(script, activeLeaf.folioHant, activeLeaf.folioHans) }} · PDF 第 {{ activeLeaf.pdfPage }} 页
          </span>
          <button type="button" :disabled="activeLeafIdxInVol >= volLeaves.length - 1" @click="stepLeaf(1)">
            下一叶 ›
          </button>
          <a :href="leafImageUrl(activeLeaf)" target="_blank" rel="noopener">原图新窗口</a>
          <button type="button" @click="lightboxOpen = false">
            关闭 (Esc)
          </button>
        </figcaption>
      </figure>
    </div>
  </main>
</template>

<style scoped>
.m16-page {
  --m16-red: #b3261e;
  --m16-heading: #6d3530;
  --m16-amber: #b7862a;
  width: min(100%, 58rem);
  margin-inline: auto;
  padding: 1rem clamp(0.75rem, 2.5vw, 2rem) 3rem;
  background: var(--va-c-bg-opacity, var(--va-c-bg));
  color: var(--va-c-text);
}

.m16-page.is-split {
  width: min(100%, 84rem);
}

html.dark .m16-page {
  --m16-red: #ee9d97;
  --m16-heading: #f0b3ad;
  --m16-amber: #e0b85c;
}

:global(body:has(.m16-page) .yun-aside),
:global(body:has(.m16-page) .toc-btn) {
  display: none !important;
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
}

.m16-header {
  margin-bottom: 1.1rem;
  text-align: center;
}

.m16-eyebrow {
  margin: 0.2rem 0;
  color: var(--va-c-text-light);
  font-size: 0.78rem;
  font-weight: 700;
  letter-spacing: 0.03em;
}

.m16-header h1 {
  margin: 0.25rem 0;
  font-size: clamp(1.7rem, 3.8vw, 2.3rem);
  line-height: 1.25;
}

.m16-badge {
  display: inline-block;
  margin-left: 0.4rem;
  padding: 0.1rem 0.55rem;
  border: 1px solid var(--m16-amber);
  border-radius: 999px;
  color: var(--m16-amber);
  font-size: 0.78rem;
  font-weight: 600;
  vertical-align: middle;
}

.m16-subtitle {
  margin: 0.25rem 0 0;
  color: var(--va-c-text-light);
  font-size: 0.84rem;
}

.m16-toolbar {
  margin-bottom: 1.35rem;
  padding-block: 0.75rem;
  border-block: 1px solid var(--va-c-divider);
  font-family: var(--va-font-sans, system-ui, sans-serif);
  font-size: 0.82rem;
}

.m16-vol-tabs {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 0.4rem;
  margin-bottom: 0.7rem;
}

@media (max-width: 820px) {
  .m16-vol-tabs {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

.m16-vol-tabs button {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 0.42rem 0.45rem;
  border: 1px solid var(--va-c-divider);
  border-radius: 6px;
  background: var(--va-c-bg);
  color: var(--va-c-text);
  cursor: pointer;
  text-align: center;
}

.m16-vol-name {
  font-weight: 700;
  font-size: 0.86rem;
}

.m16-vol-tabs small {
  margin-top: 0.12rem;
  color: var(--va-c-text-light);
  font-size: 0.71rem;
  line-height: 1.25;
}

.m16-vol-tabs button.is-current {
  border-color: var(--m16-red);
  background: color-mix(in srgb, var(--m16-red) 11%, var(--va-c-bg));
  color: var(--m16-red);
}

.m16-nav-row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  align-items: center;
  justify-content: center;
  margin-bottom: 0.7rem;
}

.m16-step-btn {
  min-height: 2.25rem;
  padding: 0 0.7rem;
  border: 1px solid var(--va-c-divider);
  border-radius: 5px;
  background: var(--va-c-bg);
  color: var(--va-c-text);
  cursor: pointer;
}

.m16-step-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.m16-toc-select select {
  min-height: 2.25rem;
  max-width: min(82vw, 24rem);
  padding: 0 0.65rem;
  border: 1px solid var(--va-c-divider);
  border-radius: 5px;
  background: var(--va-c-bg);
  color: var(--va-c-text);
  font-size: 0.84rem;
}

.m16-search-box {
  position: relative;
  width: min(100%, 17rem);
}

.m16-search-box input {
  width: 100%;
  min-height: 2.25rem;
  padding: 0 0.65rem;
  border: 1px solid var(--va-c-divider);
  border-radius: 5px;
  background: var(--va-c-bg);
  color: var(--va-c-text);
  font-size: 0.8rem;
}

.m16-search-dropdown {
  position: absolute;
  top: calc(100% + 4px);
  left: 0;
  right: 0;
  z-index: 40;
  max-height: 18rem;
  overflow-y: auto;
  margin: 0;
  padding: 0.25rem;
  list-style: none;
  border: 1px solid var(--va-c-divider);
  border-radius: 6px;
  background: var(--va-c-bg);
  box-shadow: 0 8px 24px rgb(0 0 0 / 18%);
}

.m16-search-dropdown button {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
  align-items: baseline;
  width: 100%;
  padding: 0.4rem 0.5rem;
  border: 0;
  border-radius: 4px;
  background: transparent;
  color: var(--va-c-text);
  text-align: left;
  cursor: pointer;
}

.m16-search-dropdown button:hover {
  background: color-mix(in srgb, var(--m16-red) 10%, transparent);
}

.m16-hit-vol {
  padding: 0 0.35rem;
  border-radius: 3px;
  background: color-mix(in srgb, var(--m16-amber) 20%, transparent);
  font-size: 0.72rem;
  font-weight: 600;
}

.m16-hit-title {
  font-weight: 600;
}

.m16-controls {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
  align-items: center;
  justify-content: center;
}

.m16-seg-group {
  display: inline-flex;
  overflow: hidden;
  border: 1px solid var(--va-c-divider);
  border-radius: 5px;
}

.m16-seg-group button {
  padding: 0.35rem 0.7rem;
  border: 0;
  border-right: 1px solid var(--va-c-divider);
  background: var(--va-c-bg);
  color: var(--va-c-text);
  font-size: 0.8rem;
  cursor: pointer;
}

.m16-seg-group button:last-child {
  border-right: 0;
}

.m16-seg-group button.is-active {
  background: var(--m16-red);
  color: #fff;
  font-weight: 600;
}

html.dark .m16-seg-group button.is-active {
  color: #1a1211;
}

.m16-check,
.m16-range {
  display: inline-flex;
  gap: 0.35rem;
  align-items: center;
  cursor: pointer;
}

.m16-range input {
  width: 6.5rem;
}

.m16-status {
  max-width: 44rem;
  margin: 1.2rem auto;
  padding: 0.75rem 1rem;
  border-left: 3px solid var(--va-c-primary);
  background: color-mix(in srgb, var(--va-c-primary) 8%, transparent);
}

.m16-status.is-error {
  border-color: var(--m16-red);
}

.m16-workspace {
  --m16-font-scale: 1;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 1.5rem;
  align-items: start;
}

@media (min-width: 980px) {
  .m16-page.is-split .m16-workspace {
    grid-template-columns: minmax(20rem, 27rem) minmax(0, 1fr);
  }
}

@media (max-width: 979px) {
  .m16-scan-pane,
  .m16-desktop-only {
    display: none !important;
  }
}

.m16-scan-sticky {
  position: sticky;
  top: 4.2rem;
  padding: 0.65rem;
  border: 1px solid var(--va-c-divider);
  border-radius: 8px;
  background: var(--va-c-bg);
}

.m16-scan-bar {
  display: flex;
  gap: 0.4rem;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 0.45rem;
  font-family: var(--va-font-sans, system-ui, sans-serif);
  font-size: 0.8rem;
}

.m16-scan-bar button {
  min-width: 2rem;
  min-height: 2rem;
  padding: 0 0.45rem;
  border: 1px solid var(--va-c-divider);
  border-radius: 4px;
  background: var(--va-c-bg);
  color: var(--va-c-text);
  cursor: pointer;
}

.m16-scan-bar button:disabled {
  opacity: 0.38;
  cursor: not-allowed;
}

.m16-scan-caption {
  font-weight: 600;
  text-align: center;
}

.m16-scan-caption small {
  color: var(--va-c-text-light);
  font-weight: 400;
}

.m16-sync-banner {
  display: flex;
  gap: 0.5rem;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 0.45rem;
  padding: 0.3rem 0.55rem;
  border-radius: 4px;
  background: color-mix(in srgb, var(--m16-amber) 16%, var(--va-c-bg));
  font-family: var(--va-font-sans, system-ui, sans-serif);
  font-size: 0.76rem;
}

.m16-sync-banner button {
  padding: 0.15rem 0.5rem;
  border: 1px solid var(--m16-red);
  border-radius: 4px;
  background: var(--va-c-bg);
  color: var(--m16-red);
  font-size: 0.74rem;
  font-weight: 600;
  cursor: pointer;
}

.m16-scan-frame {
  overflow: hidden;
  border: 1px solid var(--va-c-divider);
  border-radius: 4px;
  background: #fbf8f0;
  cursor: zoom-in;
}

.m16-scan-frame img {
  display: block;
  width: 100%;
  max-height: calc(100vh - 13rem);
  object-fit: contain;
}

.m16-leaf-strip {
  display: flex;
  flex-wrap: wrap;
  gap: 0.25rem;
  justify-content: center;
  margin-top: 0.55rem;
}

.m16-leaf-strip button {
  padding: 0.1rem 0.42rem;
  border: 1px solid var(--va-c-divider);
  border-radius: 3px;
  background: var(--va-c-bg);
  color: var(--va-c-text-light);
  font-size: 0.72rem;
  cursor: pointer;
}

.m16-leaf-strip button.is-current {
  border-color: var(--m16-red);
  color: var(--m16-red);
  font-weight: 700;
}

.m16-content {
  max-width: 48rem;
  width: 100%;
  margin-inline: auto;
  font-family: 'Noto Serif SC', 'Source Han Serif SC', 'Songti SC', SimSun, serif;
  font-size: calc(1.06rem * var(--m16-font-scale));
}

.m16-sec-header {
  margin-bottom: 1.4rem;
  padding-bottom: 0.9rem;
  border-bottom: 1px solid var(--va-c-divider);
  text-align: center;
}

.m16-sec-crumb {
  margin: 0 0 0.25rem;
  color: var(--va-c-text-light);
  font-family: var(--va-font-sans, system-ui, sans-serif);
  font-size: 0.76rem;
}

.m16-sec-la {
  margin: 0;
  color: var(--va-c-text-light);
  font-family: Georgia, 'Times New Roman', serif;
  font-size: 0.86rem;
  font-style: italic;
}

.m16-sec-header h2 {
  margin: 0.25rem 0;
  color: var(--m16-heading);
  font-size: 1.5rem;
}

.m16-sec-sub {
  margin: 0.2rem 0 0;
  color: var(--va-c-text-light);
  font-family: var(--va-font-sans, system-ui, sans-serif);
  font-size: 0.84rem;
}

.m16-group {
  margin-bottom: 2rem;
}

.m16-group-title {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  align-items: baseline;
  margin: 1.1rem 0 0.85rem;
  color: var(--m16-red);
  font-size: 1.12rem;
}

.m16-group-title small {
  color: var(--va-c-text-light);
  font-family: Georgia, 'Times New Roman', serif;
  font-size: 0.82rem;
  font-style: italic;
  font-weight: 400;
}

.m16-bottom-nav {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
  justify-content: space-between;
  margin-top: 2rem;
  padding-top: 1rem;
  border-top: 1px solid var(--va-c-divider);
  font-family: var(--va-font-sans, system-ui, sans-serif);
}

.m16-bottom-btn {
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
  max-width: 48%;
  padding: 0.55rem 0.85rem;
  border: 1px solid var(--va-c-divider);
  border-radius: 6px;
  background: var(--va-c-bg);
  color: var(--va-c-text);
  text-align: left;
  cursor: pointer;
}

.m16-bottom-btn.is-next {
  margin-left: auto;
  text-align: right;
}

.m16-bottom-btn small {
  color: var(--va-c-text-light);
  font-size: 0.74rem;
}

.m16-bottom-btn span {
  color: var(--m16-red);
  font-weight: 600;
  font-size: 0.88rem;
}

.m16-footer {
  max-width: 48rem;
  margin: 2rem auto 0;
  padding-top: 0.8rem;
  border-top: 1px solid var(--va-c-divider);
  color: var(--va-c-text-light);
  font-family: var(--va-font-sans, system-ui, sans-serif);
  font-size: 0.82rem;
  line-height: 1.65;
}

.m16-footer summary {
  font-weight: 700;
  cursor: pointer;
}

.m16-lightbox {
  position: fixed;
  inset: 0;
  z-index: 120;
  display: grid;
  place-items: center;
  padding: 1rem;
  background: rgb(0 0 0 / 78%);
}

.m16-lightbox figure {
  display: flex;
  flex-direction: column;
  max-width: min(100%, 56rem);
  max-height: 100%;
  margin: 0;
}

.m16-lightbox img {
  min-height: 0;
  max-height: calc(100vh - 5rem);
  object-fit: contain;
  border-radius: 4px;
  background: #fbf8f0;
}

.m16-lightbox figcaption {
  display: flex;
  flex-wrap: wrap;
  gap: 0.6rem;
  align-items: center;
  justify-content: center;
  padding-top: 0.55rem;
  color: #eee;
  font-family: var(--va-font-sans, system-ui, sans-serif);
  font-size: 0.84rem;
}

.m16-lightbox figcaption button,
.m16-lightbox figcaption a {
  min-height: 2.2rem;
  padding: 0 0.7rem;
  border: 1px solid #999;
  border-radius: 4px;
  background: transparent;
  color: #eee;
  line-height: 2.2rem;
  text-decoration: none;
  cursor: pointer;
}

.m16-lightbox figcaption button:disabled {
  opacity: 0.35;
}
</style>
