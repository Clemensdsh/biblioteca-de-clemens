<script setup lang="ts">
import { computed } from 'vue'
import {
  byScript,
  type Missale1670Leaf,
  type Missale1670Unit,
  type ScriptMode,
  unitText,
} from '../../features/missale1670/data'

defineOptions({ name: 'M1670UnitCard' })

const props = defineProps<{
  unit: Missale1670Unit
  leaves: Record<string, Missale1670Leaf>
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
    .filter((x): x is Missale1670Leaf => Boolean(x)),
)

const labelZh = computed(() =>
  byScript(props.script, props.unit.labelHant, props.unit.labelHans),
)

const yunyunText = computed(() =>
  byScript(props.script, props.unit.yunyunNoteHant, props.unit.yunyunNoteHans),
)

const langAttr = computed(() => (props.script === 'hans' ? 'zh-CN' : 'zh-Hant'))

function formatLiturgicalHtml(raw: string): string {
  return raw
    .trim()
    .split(/\n+/)
    .map((line) => {
      const escaped = line
        .replace(/[&<>"]/g, c => ESCAPE[c])
        .replace(/(✠)/g, '<span class="m16-red-mark">$1</span>')
        .replace(/(℣\s*(?:啓|启)?[：:]?|℟\s*(?:應|应)?[：:]?)/g, '<span class="m16-red-mark">$1</span>')
        .replace(/(^|[。！？\s])((?:啓|启|應|应)\s)(?=\S)/g, '$1<span class="m16-red-mark">$2</span>')
        .replace(/(【[^】]+】)/g, '<span class="m16-sub-label">$1</span>')
        .replace(/(（[^）]*(?:鐸德|铎德|副祭|跪念|平日彌撒|平日弥撒|受難主日|受难主日|信經|信经)[^）]*）)/g, '<span class="m16-inline-rubric">$1</span>')
      return `<p>${escaped}</p>`
    })
    .join('')
}

const renderedHtml = computed(() => formatLiturgicalHtml(unitText(props.unit, props.script)))
</script>

<template>
  <section
    class="m16-unit"
    :class="[
      `is-${unit.kind}`,
      { 'is-active-leaf': activeLeafId && unit.leaves.includes(activeLeafId) },
    ]"
  >
    <template v-if="unit.kind === 'heading'">
      <div class="m16-heading-row">
        <h3 class="m16-heading-title" :lang="langAttr">
          {{ unitText(unit, script) }}
        </h3>
        <span v-if="unitLeaves.length" class="m16-folios no-print">
          <button
            v-for="lf in unitLeaves"
            :key="lf.id"
            type="button"
            class="m16-folio"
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
      <div class="m16-rubric-row">
        <div class="m16-rubric-body" :lang="langAttr" v-html="renderedHtml" />
        <span v-if="unitLeaves.length" class="m16-folios no-print">
          <button
            v-for="lf in unitLeaves"
            :key="lf.id"
            type="button"
            class="m16-folio"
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
      <header class="m16-card-head">
        <div class="m16-title-wrap">
          <span v-if="labelZh" class="m16-label" :lang="langAttr">{{ labelZh }}</span>
          <span v-if="unit.labelLa" class="m16-label-la" lang="la">{{ unit.labelLa }}</span>
          <span v-if="unit.scriptureRef" class="m16-ref" lang="la">{{ unit.scriptureRef }}</span>
        </div>
        <span v-if="unitLeaves.length" class="m16-folios no-print">
          <button
            v-for="lf in unitLeaves"
            :key="lf.id"
            type="button"
            class="m16-folio"
            :class="{ 'is-current': activeLeafId === lf.id }"
            :title="`${byScript(script, lf.folioHant, lf.folioHans)}（点击定位原书半叶）`"
            @click="emit('selectLeaf', lf.id, false)"
          >
            {{ lf.folioShort }}
          </button>
          <button
            type="button"
            class="m16-folio m16-folio-zoom"
            title="弹窗放大查看原书扫描页"
            aria-label="放大查看扫描页"
            @click="emit('selectLeaf', unitLeaves[0].id, true)"
          >
            原图
          </button>
        </span>
      </header>

      <div
        class="m16-text"
        :class="{ 'is-orig': script === 'orig' }"
        :lang="langAttr"
        v-html="renderedHtml"
      />
    </template>

    <div v-if="showNotes && (yunyunText || unit.notes?.length)" class="m16-notes" :lang="langAttr">
      <p v-if="yunyunText" class="m16-yunyun">
        <span class="m16-note-badge">{{ script === 'hans' ? '省文互见' : '省文互見' }}</span>
        {{ yunyunText }}
      </p>
      <ul v-if="unit.notes?.length" class="m16-gloss-list">
        <li v-for="(n, idx) in unit.notes" :key="idx">
          <b>{{ byScript(script, n.termHant, n.termHans) }}</b>：{{ byScript(script, n.glossHant, n.glossHans) }}
        </li>
      </ul>
    </div>
  </section>
</template>

<style scoped>
.m16-unit {
  margin-bottom: 1.15rem;
  padding: 0.75rem 0.95rem;
  border: 1px solid color-mix(in srgb, var(--va-c-divider) 75%, transparent);
  border-radius: 6px;
  background: color-mix(in srgb, var(--va-c-bg) 92%, transparent);
  transition: border-color 0.18s ease, background-color 0.18s ease;
}

.m16-unit.is-heading {
  margin-top: 1.35rem;
  margin-bottom: 0.7rem;
  padding: 0.48rem 0.85rem;
  border: none;
  border-left: 3.5px solid var(--m16-red);
  border-radius: 0 5px 5px 0;
  background: color-mix(in srgb, var(--m16-red) 6%, var(--va-c-bg));
}

.m16-heading-row {
  display: flex;
  gap: 0.75rem;
  align-items: center;
  justify-content: space-between;
}

.m16-heading-title {
  margin: 0;
  color: var(--m16-red);
  font-size: 1.06em;
  font-weight: 700;
  letter-spacing: 0.04em;
  line-height: 1.5;
}

.m16-unit.is-rubric {
  padding: 0.55rem 0.85rem;
  border-style: dashed;
  border-color: color-mix(in srgb, var(--m16-red) 35%, var(--va-c-divider));
  background: color-mix(in srgb, var(--m16-red) 4%, var(--va-c-bg));
}

.m16-unit.is-active-leaf {
  border-color: color-mix(in srgb, var(--m16-amber) 70%, var(--va-c-divider));
}

.m16-rubric-row {
  display: flex;
  gap: 0.75rem;
  align-items: flex-start;
  justify-content: space-between;
}

.m16-rubric-body {
  flex: 1;
  color: var(--m16-red);
  font-size: 0.92em;
  line-height: 1.75;
}

.m16-rubric-body :deep(p) {
  margin: 0;
}

.m16-card-head {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  align-items: baseline;
  justify-content: space-between;
  margin-bottom: 0.45rem;
  padding-bottom: 0.35rem;
  border-bottom: 1px solid color-mix(in srgb, var(--va-c-divider) 60%, transparent);
}

.m16-title-wrap {
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem;
  align-items: baseline;
}

.m16-label {
  color: var(--m16-red);
  font-weight: 700;
  font-size: 0.98em;
}

.m16-label-la {
  color: var(--va-c-text-light);
  font-family: Georgia, 'Times New Roman', serif;
  font-size: 0.82rem;
  font-style: italic;
}

.m16-ref {
  padding: 0.05rem 0.42rem;
  border-radius: 999px;
  background: color-mix(in srgb, var(--m16-amber) 16%, transparent);
  color: var(--va-c-text-light);
  font-family: var(--va-font-sans, system-ui, sans-serif);
  font-size: 0.74rem;
}

.m16-folios {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 0.28rem;
  align-items: center;
  flex-shrink: 0;
}

.m16-folio {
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

.m16-folio:hover {
  border-color: var(--m16-red);
  color: var(--m16-red);
}

.m16-folio.is-current {
  border-color: var(--m16-amber);
  background: color-mix(in srgb, var(--m16-amber) 16%, var(--va-c-bg));
  color: var(--va-c-text);
  font-weight: 600;
}

.m16-folio-zoom {
  color: var(--m16-red);
}

.m16-text {
  line-height: 1.9;
  letter-spacing: 0.02em;
}

.m16-text.is-orig {
  letter-spacing: 0.05em;
}

.m16-text :deep(p) {
  margin: 0.35rem 0;
}

.m16-text :deep(.m16-red-mark) {
  color: var(--m16-red);
  font-weight: 700;
}

.m16-text :deep(.m16-sub-label) {
  color: var(--m16-red);
  font-weight: 600;
  font-size: 0.92em;
}

.m16-text :deep(.m16-inline-rubric) {
  color: var(--m16-red);
  font-size: 0.9em;
}

.m16-notes {
  margin-top: 0.6rem;
  padding-top: 0.5rem;
  border-top: 1px dashed var(--va-c-divider);
  color: var(--va-c-text-light);
  font-family: var(--va-font-sans, system-ui, sans-serif);
  font-size: 0.8rem;
  line-height: 1.6;
}

.m16-yunyun {
  margin: 0 0 0.35rem;
}

.m16-note-badge {
  display: inline-block;
  margin-right: 0.35rem;
  padding: 0 0.4rem;
  border-radius: 3px;
  background: color-mix(in srgb, var(--m16-red) 14%, transparent);
  color: var(--m16-red);
  font-size: 0.73rem;
  font-weight: 600;
}

.m16-gloss-list {
  margin: 0;
  padding-left: 1.1rem;
}

.m16-gloss-list li {
  margin: 0.15rem 0;
}

@media (max-width: 640px) {
  .m16-rubric-row {
    flex-direction: column;
    gap: 0.35rem;
  }
}
</style>
