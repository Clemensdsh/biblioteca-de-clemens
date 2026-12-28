<script setup lang="ts">
import { computed } from 'vue'
import type { Card, Flag, ScanPage, ZhEntry } from '../../features/breviariumGothicumV2/data'

defineOptions({ name: 'BgCard' })

const props = defineProps<{
  card: Card
  blocks: Record<string, string>
  showNotes: boolean
  nested?: boolean
  /** 中文对照（D-074）：键同 blocks */
  zh?: Record<string, ZhEntry>
  showZh?: boolean
}>()

const emit = defineEmits<{ scan: [pages: ScanPage[], index: number], note: [flag: Flag] }>()

const ESCAPE: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }

// A paragraph that is a printed title: psalm titles and headings are set in capitals
function isTitle(paragraph: string): boolean {
  const letters = paragraph.replace(/[^A-Za-zÀ-ÿĀ-žÆæŒœ]/g, '')
  return letters.length >= 4 && paragraph.length < 160 && letters.replace(/[^A-ZÀ-ÞĀ-ŽÆŒ]/g, '').length / letters.length > 0.85
}

// Red in the book: the response marks R. (Responsio), P. (Pressa), V./℣. (Versus), the
// antiphon mark Aña., and the mediant of a psalm verse, printed as an asterisk (the reading
// text writes it " / ").
function render(text: string): string {
  return text.trim()
    // a psalm title run into its antiphon by the OCR ("PSALMVS DAVID.Aña. Dixi")
    .replace(/([A-ZÆŒ]\.)(Aña\.)/g, '$1\n\n$2')
    .split(/\n\s*\n/).map((paragraph) => {
      const html = paragraph
        .replace(/[&<>"]/g, c => ESCAPE[c])
        .replace(/(^|\s)(R\.|P\.|V\.|℣\.?|℞\.?|℟\.?|\[℣\/℞\]\.?|\[#\]\.?|Aña\.)(?=\s|$)/g, '$1<span class="bg-mark">$2</span>')
        .replace(/ \/ ?/g, ' <span class="bg-mark">*</span> ')
        .replace(/⟦([^⟧]*)⟧/g, '<span class="bg-fill" title="书里省略了（只印开头或写 etc.），这里按书里写全的形式补出；原文没有印">$1</span>')
        .replace(/\n/g, '<br>')
      return isTitle(paragraph) ? `<p class="bg-title">${html}</p>` : `<p>${html}</p>`
    }).join('')
}

// 一句拉丁（双栏的左栏）：红色记号、⟦⟧ 补出部分，不分段
function renderLine(text: string): string {
  return text.trim()
    .replace(/[&<>"]/g, c => ESCAPE[c])
    .replace(/(^|\s)(R\.|P\.|V\.|℣\.?|℞\.?|℟\.?|Aña\.)(?=\s|$)/g, '$1<span class="bg-mark">$2</span>')
    .replace(/ \/ ?/g, ' <span class="bg-mark">*</span> ')
    .replace(/⟦([^⟧]*)⟧/g, '<span class="bg-fill" title="书里省略了（只印开头或写 etc.），这里按书里写全的形式补出；原文没有印">$1</span>')
}

// 一句中文（右栏）：开头的 ℣ ℞ P. 红色；⟦⟧ 补出的部分（与拉丁同色）；**…** 依本书拉丁改动思高之处（加粗，照罗马大日课）
function renderZh(text: string): string {
  return text.trim()
    .replace(/[&<>"]/g, c => ESCAPE[c])
    .replace(/^(℣\.?|℞\.?|P\.)/, '<span class="bg-mark">$1</span>')
    .replace(/\*\*([^*]+)\*\*/g, '<b class="bg-zh-changed" title="思高本此处不同，依本书拉丁改">$1</b>')
    .replace(/⟦([^⟧]*)⟧/g, '<span class="bg-fill" title="书里省略、按书里写全的形式补出的部分">$1</span>')
}

const zhEntry = computed(() => (props.showZh && props.card.b && props.zh?.[props.card.b]) || undefined)
const rows = computed(() => zhEntry.value ? zhEntry.value.s.map(([la, zh]) => ({ la: renderLine(la), zh: renderZh(zh) })) : [])

const text = computed(() => {
  const raw = props.card.b ? props.blocks[props.card.b] : props.card.inline
  return raw ? render(raw) : ''
})

const pages = computed(() => props.card.pages || [])
</script>

<template>
  <section class="bg-card" :class="{ 'is-frame': card.frame, 'is-nested': nested }">
    <header class="bg-card-head">
      <span class="bg-label-line">
        <span class="bg-label" lang="la">{{ card.label }}</span>
        <span v-if="zhEntry?.l" class="bg-label-zh" lang="zh-CN">{{ zhEntry.l }}</span>
        <button v-for="mark in card.marks || []" :key="mark.note + mark.label" type="button" class="bg-mark-tag" lang="zh-CN" :title="mark.title || '查看说明'" @click="emit('note', mark)">{{ mark.label }}</button>
      </span>
      <span v-if="pages.length" class="bg-folios no-print" lang="zh-CN">
        <button v-for="(page, index) in pages" :key="page.n" type="button" class="bg-folio" :title="`查看原书扫描页（PDF 第 ${page.n} 页）`" @click="emit('scan', pages, index)">
          {{ page.f || `p. ${page.n}` }}
        </button>
      </span>
    </header>
    <div v-if="rows.length" class="bg-text bg-pairs">
      <div v-for="(row, r) in rows" :key="r" class="bg-pair">
        <p lang="la" v-html="row.la" />
        <p class="bg-zh" lang="zh-CN" v-html="row.zh" />
      </div>
    </div>
    <div v-else-if="text" class="bg-text" lang="la" v-html="text" />
    <p v-else-if="card.missing" class="bg-missing" lang="zh-CN">{{ card.missing }}</p>
    <p v-if="card.trail" class="bg-trail" lang="la">{{ card.trail }}</p>

    <template v-for="(ref, r) in card.refs || []" :key="r">
      <details v-if="ref.targets?.length" class="bg-ref" :open="!ref.collapsed">
        <summary lang="zh-CN">{{ ref.summary }}</summary>
        <BgCard v-for="(target, t) in ref.targets" :key="t" :card="target" :blocks="blocks" :show-notes="showNotes" :zh="zh" :show-zh="showZh" nested @scan="(p, i) => emit('scan', p, i)" @note="flag => emit('note', flag)" />
      </details>
      <p v-else class="bg-see" lang="zh-CN">
        <span>{{ ref.summary.replace(/\s*·\s*扫描页.*$/, '') }}</span>
        <button v-if="ref.pages?.length" type="button" class="bg-folio" @click="emit('scan', ref.pages!, 0)">扫描页</button>
      </p>
    </template>

    <div v-if="showNotes && (card.notes?.length || card.explain?.length || zhEntry?.n?.length)" class="bg-card-notes" lang="zh-CN">
      <p v-for="(note, n) in card.notes || []" :key="`n${n}`">{{ note }}</p>
      <p v-for="(note, n) in zhEntry?.n || []" :key="`z${n}`"><b>译注</b> {{ note }}</p>
      <details v-for="(box, e) in card.explain || []" :key="`e${e}`">
        <summary>{{ box.summary }}</summary>
        <p>{{ box.text }}</p>
      </details>
    </div>
  </section>
</template>

<style scoped>
/* v-html 插入的正文要用 :deep 才能套上样式（原来写成 .bg-fill，补出的部分一直没有显示成另一种颜色） */
.bg-text :deep(.bg-fill) {
  color: var(--bg-amber);
  font-style: italic;
  cursor: help;
}

.bg-card {
  margin: 1.1rem 0;
}

/* 中文对照（D-074）：照罗马大日课 .officium1962-pair，拉丁在左、中文在右；窄屏上下叠放 */
.bg-label-zh {
  color: var(--bg-red);
  font-family: var(--va-font-sans, system-ui, sans-serif);
  font-size: 0.82em;
  font-weight: 600;
}

.bg-pair {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  column-gap: 1.5rem;
  align-items: start;
  margin-bottom: 0.35rem;
}

.bg-pairs :deep(.bg-pair p) {
  margin: 0.15rem 0;
}

.bg-zh {
  font-family: var(--va-font-sans, system-ui, 'Noto Sans SC', sans-serif);
  font-size: 0.95em;
  line-height: 1.75;
}

.bg-zh :deep(.bg-zh-changed) {
  font-weight: 700;
}

@media (max-width: 42rem) {
  .bg-pair {
    grid-template-columns: 1fr;
    row-gap: 0;
    margin-bottom: 0.7rem;
  }

  .bg-zh {
    padding-left: 1rem;
    color: var(--va-c-text-light);
  }
}

.bg-card.is-nested {
  margin: 0.8rem 0 0.8rem 0.2rem;
  padding-left: 0.9rem;
  border-left: 2px solid color-mix(in srgb, var(--bg-red) 25%, transparent);
}

.bg-card-head {
  display: flex;
  gap: 0.6rem;
  align-items: baseline;
  justify-content: space-between;
}

.bg-label {
  color: var(--bg-red);
  font-size: 0.9em;
  font-variant: small-caps;
  font-weight: 700;
  letter-spacing: 0.04em;
}

.bg-label-line {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 0.3rem 0.5rem;
  align-items: baseline;
}

.bg-mark-tag {
  padding: 0 0.45rem;
  border: 1px solid color-mix(in srgb, var(--bg-amber) 55%, transparent);
  border-radius: 999px;
  background: color-mix(in srgb, var(--bg-amber) 12%, transparent);
  color: var(--va-c-text);
  font-family: var(--va-font-sans, system-ui, sans-serif);
  font-size: 0.7rem;
  cursor: help;
}

.is-frame .bg-label {
  color: var(--va-c-text-light);
}

.bg-folios {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 0.3rem;
  justify-content: flex-end;
}

.bg-folio {
  padding: 0 0.2rem;
  border: 0;
  background: none;
  color: var(--va-c-text-light);
  font-family: var(--va-font-sans, system-ui, sans-serif);
  font-size: 0.72rem;
  text-decoration: underline dotted;
  text-underline-offset: 2px;
  cursor: zoom-in;
  white-space: nowrap;
}

.bg-folio:hover {
  color: var(--bg-red);
}

.bg-text {
  line-height: 1.7;
  overflow-wrap: break-word;
}

.bg-text :deep(p) {
  margin: 0.3rem 0;
}

.bg-text :deep(.bg-title) {
  margin: 0.9rem 0 0.4rem;
  color: var(--bg-heading);
  font-size: 0.82em;
  letter-spacing: 0.04em;
  text-align: center;
}

.bg-text :deep(.bg-mark),
.bg-trail {
  color: var(--bg-red);
}

.bg-trail {
  margin: 0.2rem 0 0;
  font-size: 0.85em;
  font-style: italic;
}

.bg-missing,
.bg-see,
.bg-card-notes {
  color: var(--va-c-text-light);
  font-family: var(--va-font-sans, system-ui, sans-serif);
  font-size: 0.8rem;
}

.bg-see {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
  align-items: baseline;
  margin: 0.3rem 0;
}

.bg-ref > summary {
  margin-top: 0.3rem;
  color: var(--va-c-text-light);
  font-family: var(--va-font-sans, system-ui, sans-serif);
  font-size: 0.78rem;
  cursor: pointer;
}

.bg-card-notes {
  margin-top: 0.4rem;
  padding: 0.35rem 0.6rem;
  border-left: 3px solid var(--bg-amber);
  background: color-mix(in srgb, var(--bg-amber) 8%, transparent);
}

.bg-card-notes p {
  margin: 0.2rem 0;
}

.bg-card-notes summary {
  cursor: pointer;
}

@media print {
  .bg-ref > summary {
    display: none;
  }
}
</style>
