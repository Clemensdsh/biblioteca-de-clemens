<script setup lang="ts">
import { useHead } from '@unhead/vue'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import SjrUnitCard from '../../components/shengjiaoRikeKangxi/SjrUnitCard.vue'
import {
  byScript,
  leafImageUrl,
  type ScriptMode,
  ShengjiaoRikeKangxiLoader,
  type SjrLeaf,
  type SjrManifest,
  type SjrSection,
  type SjrSectionSummary,
} from '../../features/shengjiaoRikeKangxi/data'

const description = '清康熙年间耶稣会士郭居静、费奇规、阳玛诺、傅汎际、费乐德全订，利类思、南怀仁重订《圣教日课》上中下三卷及补遗（全96篇），善本图文对照与校勘版。'
useHead({
  title: '圣教日课（康熙年间）',
  htmlAttrs: { lang: 'zh-CN' },
  link: [{ rel: 'canonical', href: 'https://clemensdsh.xyz/shengjiao-rike-kangxi/' }],
  meta: [
    { name: 'description', content: description },
    { name: 'robots', content: 'index,follow' },
    { property: 'og:title', content: '圣教日课（康熙年间）' },
    { property: 'og:description', content: description },
    { property: 'og:type', content: 'website' },
    { property: 'og:url', content: 'https://clemensdsh.xyz/shengjiao-rike-kangxi/' },
  ],
})

const manifest = ref<SjrManifest>()
const currentVol = ref<number>(1)
const section = ref<SjrSection>()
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

let loader: ShengjiaoRikeKangxiLoader | undefined

const volSections = computed<SjrSectionSummary[]>(() => {
  if (!manifest.value)
    return []
  return manifest.value.sections.filter(s => s.volume === currentVol.value)
})

const searchMatches = computed<SjrSectionSummary[]>(() => {
  const q = searchQuery.value.trim().toLowerCase()
  if (!q || !manifest.value)
    return []
  return manifest.value.sections.filter(s =>
    s.titleHant.toLowerCase().includes(q)
    || s.titleHans.toLowerCase().includes(q)
    || (s.subtitleHant && s.subtitleHant.toLowerCase().includes(q))
    || (s.subtitleHans && s.subtitleHans.toLowerCase().includes(q)),
  ).slice(0, 30)
})

const currentSecIdxInVol = computed(() =>
  volSections.value.findIndex(s => s.id === sectionId.value),
)

const prevSection = computed<SjrSectionSummary | undefined>(() => {
  if (!manifest.value)
    return undefined
  const all = manifest.value.sections
  const idx = all.findIndex(s => s.id === sectionId.value)
  return idx > 0 ? all[idx - 1] : undefined
})

const nextSection = computed<SjrSectionSummary | undefined>(() => {
  if (!manifest.value)
    return undefined
  const all = manifest.value.sections
  const idx = all.findIndex(s => s.id === sectionId.value)
  return (idx >= 0 && idx < all.length - 1) ? all[idx + 1] : undefined
})

const volLeaves = computed<SjrLeaf[]>(() => {
  if (!manifest.value)
    return []
  return Object.values(manifest.value.leaves)
    .filter(lf => lf.volume === currentVol.value && !lf.isBlank)
    .sort((a, b) => a.pdfPage - b.pdfPage || (a.side === 'single' ? -1 : a.side === 'r' ? 0 : 1) - (b.side === 'single' ? -1 : b.side === 'r' ? 0 : 1))
})

const sectionLeaves = computed<SjrLeaf[]>(() => {
  if (!manifest.value || !section.value)
    return []
  return section.value.leafSpan
    .map(id => manifest.value!.leaves[id])
    .filter((x): x is SjrLeaf => Boolean(x))
})

const activeLeaf = computed<SjrLeaf | undefined>(() => {
  if (!manifest.value)
    return undefined
  return manifest.value.leaves[activeLeafId.value] ?? sectionLeaves.value[0] ?? volLeaves.value[0]
})

const activeLeafIdxInVol = computed(() =>
  volLeaves.value.findIndex(lf => lf.id === activeLeaf.value?.id),
)

const leafOwnerSection = computed<SjrSectionSummary | undefined>(() => {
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

function volLabelShort(vol: number): string {
  const m = manifest.value?.volumes.find(v => v.volume === vol)
  return m ? byScript(script.value, m.labelHant, m.labelHans) : `卷${vol}`
}

onMounted(async () => {
  try {
    const savedScript = localStorage.getItem('sjrKangxi.script')
    if (savedScript === 'hant' || savedScript === 'orig' || savedScript === 'hans')
      script.value = savedScript
    sideBySide.value = localStorage.getItem('sjrKangxi.sideBySide') !== 'false'
    showNotes.value = localStorage.getItem('sjrKangxi.notes') !== 'false'
    fontScale.value = Math.min(1.35, Math.max(0.9, Number(localStorage.getItem('sjrKangxi.font')) || 1))
  }
  catch {}

  loader = new ShengjiaoRikeKangxiLoader()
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
  try { localStorage.setItem('sjrKangxi.script', v) }
  catch {}
})
watch(sideBySide, (v) => {
  try { localStorage.setItem('sjrKangxi.sideBySide', String(v)) }
  catch {}
})
watch(showNotes, (v) => {
  try { localStorage.setItem('sjrKangxi.notes', String(v)) }
  catch {}
})
watch(fontScale, (v) => {
  try { localStorage.setItem('sjrKangxi.font', String(v)) }
  catch {}
})

async function syncFromUrl() {
  if (!manifest.value || !loader)
    return
  const params = new URLSearchParams(window.location.search)
  const wantedSec = params.get('section')
  const wantedVol = Number(params.get('vol'))
  let targetSec = manifest.value.sections.find(s => s.id === wantedSec)
  if (!targetSec && wantedVol >= 1 && wantedVol <= 4)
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
  <main class="sjr-page" :class="{ 'is-split': sideBySide }">
    <header class="sjr-header" :lang="langAttr">
      <p class="sjr-eyebrow" lang="la">
        {{ manifest?.book.titleLa || 'Preces Quotidianae Christianae · Editio Societatis Iesu (Kangxi)' }}
      </p>
      <h1>
        {{ byScript(script, manifest?.book.titleHant || '聖教日課', manifest?.book.titleHans || '圣教日课') }}
        <span class="sjr-badge">{{ script === 'hans' ? '康熙年间木刻善本·全96篇' : '康熙年間木刻善本·全96篇' }}</span>
      </h1>
      <p v-if="manifest" class="sjr-subtitle">
        {{ byScript(script, manifest.book.translatorHant, manifest.book.translatorHans) }} ·
        {{ byScript(script, manifest.book.editionHant, manifest.book.editionHans) }}
      </p>
    </header>

    <section class="sjr-toolbar no-print" aria-label="分卷导航、篇目检索与显示控制">
      <nav v-if="manifest?.volumes.length" class="sjr-vol-tabs" aria-label="选择卷次">
        <button
          v-for="v in manifest.volumes"
          :key="v.volume"
          type="button"
          :class="{ 'is-current': currentVol === v.volume }"
          @click="selectVolume(v.volume)"
        >
          <span class="sjr-vol-name">{{ byScript(script, v.labelHant, v.labelHans) }}</span>
          <small>{{ byScript(script, v.slipSubtitleHant, v.slipSubtitleHans) }}</small>
        </button>
      </nav>

      <div class="sjr-nav-row">
        <button
          type="button"
          class="sjr-step-btn"
          :disabled="!prevSection || loading"
          :title="prevSection ? byScript(script, prevSection.titleHant, prevSection.titleHans) : ''"
          @click="prevSection && loadSection(prevSection.id)"
        >
          ‹ 上一篇
        </button>

        <label class="sjr-toc-select">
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
          class="sjr-step-btn"
          :disabled="!nextSection || loading"
          :title="nextSection ? byScript(script, nextSection.titleHant, nextSection.titleHans) : ''"
          @click="nextSection && loadSection(nextSection.id)"
        >
          下一篇 ›
        </button>

        <div class="sjr-search-box">
          <input
            v-model="searchQuery"
            type="search"
            :placeholder="script === 'hans' ? '全书检索篇目（如：玫瑰、受难、炼狱、五伤）' : '全書檢索篇目（如：玫瑰、受難、煉獄、五傷）'"
          >
          <ul v-if="searchMatches.length" class="sjr-search-dropdown">
            <li v-for="m in searchMatches" :key="m.id">
              <button type="button" @click="loadSection(m.id)">
                <span class="sjr-hit-vol">{{ volLabelShort(m.volume) }}</span>
                <span class="sjr-hit-title">{{ byScript(script, m.titleHant, m.titleHans) }}</span>
              </button>
            </li>
          </ul>
        </div>
      </div>

      <div class="sjr-controls">
        <div class="sjr-seg-group" role="group" aria-label="繁简与原貌切换">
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
            title="保留原刻 OCR 未断句原貌"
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

        <label class="sjr-check sjr-desktop-only">
          <input v-model="sideBySide" type="checkbox">
          <span>{{ script === 'hans' ? '并排图文对照' : '並排圖文對照' }}</span>
        </label>

        <label class="sjr-check">
          <input v-model="showNotes" type="checkbox">
          <span>{{ script === 'hans' ? '显示校勘记' : '顯示校勘記' }}</span>
        </label>

        <label class="sjr-range">
          <span>{{ script === 'hans' ? '字号' : '字號' }}</span>
          <input v-model.number="fontScale" type="range" min="0.9" max="1.35" step="0.05">
        </label>
      </div>
    </section>

    <p v-if="loading" class="sjr-status" role="status">
      正在载入善本经文与书叶……
    </p>
    <p v-else-if="errorMsg" class="sjr-status is-error" role="alert">
      {{ errorMsg }}
    </p>

    <div v-if="section && !loading" class="sjr-workspace" :style="{ '--sjr-font-scale': fontScale }">
      <aside v-if="sideBySide && activeLeaf" class="sjr-scan-pane no-print" aria-label="原书扫描半叶对照">
        <div class="sjr-scan-sticky">
          <div class="sjr-scan-bar">
            <button type="button" :disabled="activeLeafIdxInVol <= 0" title="本卷上一半叶" @click="stepLeaf(-1)">
              ‹
            </button>
            <span class="sjr-scan-caption" :lang="langAttr">
              {{ byScript(script, activeLeaf.folioHant, activeLeaf.folioHans) }}
            </span>
            <button type="button" :disabled="activeLeafIdxInVol >= volLeaves.length - 1" title="本卷下一半叶" @click="stepLeaf(1)">
              ›
            </button>
            <button type="button" class="sjr-zoom-btn" @click="lightboxOpen = true">
              放大
            </button>
          </div>

          <div v-if="leafOwnerSection" class="sjr-sync-banner" :lang="langAttr">
            <span>当前书叶属《{{ byScript(script, leafOwnerSection.titleHant, leafOwnerSection.titleHans) }}》</span>
            <button type="button" @click="loadSection(leafOwnerSection.id, activeLeaf.id)">
              同步右侧正文
            </button>
          </div>

          <div class="sjr-scan-frame" @click="lightboxOpen = true">
            <img
              :src="leafImageUrl(activeLeaf)"
              :alt="byScript(script, activeLeaf.folioHant, activeLeaf.folioHans)"
              loading="eager"
            >
          </div>

          <div class="sjr-leaf-strip" role="navigation" aria-label="本篇半叶快速跳转">
            <button
              v-for="lf in sectionLeaves"
              :key="lf.id"
              type="button"
              :class="{ 'is-current': lf.id === activeLeaf.id }"
              @click="onSelectLeaf(lf.id, false)"
            >
              {{ lf.folioShort }}
            </button>
          </div>
        </div>
      </aside>

      <article class="sjr-content">
        <header class="sjr-sec-header" :lang="langAttr">
          <p class="sjr-sec-crumb">
            {{ byScript(script, currentVolMeta?.labelHant, currentVolMeta?.labelHans) }}
            <template v-if="volSections.length">
              · 第 {{ currentSecIdxInVol + 1 }} / {{ volSections.length }} 篇
            </template>
            <template v-if="section.folioRange">
              · {{ section.folioRange }}
            </template>
          </p>
          <h2>{{ byScript(script, section.titleHant, section.titleHans) }}</h2>
        </header>

        <section
          v-for="group in section.groups"
          :key="group.id"
          class="sjr-group"
        >
          <SjrUnitCard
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

        <nav class="sjr-bottom-nav no-print" aria-label="前后篇目切换">
          <button
            v-if="prevSection"
            type="button"
            class="sjr-bottom-btn"
            @click="loadSection(prevSection.id)"
          >
            <small>‹ 上一篇</small>
            <span>{{ byScript(script, prevSection.titleHant, prevSection.titleHans) }}</span>
          </button>
          <span v-else />

          <button
            v-if="nextSection"
            type="button"
            class="sjr-bottom-btn is-next"
            @click="loadSection(nextSection.id)"
          >
            <small>下一篇 ›</small>
            <span>{{ byScript(script, nextSection.titleHant, nextSection.titleHans) }}</span>
          </button>
        </nav>
      </article>
    </div>

    <footer v-if="manifest" class="sjr-footer no-print" :lang="langAttr">
      <details>
        <summary>{{ script === 'hans' ? '凡例与数字化校勘说明' : '凡例與數字化校勘說明' }}</summary>
        <div>
          <p>{{ byScript(script, manifest.coverageNoteHant, manifest.coverageNoteHans) }}</p>
          <p>
            {{
              script === 'hans'
                ? '原刻本保留明末清初耶稣会早期译名（如罢德肋、费略、斯彼利多三多、契利斯督、亚物、额辣济亚、亚孟等）。校勘本规范标点并校正刻工误刻或识别错字，原刻双行小注以括号朱红色排印。点击任意段落右上角的叶码即可同步切换或放大核对原叶图像。'
                : '原刻本保留明末清初耶穌會早期譯名（如罷德肋、費略、斯彼利多三多、契利斯督、亞物、額辣濟亞、亞孟等）。校勘本規範標點並校正刻工誤刻或識別錯字，原刻雙行小注以括號朱紅色排印。點擊任意段落右上角的葉碼即可同步切換或放大核對原葉圖像。'
            }}
          </p>
        </div>
      </details>
    </footer>

    <div
      v-if="lightboxOpen && activeLeaf"
      class="sjr-lightbox"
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
            {{ byScript(script, activeLeaf.folioHant, activeLeaf.folioHans) }}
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
.sjr-page {
  --sjr-red: #b3261e;
  --sjr-heading: #6d3530;
  --sjr-amber: #b7862a;
  width: min(100%, 58rem);
  margin-inline: auto;
  padding: 1rem clamp(0.75rem, 2.5vw, 2rem) 3rem;
  background: var(--va-c-bg-opacity, var(--va-c-bg));
  color: var(--va-c-text);
}

.sjr-page.is-split {
  width: min(100%, 84rem);
}

html.dark .sjr-page {
  --sjr-red: #ee9d97;
  --sjr-heading: #f0b3ad;
  --sjr-amber: #e0b85c;
}

:global(body:has(.sjr-page) .yun-aside),
:global(body:has(.sjr-page) .toc-btn) {
  display: none !important;
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
}

.sjr-header {
  margin-bottom: 1.1rem;
  text-align: center;
}

.sjr-eyebrow {
  margin: 0.2rem 0;
  color: var(--va-c-text-light);
  font-size: 0.78rem;
  font-weight: 700;
  letter-spacing: 0.03em;
}

.sjr-header h1 {
  margin: 0.25rem 0;
  font-size: clamp(1.7rem, 3.8vw, 2.3rem);
  line-height: 1.25;
}

.sjr-badge {
  display: inline-block;
  margin-left: 0.4rem;
  padding: 0.1rem 0.55rem;
  border: 1px solid var(--sjr-amber);
  border-radius: 999px;
  color: var(--sjr-amber);
  font-size: 0.78rem;
  font-weight: 600;
  vertical-align: middle;
}

.sjr-subtitle {
  margin: 0.25rem 0 0;
  color: var(--va-c-text-light);
  font-size: 0.84rem;
}

.sjr-toolbar {
  margin-bottom: 1.35rem;
  padding-block: 0.75rem;
  border-block: 1px solid var(--va-c-divider);
  font-family: var(--va-font-sans, system-ui, sans-serif);
  font-size: 0.82rem;
}

.sjr-vol-tabs {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 0.4rem;
  margin-bottom: 0.7rem;
}

@media (max-width: 820px) {
  .sjr-vol-tabs {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

.sjr-vol-tabs button {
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

.sjr-vol-name {
  font-weight: 700;
  font-size: 0.86rem;
}

.sjr-vol-tabs small {
  margin-top: 0.12rem;
  color: var(--va-c-text-light);
  font-size: 0.71rem;
  line-height: 1.25;
}

.sjr-vol-tabs button.is-current {
  border-color: var(--sjr-red);
  background: color-mix(in srgb, var(--sjr-red) 11%, var(--va-c-bg));
  color: var(--sjr-red);
}

.sjr-nav-row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  align-items: center;
  justify-content: center;
  margin-bottom: 0.7rem;
}

.sjr-step-btn {
  min-height: 2.25rem;
  padding: 0 0.7rem;
  border: 1px solid var(--va-c-divider);
  border-radius: 5px;
  background: var(--va-c-bg);
  color: var(--va-c-text);
  cursor: pointer;
}

.sjr-step-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.sjr-toc-select select {
  min-height: 2.25rem;
  max-width: min(82vw, 24rem);
  padding: 0 0.65rem;
  border: 1px solid var(--va-c-divider);
  border-radius: 5px;
  background: var(--va-c-bg);
  color: var(--va-c-text);
  font-size: 0.84rem;
}

.sjr-search-box {
  position: relative;
  width: min(100%, 17rem);
}

.sjr-search-box input {
  width: 100%;
  min-height: 2.25rem;
  padding: 0 0.65rem;
  border: 1px solid var(--va-c-divider);
  border-radius: 5px;
  background: var(--va-c-bg);
  color: var(--va-c-text);
  font-size: 0.8rem;
}

.sjr-search-dropdown {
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

.sjr-search-dropdown button {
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

.sjr-search-dropdown button:hover {
  background: color-mix(in srgb, var(--sjr-red) 10%, transparent);
}

.sjr-hit-vol {
  padding: 0 0.35rem;
  border-radius: 3px;
  background: color-mix(in srgb, var(--sjr-amber) 20%, transparent);
  font-size: 0.72rem;
  font-weight: 600;
}

.sjr-hit-title {
  font-weight: 600;
}

.sjr-controls {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
  align-items: center;
  justify-content: center;
}

.sjr-seg-group {
  display: inline-flex;
  overflow: hidden;
  border: 1px solid var(--va-c-divider);
  border-radius: 5px;
}

.sjr-seg-group button {
  padding: 0.35rem 0.7rem;
  border: 0;
  border-right: 1px solid var(--va-c-divider);
  background: var(--va-c-bg);
  color: var(--va-c-text);
  font-size: 0.8rem;
  cursor: pointer;
}

.sjr-seg-group button:last-child {
  border-right: 0;
}

.sjr-seg-group button.is-active {
  background: var(--sjr-red);
  color: #fff;
  font-weight: 600;
}

html.dark .sjr-seg-group button.is-active {
  color: #1a1211;
}

.sjr-check,
.sjr-range {
  display: inline-flex;
  gap: 0.35rem;
  align-items: center;
  cursor: pointer;
}

.sjr-range input {
  width: 6.5rem;
}

.sjr-status {
  max-width: 44rem;
  margin: 1.2rem auto;
  padding: 0.75rem 1rem;
  border-left: 3px solid var(--va-c-primary);
  background: color-mix(in srgb, var(--va-c-primary) 8%, transparent);
}

.sjr-status.is-error {
  border-color: var(--sjr-red);
}

.sjr-workspace {
  --sjr-font-scale: 1;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 1.5rem;
  align-items: start;
}

@media (min-width: 980px) {
  .sjr-page.is-split .sjr-workspace {
    grid-template-columns: minmax(20rem, 27rem) minmax(0, 1fr);
  }
}

@media (max-width: 979px) {
  .sjr-scan-pane,
  .sjr-desktop-only {
    display: none !important;
  }
}

.sjr-scan-sticky {
  position: sticky;
  top: 4.2rem;
  padding: 0.65rem;
  border: 1px solid var(--va-c-divider);
  border-radius: 8px;
  background: var(--va-c-bg);
}

.sjr-scan-bar {
  display: flex;
  gap: 0.4rem;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 0.45rem;
  font-family: var(--va-font-sans, system-ui, sans-serif);
  font-size: 0.8rem;
}

.sjr-scan-bar button {
  min-width: 2rem;
  min-height: 2rem;
  padding: 0 0.45rem;
  border: 1px solid var(--va-c-divider);
  border-radius: 4px;
  background: var(--va-c-bg);
  color: var(--va-c-text);
  cursor: pointer;
}

.sjr-scan-bar button:disabled {
  opacity: 0.38;
  cursor: not-allowed;
}

.sjr-scan-caption {
  font-weight: 600;
  text-align: center;
}

.sjr-sync-banner {
  display: flex;
  gap: 0.5rem;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 0.45rem;
  padding: 0.3rem 0.55rem;
  border-radius: 4px;
  background: color-mix(in srgb, var(--sjr-amber) 16%, var(--va-c-bg));
  font-family: var(--va-font-sans, system-ui, sans-serif);
  font-size: 0.76rem;
}

.sjr-sync-banner button {
  padding: 0.15rem 0.5rem;
  border: 1px solid var(--sjr-red);
  border-radius: 4px;
  background: var(--va-c-bg);
  color: var(--sjr-red);
  font-size: 0.74rem;
  font-weight: 600;
  cursor: pointer;
}

.sjr-scan-frame {
  overflow: hidden;
  border: 1px solid var(--va-c-divider);
  border-radius: 4px;
  background: #fbf8f0;
  cursor: zoom-in;
}

.sjr-scan-frame img {
  display: block;
  width: 100%;
  max-height: calc(100vh - 13rem);
  object-fit: contain;
}

.sjr-leaf-strip {
  display: flex;
  flex-wrap: wrap;
  gap: 0.25rem;
  justify-content: center;
  margin-top: 0.55rem;
}

.sjr-leaf-strip button {
  padding: 0.1rem 0.42rem;
  border: 1px solid var(--va-c-divider);
  border-radius: 3px;
  background: var(--va-c-bg);
  color: var(--va-c-text-light);
  font-size: 0.72rem;
  cursor: pointer;
}

.sjr-leaf-strip button.is-current {
  border-color: var(--sjr-red);
  color: var(--sjr-red);
  font-weight: 700;
}

.sjr-content {
  max-width: 48rem;
  width: 100%;
  margin-inline: auto;
  font-family: 'Noto Serif SC', 'Source Han Serif SC', 'Songti SC', SimSun, serif;
  font-size: calc(1.06rem * var(--sjr-font-scale));
}

.sjr-sec-header {
  margin-bottom: 1.4rem;
  padding-bottom: 0.9rem;
  border-bottom: 1px solid var(--va-c-divider);
  text-align: center;
}

.sjr-sec-crumb {
  margin: 0 0 0.25rem;
  color: var(--va-c-text-light);
  font-family: var(--va-font-sans, system-ui, sans-serif);
  font-size: 0.76rem;
}

.sjr-sec-header h2 {
  margin: 0.25rem 0;
  color: var(--sjr-heading);
  font-size: 1.5rem;
}

.sjr-group {
  margin-bottom: 2rem;
}

.sjr-bottom-nav {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
  justify-content: space-between;
  margin-top: 2rem;
  padding-top: 1rem;
  border-top: 1px solid var(--va-c-divider);
  font-family: var(--va-font-sans, system-ui, sans-serif);
}

.sjr-bottom-btn {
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

.sjr-bottom-btn.is-next {
  margin-left: auto;
  text-align: right;
}

.sjr-bottom-btn small {
  color: var(--va-c-text-light);
  font-size: 0.74rem;
}

.sjr-bottom-btn span {
  color: var(--sjr-red);
  font-weight: 600;
  font-size: 0.88rem;
}

.sjr-footer {
  max-width: 48rem;
  margin: 2rem auto 0;
  padding-top: 0.8rem;
  border-top: 1px solid var(--va-c-divider);
  color: var(--va-c-text-light);
  font-family: var(--va-font-sans, system-ui, sans-serif);
  font-size: 0.82rem;
  line-height: 1.65;
}

.sjr-footer summary {
  font-weight: 700;
  cursor: pointer;
}

.sjr-lightbox {
  position: fixed;
  inset: 0;
  z-index: 120;
  display: grid;
  place-items: center;
  padding: 1rem;
  background: rgb(0 0 0 / 78%);
}

.sjr-lightbox figure {
  display: flex;
  flex-direction: column;
  max-width: min(100%, 56rem);
  max-height: 100%;
  margin: 0;
}

.sjr-lightbox img {
  min-height: 0;
  max-height: calc(100vh - 5rem);
  object-fit: contain;
  border-radius: 4px;
  background: #fbf8f0;
}

.sjr-lightbox figcaption {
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

.sjr-lightbox figcaption button,
.sjr-lightbox figcaption a {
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

.sjr-lightbox figcaption button:disabled {
  opacity: 0.35;
}
</style>
