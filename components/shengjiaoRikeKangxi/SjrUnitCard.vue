<script setup lang="ts">
import { computed } from 'vue'
import {
  byScript,
  type ScriptMode,
  type SjrLeaf,
  type SjrUnit,
  unitText,
} from '../../features/shengjiaoRikeKangxi/data'

defineOptions({ name: 'SjrUnitCard' })

const props = defineProps<{
  unit: SjrUnit
  leaves: Record<string, SjrLeaf>
  script: ScriptMode
  showNotes: boolean
  activeLeafId?: string
}>()

const emit = defineEmits<{
  selectLeaf: [leafId: string, openModal: boolean]
}>()

const ESCAPE: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
}

const unitLeaves = computed(() =>
  props.unit.leaves
    .map(id => props.leaves[id])
    .filter((x): x is SjrLeaf => Boolean(x)),
)

const labelZh = computed(() =>
  byScript(props.script, props.unit.labelHant, props.unit.labelHans),
)

const langAttr = computed(() => (props.script === 'hans' ? 'zh-CN' : 'zh-Hant'))

function formatLiturgicalHtml(raw: string): string {
  return raw
    .trim()
    .split(/\n+/)
    .map((line) => {
      const escaped = line
        .replace(/[&<>"]/g, c => ESCAPE[c])
        .replace(/(✠)/g, '<span class="sjr-red-mark">$1</span>')
        .replace(/(℣\s*(?:啓|启|啟)?[：:]?|℟\s*(?:應|应)?[：:]?)/g, '<span class="sjr-red-mark">$1</span>')
        .replace(/(^|[。！？\s])((?:啟|啓|启|應|应|領|领|眾|众)[：:])/g, '$1<span class="sjr-red-mark">$2</span>')
        .replace(/(【[^】]+】)/g, '<span class="sjr-sub-label">$1</span>')
        .replace(/(（[^）]+）)/g, '<span class="sjr-inline-rubric">$1</span>')
      return `<p>${escaped}</p>`
    })
    .join('')
}

const renderedHtml = computed(() => formatLiturgicalHtml(unitText(props.unit, props.script)))
</script>

<template>
  <section
    class="sjr-unit"
    :class="[
      `is-${unit.kind}`,
      { 'is-active-leaf': activeLeafId && unit.leaves.includes(activeLeafId) },
    ]"
  >
    <template v-if="unit.kind === 'heading'">
      <div class="sjr-heading-row">
        <h3 class="sjr-heading-title" :lang="langAttr">
          {{ unitText(unit, script) }}
        </h3>
        <span v-if="unitLeaves.length" class="sjr-folios no-print">
          <button
            v-for="lf in unitLeaves"
            :key="lf.id"
            type="button"
            class="sjr-folio"
            :class="{ 'is-current': activeLeafId === lf.id }"
            :title="`${byScript(script, lf.folioHant, lf.folioHans)}（点击切换原叶，双击放大）`"
            @click="emit('selectLeaf', lf.id, false)"
            @dblclick="emit('selectLeaf', lf.id, true)"
          >
            {{ lf.folioShort }}
          </button>
        </span>
      </div>
    </template>

    <template v-else-if="unit.kind === 'rubric'">
      <div class="sjr-rubric-row">
        <div class="sjr-rubric-body" :lang="langAttr" v-html="renderedHtml" />
        <span v-if="unitLeaves.length" class="sjr-folios no-print">
          <button
            v-for="lf in unitLeaves"
            :key="lf.id"
            type="button"
            class="sjr-folio"
            :class="{ 'is-current': activeLeafId === lf.id }"
            :title="`${byScript(script, lf.folioHant, lf.folioHans)}（点击切换原叶，双击放大）`"
            @click="emit('selectLeaf', lf.id, false)"
            @dblclick="emit('selectLeaf', lf.id, true)"
          >
            {{ lf.folioShort }}
          </button>
        </span>
      </div>
    </template>

    <template v-else>
      <header class="sjr-card-head">
        <div class="sjr-title-wrap">
          <span v-if="labelZh" class="sjr-label" :lang="langAttr">{{ labelZh }}</span>
        </div>
        <span v-if="unitLeaves.length" class="sjr-folios no-print">
          <button
            v-for="lf in unitLeaves"
            :key="lf.id"
            type="button"
            class="sjr-folio"
            :class="{ 'is-current': activeLeafId === lf.id }"
            :title="`${byScript(script, lf.folioHant, lf.folioHans)}（点击定位原书半叶）`"
            @click="emit('selectLeaf', lf.id, false)"
          >
            {{ lf.folioShort }}
          </button>
          <button
            type="button"
            class="sjr-folio sjr-folio-zoom"
            title="弹窗放大查看原书扫描页"
            aria-label="放大查看扫描页"
            @click="emit('selectLeaf', unitLeaves[0].id, true)"
          >
            原图
          </button>
        </span>
      </header>

      <div
        class="sjr-text"
        :class="{ 'is-orig': script === 'orig' }"
        :lang="langAttr"
        v-html="renderedHtml"
      />
    </template>

    <div v-if="showNotes && unit.notes?.length" class="sjr-notes" :lang="langAttr">
      <ul class="sjr-gloss-list">
        <li v-for="(n, idx) in unit.notes" :key="idx">
          <b>{{ byScript(script, n.termHant, n.termHans) }}</b>：{{ byScript(script, n.glossHant, n.glossHans) }}
        </li>
      </ul>
    </div>
  </section>
</template>

<style scoped>
.sjr-unit {
  margin-bottom: 1.15rem;
  padding: 0.75rem 0.95rem;
  border: 1px solid color-mix(in srgb, var(--va-c-divider) 75%, transparent);
  border-radius: 6px;
  background: color-mix(in srgb, var(--va-c-bg) 92%, transparent);
  transition: border-color 0.18s ease, background-color 0.18s ease;
}

.sjr-unit.is-heading {
  margin-top: 1.35rem;
  margin-bottom: 0.7rem;
  padding: 0.48rem 0.85rem;
  border: none;
  border-left: 3.5px solid var(--sjr-red);
  border-radius: 0 5px 5px 0;
  background: color-mix(in srgb, var(--sjr-red) 6%, var(--va-c-bg));
}

.sjr-heading-row {
  display: flex;
  gap: 0.75rem;
  align-items: center;
  justify-content: space-between;
}

.sjr-heading-title {
  margin: 0;
  color: var(--sjr-red);
  font-size: 1.06em;
  font-weight: 700;
  letter-spacing: 0.04em;
  line-height: 1.5;
}

.sjr-unit.is-rubric {
  padding: 0.55rem 0.85rem;
  border-style: dashed;
  border-color: color-mix(in srgb, var(--sjr-red) 35%, var(--va-c-divider));
  background: color-mix(in srgb, var(--sjr-red) 4%, var(--va-c-bg));
}

.sjr-unit.is-active-leaf {
  border-color: color-mix(in srgb, var(--sjr-amber) 70%, var(--va-c-divider));
}

.sjr-rubric-row {
  display: flex;
  gap: 0.75rem;
  align-items: flex-start;
  justify-content: space-between;
}

.sjr-rubric-body {
  flex: 1;
  color: var(--sjr-red);
  font-size: 0.92em;
  line-height: 1.75;
}

.sjr-rubric-body :deep(p) {
  margin: 0;
}

.sjr-card-head {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  align-items: baseline;
  justify-content: space-between;
  margin-bottom: 0.45rem;
  padding-bottom: 0.35rem;
  border-bottom: 1px solid color-mix(in srgb, var(--va-c-divider) 60%, transparent);
}

.sjr-title-wrap {
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem;
  align-items: baseline;
}

.sjr-label {
  color: var(--sjr-red);
  font-weight: 700;
  font-size: 0.98em;
}

.sjr-folios {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 0.28rem;
  align-items: center;
  flex-shrink: 0;
}

.sjr-folio {
  padding: 0.12rem 0.48rem;
  border: 1px solid var(--va-c-divider);
  border-radius: 4px;
  background: var(--va-c-bg);
  color: var(--va-c-text-light);
  font-family: var(--va-font-sans, system-ui, sans-serif);
  font-size: 0.74rem;
  line-height: 1.4;
  cursor: pointer;
}

.sjr-folio:hover {
  border-color: var(--sjr-red);
  color: var(--sjr-red);
}

.sjr-folio.is-current {
  border-color: var(--sjr-amber);
  background: color-mix(in srgb, var(--sjr-amber) 16%, var(--va-c-bg));
  color: var(--va-c-text);
  font-weight: 600;
}

.sjr-folio-zoom {
  color: var(--sjr-red);
}

.sjr-text {
  line-height: 1.9;
  letter-spacing: 0.02em;
}

.sjr-text.is-orig {
  letter-spacing: 0.05em;
}

.sjr-text :deep(p) {
  margin: 0.35rem 0;
}

.sjr-text :deep(.sjr-red-mark) {
  color: var(--sjr-red);
  font-weight: 700;
}

.sjr-text :deep(.sjr-sub-label) {
  color: var(--sjr-red);
  font-weight: 600;
  font-size: 0.92em;
}

.sjr-text :deep(.sjr-inline-rubric) {
  color: var(--sjr-red);
  font-size: 0.9em;
}

.sjr-notes {
  margin-top: 0.6rem;
  padding-top: 0.5rem;
  border-top: 1px dashed var(--va-c-divider);
  color: var(--va-c-text-light);
  font-family: var(--va-font-sans, system-ui, sans-serif);
  font-size: 0.8rem;
  line-height: 1.6;
}

.sjr-gloss-list {
  margin: 0;
  padding-left: 1.1rem;
}

.sjr-gloss-list li {
  margin: 0.15rem 0;
}

@media (max-width: 640px) {
  .sjr-rubric-row {
    flex-direction: column;
    gap: 0.35rem;
  }
}
</style>
