<script setup lang="ts">
// The editor of a Chinese psalm's manual edit data (public/data/psalm-tones/overrides.json, "zh"): the same file, hash and
// stale check as the Latin editor of PsalmTone.vue. For one verse it puts a mark at the end of a line that lacks it
// (※ or †), and moves where a part of the tone begins (起始 / 折转 / 中止 / 终止: it begins on the character clicked and
// covers as many 字位 as the part has). Edits are kept on this computer until exported into the file.
import { computed, ref, watch } from 'vue'
import { makeZhEntry, mergeZhEntries } from '../../features/psalmTone/overrides'
import type { ZhOverrideEntry, ZhPart, ZhPos } from '../../features/psalmTone/overrides'
import { parseLine } from '../../features/psalmTone/zhPoint'

const props = defineProps<{
  version: 'hkdlc' | 'wanyou'
  psalm: string
  /** the psalm's body lines as the data has them */
  body: string[]
  /** the verses as pointed now: the lines they are made of (1-based first line) */
  rows: Array<{ verse: number, firstLine: number, lines: string[], parts?: { start: string, flex: string, mediant: string, term: string }, issues: string[] }>
}>()
const emit = defineEmits<{ saved: [] }>()

const verse = ref(1)
const part = ref<ZhPart>('term')
const marks = ref<Record<number, '' | '※' | '†'>>({})
const place = ref<Partial<Record<ZhPart, ZhPos>>>({})
const status = ref('')

const row = computed(() => props.rows[verse.value - 1])
const lineNumbers = computed(() => (row.value ? row.value.lines.map((_, i) => row.value.firstLine + i) : []))
const range = computed(() => ({ from: lineNumbers.value[0] ?? 1, to: lineNumbers.value.at(-1) ?? 1 }))

const LETTER = /[\p{L}\p{N}]/u
const charsOf = (raw: string) => [...parseLine(raw).text].filter(c => LETTER.test(c))

watch([verse, () => props.rows], () => {
  marks.value = {}
  place.value = {}
  status.value = ''
}, { immediate: true })

const PART_NAMES: Record<ZhPart, string> = { start: '起始', flex: '折转', mediant: '中止', term: '终止' }

function put(line: number, char: number) {
  place.value = { ...place.value, [part.value]: { line, char } }
}

function setMark(line: number, mark: '' | '※' | '†') {
  marks.value = { ...marks.value, [line]: mark }
}

const empty = computed(() => !Object.values(marks.value).some(Boolean) && !Object.keys(place.value).length)

async function save() {
  const client = await import('../../features/psalmTone/overridesClient')
  const entry = makeZhEntry(props.version, props.psalm, props.body, range.value.from, range.value.to, {
    marks: Object.entries(marks.value).filter(([, m]) => m).map(([line, mark]) => ({ line: Number(line), mark: mark as '※' | '†' })),
    place: Object.keys(place.value).length ? place.value : undefined,
    note: 'edited by hand',
    basis: '手动调整（本机编辑，待写入仓库时补依据）',
  })
  const local = client.localOverrides()
  const same = (e: ZhOverrideEntry) => e.version === entry.version && e.psalm === entry.psalm && e.from === entry.from && e.to === entry.to
  client.saveLocalOverrides({ ...local, zh: mergeZhEntries(local.zh.filter(e => !same(e)), [entry]) })
  status.value = '已保存到本机'
  emit('saved')
}

async function clearVerse() {
  const client = await import('../../features/psalmTone/overridesClient')
  const local = client.localOverrides()
  client.saveLocalOverrides({ ...local, zh: local.zh.filter(e => !(e.version === props.version && e.psalm === props.psalm && e.from === range.value.from && e.to === range.value.to)) })
  status.value = '已清除本机对本节的修改'
  emit('saved')
}

async function exportAll() {
  const client = await import('../../features/psalmTone/overridesClient')
  await client.downloadOverrides()
}
</script>

<template>
  <div v-if="rows.length" class="zt-editor no-print" lang="zh-CN">
    <div class="zt-editor-bar">
      <label>节
        <select v-model.number="verse">
          <option v-for="r in rows" :key="r.verse" :value="r.verse">{{ r.verse }}</option>
        </select>
      </label>
      <label v-for="(name, key) in PART_NAMES" :key="key"><input v-model="part" type="radio" :value="key"> {{ name }}</label>
      <span class="zt-editor-hint">选一个部分，再点字：它从那个字起（共该部分的字数）</span>
    </div>
    <div v-for="(raw, i) in row?.lines ?? []" :key="i" class="zt-editor-line">
      <span class="zt-editor-no">{{ lineNumbers[i] }}</span>
      <template v-for="(c, ci) in charsOf(raw)" :key="ci">
        <button type="button" class="zt-char" :class="Object.entries(place).filter(([, p]) => p && p.line === lineNumbers[i] && p.char === ci).map(([k]) => `is-${k}`)" @click="put(lineNumbers[i], ci)">{{ c }}</button>
      </template>
      <select class="zt-mark" :value="marks[lineNumbers[i]] ?? ''" @change="setMark(lineNumbers[i], ($event.target as HTMLSelectElement).value as '' | '※' | '†')">
        <option value="">不补标记</option>
        <option value="※">补 ※</option>
        <option value="†">补 †</option>
      </select>
    </div>
    <div class="zt-editor-bar">
      <button type="button" :disabled="empty" @click="save">保存到本机</button>
      <button type="button" @click="clearVerse">清除本节</button>
      <button type="button" @click="exportAll">导出 JSON</button>
      <span v-if="status">{{ status }}</span>
    </div>
  </div>
</template>

<style scoped>
.zt-editor {
  margin: 0.6rem 0;
  padding: 0.5rem 0.7rem;
  border: 1px dashed var(--va-c-divider);
  border-radius: 4px;
  color: var(--va-c-text-light);
  font-family: var(--va-font-sans, system-ui, sans-serif);
  font-size: 0.82rem;
}

.zt-editor-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem 0.8rem;
  align-items: center;
  margin: 0.3rem 0;
}

.zt-editor-line {
  display: flex;
  flex-wrap: wrap;
  gap: 2px;
  align-items: center;
  margin: 0.25rem 0;
}

.zt-editor-no {
  min-width: 1.6rem;
  color: var(--va-c-text-light);
  font-size: 0.75em;
}

.zt-char {
  min-width: 1.5rem;
  padding: 0.1rem 0.15rem;
  border: 1px solid var(--va-c-divider);
  border-radius: 3px;
  background: none;
  color: var(--va-c-text);
  font: inherit;
  cursor: pointer;
}

.zt-char.is-start { background: color-mix(in srgb, #3b82f6 35%, transparent); }
.zt-char.is-flex { background: color-mix(in srgb, #22c55e 38%, transparent); }
.zt-char.is-mediant { background: color-mix(in srgb, #f59e0b 40%, transparent); }
.zt-char.is-term { background: color-mix(in srgb, #ef4444 30%, transparent); }

.zt-mark {
  margin-left: 0.4rem;
  border: 1px solid var(--va-c-divider);
  border-radius: 4px;
  background: var(--va-c-bg);
  color: var(--va-c-text);
  font: inherit;
}
</style>
