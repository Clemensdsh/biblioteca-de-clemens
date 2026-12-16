<script setup lang="ts">
// 圣人录一段文字的拉丁/中文显示：拉丁在左、中文在右（对照），或只显示一种；窄屏上下叠放。
// 与时辰礼仪页共用它的 CSS 变量：--lh-column-width（拉丁栏宽）、--lh-zh-font-scale、--lh-red。
import { computed } from 'vue'
import { NOTE_LINE_CLOSE, NOTE_LINE_OPEN, NOTE_MARK_CLOSE, NOTE_MARK_OPEN } from '../../features/martyrology/bilingual'

const props = defineProps<{
  la?: string[]
  zh?: string[]
  display: 'latin' | 'chinese' | 'parallel'
  /** 红色斜体小字的说明（礼仪指示），不是要念的文字 */
  rubric?: boolean
  /** 中文栏没有这一段：显示一行“中文尚未译出” */
  zhMissing?: boolean
}>()

// 一行文字里的特殊标记（bilingual.ts 的 entryLine / entryNoteLines 加上的）：
// 正文里的脚注号（上标）；页脚脚注行（书里排在页底的小字，前面是脚注号）
const NOTE_LINE = new RegExp(`^${NOTE_LINE_OPEN}(\\d+)${NOTE_LINE_CLOSE}([\\s\\S]*)$`)
const MARK = new RegExp(`${NOTE_MARK_OPEN}(\\d+)${NOTE_MARK_CLOSE}|<sup>(\\d+)</sup>`, 'g')
type Piece = { text: string, sup?: string }
function pieces(body: string): Piece[] {
  const out: Piece[] = []
  let last = 0
  for (const m of body.matchAll(MARK)) {
    if (m.index! > last)
      out.push({ text: body.slice(last, m.index) })
    out.push({ text: '', sup: m[1] ?? m[2] })
    last = m.index! + m[0].length
  }
  if (last < body.length)
    out.push({ text: body.slice(last) })
  return out.length ? out : [{ text: body }]
}

// 领答句的标签：拉丁 V./R.（℣./℟.）、中文 领：/应：
function split(text: string, zh: boolean) {
  const note = NOTE_LINE.exec(text)
  if (note)
    return { label: '', body: '', noteNumber: note[1], parts: [{ text: note[2] }] as Piece[] }
  const m = zh ? /^(领|应)[：:]\s*(.*)$/s.exec(text) : /^([VR])\.\s*(.*)$/s.exec(text)
  const label = m ? (zh ? `${m[1]}：` : (m[1] === 'V' ? '℣.' : '℟.')) : ''
  const body = m ? m[2] : text
  return { label, body, noteNumber: '', parts: pieces(body) }
}
const laLines = computed(() => (props.la ?? []).map(text => split(text, false)))
const zhLines = computed(() => (props.zh ?? []).map(text => split(text, true)))
</script>

<template>
  <div class="mr-pair" :class="[`is-${display}`, { 'is-rubric': rubric }]">
    <div v-if="display !== 'chinese' && laLines.length" class="mr-col mr-la" lang="la">
      <p v-for="(line, i) in laLines" :key="i" :class="{ 'mr-note': line.noteNumber }">
        <sup v-if="line.noteNumber" class="mr-note-n">{{ line.noteNumber }}</sup>
        <span v-if="line.label" class="mr-label">{{ line.label }}</span><template v-for="(piece, k) in line.parts" :key="k"><sup v-if="piece.sup" class="mr-fn">{{ piece.sup }}</sup><template v-else>{{ piece.text }}</template></template>
      </p>
    </div>
    <div v-if="display !== 'latin' && (zhLines.length || zhMissing)" class="mr-col mr-zh" lang="zh-CN">
      <p v-for="(line, i) in zhLines" :key="i">
        <span v-if="line.label" class="mr-label">{{ line.label }}</span>{{ line.body }}
      </p>
      <p v-if="!zhLines.length && zhMissing" class="mr-missing">
        〔此部分中文尚未译出〕
      </p>
    </div>
  </div>
</template>

<style scoped>
.mr-pair {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  margin: 0.55rem 0;
  align-items: start;
}

.mr-pair.is-parallel {
  grid-template-columns: minmax(0, var(--lh-column-width, 50%)) minmax(0, 1fr);
}

.mr-pair.is-parallel > .mr-la { padding-right: 0.75rem; }
.mr-pair.is-parallel > .mr-zh { padding-left: 0.75rem; }

.mr-col p {
  margin: 0.3rem 0;
  line-height: 1.7;
  overflow-wrap: break-word;
}

.mr-zh {
  font-size: calc(1.04rem * var(--lh-zh-font-scale, 1));
  line-height: 1.8;
}

.mr-label {
  margin-right: 0.35em;
  color: var(--lh-red, #b3261e);
}

/* 正文里的脚注号（上标）与页脚脚注（书里排在页底的小字） */
.mr-fn {
  margin-left: 0.1em;
  color: var(--lh-red, #b3261e);
  font-size: 0.7em;
  font-weight: 600;
}

.mr-col p.mr-note {
  margin: 0.15rem 0 0.5rem 0.9rem;
  padding-left: 0.6rem;
  border-left: 2px solid var(--va-c-divider);
  color: var(--va-c-text-light);
  font-size: 0.82em;
  line-height: 1.55;
}

.mr-note-n {
  margin-right: 0.3em;
  color: var(--lh-red, #b3261e);
  font-weight: 600;
}

.mr-missing {
  color: var(--va-c-text-light);
  font-family: var(--va-font-sans, system-ui, sans-serif);
  font-size: 0.78em;
}

.is-rubric .mr-col {
  color: var(--lh-red, #b3261e);
  font-size: 0.85em;
  font-style: italic;
}

@media (max-width: 42rem) {
  .mr-pair.is-parallel {
    grid-template-columns: minmax(0, 1fr);
    gap: 0.4rem;
  }

  .mr-pair.is-parallel > .mr-la,
  .mr-pair.is-parallel > .mr-zh { padding: 0; }
}
</style>
