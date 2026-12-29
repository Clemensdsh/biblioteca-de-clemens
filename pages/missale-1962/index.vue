<script setup lang="ts">
// 1962 弥撒（/missale-1962/）：模式一——弥撒常规（Ordo Missae）双栏对照。
// 左栏 1962 拉丁，右栏 1948《週年瞻禮經·彌撒規程》（上海土山灣）。专有经文位与右栏切换为后续阶段预留。
import { useHead } from '@unhead/vue'
import { onMounted, ref, watch } from 'vue'
import OrdoAnchor from '../../components/missale1962/OrdoAnchor.vue'
import type { MassForm } from '../../features/missale1962/schema'
import { useMissale1962 } from '../../composables/useMissale1962'
import { FORM_LABEL, type ViewMode, VIEW_LABEL } from '../../features/missale1962/state'

const description = '弥撒规程：1962 年弥撒常规拉丁与 1948 年上海土山湾《周年瞻礼经》彌撒規程双栏对照，可切换低礼、大礼（奉香）与炼狱弥撒。'
useHead({
  title: '弥撒规程',
  htmlAttrs: { lang: 'zh-CN' },
  link: [{ rel: 'canonical', href: 'https://clemensdsh.xyz/missale-1962/' }],
  meta: [
    { name: 'description', content: description },
    { name: 'robots', content: 'index,follow' },
    { property: 'og:title', content: '弥撒规程' },
    { property: 'og:description', content: description },
    { property: 'og:type', content: 'website' },
    { property: 'og:url', content: 'https://clemensdsh.xyz/missale-1962/' },
  ],
})

const { state, data, error, oldRite, flags, sections, anchorById, load, loadDay, isPrayerExpanded, togglePrayer, setAllPrayers } = useMissale1962()

const forms = Object.keys(FORM_LABEL) as MassForm[]
const views = Object.keys(VIEW_LABEL) as ViewMode[]

/** 正文字号：本页唯一保存的设置 */
const FONT_KEY = 'missale1962.font'
const fontScale = ref(1)
watch(fontScale, (value) => {
  try { localStorage.setItem(FONT_KEY, String(value)) } catch {}
})

onMounted(() => {
  try {
    const saved = Number(localStorage.getItem(FONT_KEY))
    if (saved >= 0.85 && saved <= 1.8)
      fontScale.value = saved
  }
  catch {}
  // 常规先加载；当日 1962 抬头另行请求，失败静默降级
  void load()
  void loadDay()
})
</script>

<template>
  <main class="ml-page" :style="{ '--ml-scale': fontScale }">
    <header class="ml-page-header">
      <p class="ml-eyebrow">
        Missale Romanum 1962 · Ordo Missae
      </p>
      <h1>弥撒规程</h1>
      <p class="ml-subtitle">
        弥撒常规 · 拉丁与 1948 年《周年瞻礼经》彌撒規程对照
      </p>
      <p v-if="oldRite" class="ml-today" data-testid="ml-today">
        今日（1962 年礼）：{{ oldRite.titleZh || oldRite.title }}<template v-if="oldRite.classLabel">
          · {{ oldRite.classLabel }}
        </template>
      </p>
    </header>

    <p class="ml-intro">
      右栏是 1948 年教友在弥撒中随司铎动作所念的经文，并非逐句直译左栏。“台左”即<b>书信侧</b>（教友视角的右侧），“台右”即<b>福音侧</b>（教友视角的左侧）。
      专有经文（进堂咏、集祷经、书信、福音等）随日而异，本页暂只标出位置。
    </p>

    <section class="ml-tools no-print" aria-label="显示设置">
      <div class="ml-row" role="group" aria-label="弥撒形式">
        <span class="ml-label">形式</span>
        <button v-for="f in forms" :key="f" type="button" :class="{ 'is-current': state.form === f }" :aria-pressed="state.form === f" @click="state.form = f">
          {{ FORM_LABEL[f] }}
        </button>
      </div>
      <div class="ml-row" role="group" aria-label="视图">
        <span class="ml-label">视图</span>
        <button v-for="v in views" :key="v" type="button" :class="{ 'is-current': state.view === v }" :aria-pressed="state.view === v" @click="state.view = v">
          {{ VIEW_LABEL[v] }}
        </button>
      </div>
      <div class="ml-row">
        <label class="ml-toggle ml-font"><span>字号</span><input v-model.number="fontScale" type="range" min="0.85" max="1.8" step="0.05" aria-label="正文字号"></label>
        <label class="ml-toggle"><input v-model="state.hans" type="checkbox"> 简体</label>
        <label class="ml-toggle"><input v-model="state.showRubrics" type="checkbox"> 显示礼规</label>
        <label class="ml-toggle"><input v-model="state.gloria" type="checkbox"> 光荣颂</label>
        <label class="ml-toggle"><input v-model="state.credo" type="checkbox"> 信经</label>
        <label class="ml-toggle"><input v-model="state.asperges" type="checkbox"> 洒圣水经</label>
        <label v-if="state.asperges" class="ml-toggle"><input v-model="state.paschal" type="checkbox"> 复活期（Vidi aquam）</label>
        <button type="button" @click="setAllPrayers(true)">
          展开全部公经
        </button>
        <button type="button" @click="setAllPrayers(false)">
          收起全部公经
        </button>
      </div>
    </section>

    <nav v-if="sections.length" class="ml-toc no-print" aria-label="快速目录">
      <a v-for="section in sections" :key="section.id" :href="`#ml-sec-${section.id}`">{{ state.hans ? (section.titleZhS ?? section.titleZh) : section.titleZh }}</a>
    </nav>

    <p v-if="error" class="ml-error" role="alert">
      数据加载失败：{{ error }}
    </p>
    <p v-else-if="!data" class="ml-loading">
      载入中……
    </p>

    <template v-else>
      <section v-for="section in sections" :id="`ml-sec-${section.id}`" :key="section.id" class="ml-section">
        <h2 class="ml-section-title">
          {{ state.hans ? (section.titleZhS ?? section.titleZh) : section.titleZh }}
          <i lang="la" class="ml-section-la">{{ section.titleLa }}</i>
        </h2>
        <OrdoAnchor
          v-for="id in section.anchorIds"
          :key="id"
          :anchor="anchorById.get(id)!"
          :flags="flags"
          :view="state.view"
          :hans="state.hans"
          :show-rubrics="state.showRubrics"
          :common-prayers="data.commonPrayers"
          :is-expanded="isPrayerExpanded"
          @toggle="togglePrayer"
        />
      </section>
      <p class="ml-source">
        拉丁：1962 年弥撒常规。中文：1948 年上海土山湾印书馆《周年瞻礼经·彌撒規程》（惠主教重准），文字、标点与礼规小字照原书；原书只印经名的公经，据同书与传统经本补全。非法定礼仪文本。
      </p>
    </template>
  </main>
</template>

<style scoped>
.ml-page {
  --ml-red: #b3261e;
  --ml-heading: #6d3530;
  --ml-card: rgb(0 0 0 / 2.5%);
  width: min(100%, 72rem);
  margin-inline: auto;
  padding: 1rem clamp(0.75rem, 3vw, 2rem) 3rem;
  background: var(--va-c-bg-opacity, var(--va-c-bg));
  color: var(--va-c-text);
}

html.dark .ml-page {
  --ml-red: #ee9d97;
  --ml-heading: #f0b3ad;
  --ml-card: rgb(255 255 255 / 4%);
}

.ml-page-header {
  margin-bottom: 1rem;
  text-align: center;
}

.ml-eyebrow,
.ml-subtitle {
  margin: 0.2rem 0;
  color: var(--va-c-text-light);
}

.ml-eyebrow {
  font-size: 0.78rem;
  font-weight: 700;
  text-transform: uppercase;
}

.ml-page-header h1 {
  margin: 0.25rem 0;
  font-size: clamp(1.7rem, 4vw, 2.35rem);
  letter-spacing: 0.08em;
}

.ml-today {
  display: inline-block;
  margin: 0.4rem 0 0;
  padding: 0.15rem 0.7rem;
  border: 1px solid var(--va-c-divider);
  border-radius: 999px;
  color: var(--ml-heading);
  font-size: 0.88rem;
}

.ml-intro {
  max-width: 52rem;
  margin: 0 auto 1rem;
  color: var(--va-c-text-light);
  font-size: 0.88rem;
  line-height: 1.7;
}

.ml-tools {
  display: grid;
  gap: 0.6rem;
  margin-bottom: 1rem;
  padding-block: 0.8rem;
  border-block: 1px solid var(--va-c-divider);
  font-family: var(--va-font-sans, system-ui, sans-serif);
  font-size: 0.82rem;
}

.ml-row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  align-items: center;
  justify-content: center;
}

.ml-label {
  color: var(--ml-heading);
  font-weight: 700;
}

.ml-row button {
  min-height: 2.4rem;
  padding-inline: 0.8rem;
  border: 1px solid var(--va-c-divider);
  border-radius: 4px;
  background: var(--va-c-bg);
  color: var(--va-c-text);
  cursor: pointer;
}

.ml-row button.is-current {
  border-color: var(--ml-red);
  color: var(--ml-red);
  font-weight: 700;
}

.ml-toggle {
  display: inline-flex;
  gap: 0.3rem;
  align-items: center;
  min-height: 2.4rem;
}

.ml-toc {
  position: sticky;
  top: 0;
  z-index: 5;
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
  justify-content: center;
  margin-bottom: 1.2rem;
  padding: 0.5rem 0;
  background: var(--va-c-bg);
  border-bottom: 1px solid var(--va-c-divider);
  font-size: 0.85rem;
}

.ml-toc a {
  padding: 0.25rem 0.7rem;
  border: 1px solid var(--va-c-divider);
  border-radius: 999px;
  color: var(--ml-heading);
  text-decoration: none;
}

.ml-section {
  scroll-margin-top: 4rem;
}

.ml-section-title {
  margin: 2rem 0 0.8rem;
  padding-bottom: 0.3rem;
  border-bottom: 2px solid var(--ml-red);
  color: var(--ml-heading);
  font-size: 1.35rem;
}

.ml-section-la {
  margin-left: 0.6rem;
  color: var(--va-c-text-light);
  font-size: 0.85rem;
  font-weight: 400;
}

.ml-error {
  color: var(--ml-red);
  text-align: center;
}

.ml-loading {
  text-align: center;
  color: var(--va-c-text-light);
}

.ml-source {
  margin-top: 2rem;
  color: var(--va-c-text-light);
  font-size: 0.78rem;
  line-height: 1.6;
}

/* ── 节点块（子组件根及内部元素需 :deep） ── */
.ml-page :deep(.ml-anchor) {
  margin-bottom: 1rem;
  border: 1px solid var(--va-c-divider);
  border-radius: 6px;
  background: var(--ml-card);
  break-inside: avoid;
  scroll-margin-top: 4rem;
}

.ml-page :deep(.ml-bar) {
  padding: 0.55rem 0.9rem;
  border-bottom: 1px solid var(--va-c-divider);
  border-left: 3px solid var(--ml-red);
}

.ml-page :deep(.ml-bar-title) {
  display: flex;
  flex-wrap: wrap;
  gap: 0.2rem 0.7rem;
  align-items: baseline;
}

.ml-page :deep(.ml-bar-zh) {
  color: var(--ml-heading);
  font-size: 1.02rem;
}

.ml-page :deep(.ml-bar-la),
.ml-page :deep(.ml-bar-page) {
  color: var(--va-c-text-light);
  font-size: 0.82rem;
}

.ml-page :deep(.ml-hint),
.ml-page :deep(.ml-zh-rubric),
.ml-page :deep(.ml-la-rubric),
.ml-page :deep(.ml-la-inline-rubric) {
  color: var(--ml-red);
}

.ml-page :deep(.ml-hint) {
  margin: 0.3rem 0 0;
  font-size: 0.82rem;
}

.ml-page :deep(.ml-badges) {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
  margin: 0.35rem 0 0;
  padding: 0;
  list-style: none;
}

.ml-page :deep(.ml-badge) {
  padding: 0.05rem 0.55rem;
  border: 1px solid var(--ml-red);
  border-radius: 999px;
  color: var(--ml-red);
  font-size: 0.78rem;
}

.ml-page :deep(.ml-diff) {
  margin: 0.4rem 0 0;
  color: var(--va-c-text-light);
  font-size: 0.78rem;
}

.ml-page :deep(.ml-diff-tag) {
  margin-right: 0.4rem;
  padding: 0 0.4rem;
  border: 1px solid var(--va-c-divider);
  border-radius: 3px;
  color: var(--ml-heading);
  font-weight: 700;
}

.ml-page :deep(.ml-grid) {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
}

.ml-page :deep(.ml-grid.view-la),
.ml-page :deep(.ml-grid.view-zh) {
  grid-template-columns: minmax(0, 1fr);
}

.ml-page :deep(.ml-col) {
  min-width: 0;
  padding: 0.7rem 0.9rem;
}

.ml-page :deep(.ml-grid.view-both .ml-col-la) {
  border-right: 1px solid var(--va-c-divider);
}

.ml-page :deep(.ml-la-line) {
  margin: 0.35rem 0;
  font-family: Georgia, 'Times New Roman', serif;
  font-size: calc(0.98rem * var(--ml-scale, 1));
  line-height: 1.6;
  overflow-wrap: anywhere;
}

.ml-page :deep(.ml-la-rubric) {
  font-size: calc(0.8rem * var(--ml-scale, 1));
  font-style: italic;
}

.ml-page :deep(.ml-la-label) {
  margin-right: 0.35rem;
  color: var(--ml-red);
  font-weight: 400;
}

.ml-page :deep(.ml-la-inline-rubric) {
  font-size: 0.82em;
}

.ml-page :deep(.is-emphasis) {
  font-weight: 700;
  letter-spacing: 0.04em;
}

.ml-page :deep(.ml-sep) {
  margin: 0.4rem 0;
  border: 0;
  border-top: 1px dotted var(--va-c-divider);
}

.ml-page :deep(.ml-slot) {
  margin: 0.5rem 0;
  padding: 0.3rem 0.6rem;
  border-left: 2px dashed var(--va-c-divider);
}

.ml-page :deep(.ml-slot-label),
.ml-page :deep(.ml-slot-fallback-note),
.ml-page :deep(.ml-la-note),
.ml-page :deep(.ml-empty) {
  margin: 0.2rem 0;
  color: var(--va-c-text-light);
  font-size: 0.78rem;
}

.ml-page :deep(.ml-optional summary) {
  cursor: pointer;
  color: var(--ml-heading);
  font-size: 0.85rem;
}

.ml-page :deep(.ml-prayer),
.ml-page :deep(.ml-ref) {
  margin-bottom: 0.7rem;
}

.ml-page :deep(.ml-versicle) {
  margin-bottom: 0.35rem;
}

.ml-page :deep(.ml-prayer-title) {
  margin: 0 0 0.15rem;
  color: var(--ml-heading);
  font-size: 0.85rem;
  font-weight: 700;
}

.ml-page :deep(.ml-prayer-text) {
  margin: 0.15rem 0;
  font-size: calc(1rem * var(--ml-scale, 1));
  line-height: 1.85;
  white-space: pre-line;
  overflow-wrap: anywhere;
}

.ml-page :deep(.ml-zh-rubric) {
  margin: 0.2rem 0;
  font-size: calc(0.78rem * var(--ml-scale, 1));
}

.ml-page :deep(.ml-zh-inline-rubric) {
  color: var(--ml-red);
  font-size: 0.8em;
  font-style: italic;
}

.ml-page :deep(.ml-zh-em) {
  font-style: italic;
}

.ml-page :deep(.ml-repeat) {
  color: var(--ml-red);
  font-weight: 400;
}

.ml-page :deep(.ml-ref-button) {
  min-height: 2.2rem;
  padding: 0.1rem 0.7rem;
  border: 1px dashed var(--va-c-divider);
  border-radius: 4px;
  background: transparent;
  color: var(--ml-heading);
  cursor: pointer;
}

.ml-page :deep(.ml-ref-body) {
  margin-top: 0.3rem;
  padding: 0.3rem 0.7rem;
  border-left: 2px solid var(--va-c-divider);
}

.ml-page :deep(.ml-ref-source) {
  margin: 0.2rem 0;
  color: var(--va-c-text-light);
  font-size: 0.75rem;
}

.ml-page :deep(.ml-vr) {
  margin-right: 0.3rem;
  color: var(--ml-red);
}

:global(body:has(.ml-page) .yun-aside),
:global(body:has(.ml-page) .toc-btn) {
  display: none !important;
}

@media (max-width: 760px) {
  .ml-page {
    overflow-x: clip;
  }

  .ml-page :deep(.ml-grid.view-both) {
    grid-template-columns: minmax(0, 1fr);
  }

  .ml-page :deep(.ml-grid.view-both .ml-col-la) {
    border-right: 0;
    border-bottom: 1px dashed var(--va-c-divider);
  }
}

@media print {
  :global(.yun-nav),
  :global(.sidebar),
  :global(.footer),
  .no-print {
    display: none !important;
  }

  .ml-page {
    width: auto;
    margin: 0;
    padding: 0;
    color: #111;
  }

  .ml-page :deep(.ml-ref-body),
  .ml-page :deep(.ml-optional) {
    display: block;
  }
}
</style>

<route lang="yaml">
meta:
  frontmatter:
    toc: false
    aside: false
</route>
