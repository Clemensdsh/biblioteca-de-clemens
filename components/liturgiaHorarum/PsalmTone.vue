<script setup lang="ts">
// One Latin psalm with an optional psalm tone: a select above it (default "不显示"); chosen, the tone's score
// (GABC drawn by exsurge, SVG) is shown over the first verse and every verse is pointed by jgabc's rules:
// accented syllable bold, preparatory syllables italic. With "不显示" the psalm is the original HTML, unchanged.
// Cuts the printed marks do not give are manual edit data (features/psalmTone/overrides.ts); with ?psalmEdit=1 in
// the address (or localStorage liturgiaHorarum.psalmTone.edit = 1) a small editor changes them on this computer and exports the file.
import { computed, onMounted, ref, watch } from 'vue'
import { applyOverrides, cutsOf, makeEntry, mergeEntries } from '../../features/psalmTone/overrides'
import type { Cut, OverrideEntry } from '../../features/psalmTone/overrides'
import { pointPsalm } from '../../features/psalmTone/point'
import { parseVerses, structureProblem } from '../../features/psalmTone/psalmHtml'
import { scoreWidth, startScoreWidth } from '../../features/psalmTone/scoreWidth'
import { NO_TONE, toneChoices } from '../../features/psalmTone/tones'
import type { ToneChoice } from '../../features/psalmTone/tones'

const props = defineProps<{ html: string, name: string }>()

const STORAGE_KEY = 'liturgiaHorarum.psalmTone.v1:'
const choice = ref(NO_TONE)
const choices = ref<ToneChoice[]>([])
const pointed = ref<string | null>(null)
const svg = ref('')
const problem = ref('')
const skippedNote = ref('')
const busy = ref(false)
const entries = ref<OverrideEntry[]>([])

const parsed = computed(() => parseVerses(props.html))
const effective = computed(() => applyOverrides(props.name, parsed.value, entries.value).verses)
const hasVerses = computed(() => parsed.value.length > 0)

const editing = ref(false)
onMounted(() => {
  try {
    choice.value = localStorage.getItem(STORAGE_KEY + props.name) ?? NO_TONE
    editing.value = new URLSearchParams(location.search).has('psalmEdit') || localStorage.getItem('liturgiaHorarum.psalmTone.edit') === '1'
  } catch {}
})

watch(choice, (value) => {
  try {
    if (value)
      localStorage.setItem(STORAGE_KEY + props.name, value)
    else
      localStorage.removeItem(STORAGE_KEY + props.name)
  } catch {}
})

// the tone list is read from jgabc the first time a select is opened or a choice is restored
async function ensureChoices() {
  if (choices.value.length)
    return
  const { listTones } = await import('../../features/psalmTone/toneClient')
  choices.value = toneChoices(await listTones())
}

let run = 0
async function apply() {
  const mine = ++run
  problem.value = ''
  skippedNote.value = ''
  if (!choice.value || !hasVerses.value) {
    pointed.value = null
    svg.value = ''
    return
  }
  busy.value = true
  try {
    await ensureChoices()
    const picked = choices.value.find(item => item.value === choice.value)
    if (!picked) {
      problem.value = '没有这个调式'
      pointed.value = null
      return
    }
    const { pointVerses, scoreGabc } = await import('../../features/psalmTone/toneClient')
    const { allOverrides } = await import('../../features/psalmTone/overridesClient')
    entries.value = (await allOverrides()).latin
    const result = await pointPsalm(props.html, picked.tone, picked.ending, pointVerses, entries.value)
    if (mine !== run)
      return
    pointed.value = result.ok ? result.html : null
    if (!result.ok) {
      problem.value = '没有可点词的节'
    }
    else {
      const notes = result.skipped.map(s => `第 ${s.verse} 节：${s.reason}`)
      for (const s of result.stale)
        notes.push(`手动数据与原文不符（原文已改？）：第 ${s.entry.from}–${s.entry.to} 节，未应用`)
      if (result.skipped.length || result.stale.length) {
        problem.value = result.skipped.length ? `第 ${result.skipped.map(s => s.verse).join('、')} 节未点词` : '手动数据失配'
        skippedNote.value = notes.join('\n')
        console.warn('[psalm tone]', props.name, notes)
      }
    }
    // the score shows the first verse jgabc's rules cover
    const first = effective.value.find(v => !v.problem)
    if (!first) {
      svg.value = ''
      return
    }
    const gabc = await scoreGabc(first.jtext, picked.tone, picked.ending)
    if (mine !== run)
      return
    const { renderGabc } = await import('../../features/psalmTone/renderScore')
    svg.value = await renderGabc(gabc, { color: 'currentColor' })
  }
  catch (error) {
    problem.value = `调式无法显示：${String(error)}`
    pointed.value = null
    svg.value = ''
  }
  finally {
    if (mine === run)
      busy.value = false
  }
}

watch([choice, () => props.html, scoreWidth], apply)
onMounted(() => {
  startScoreWidth()
  if (choice.value)
    apply()
})

// the score goes over the first verse (after the psalm's title lines), inside the psalm element
const shown = computed(() => {
  const html = pointed.value ?? props.html
  if (!choice.value || !svg.value)
    return html
  const first = html.search(/<p class="verse/)
  return first < 0 ? html : `${html.slice(0, first)}<div class="lh-tone-score">${svg.value}</div>${html.slice(first)}`
})

// ---- the editor (local edits; exported into public/data/psalm-tones/overrides.json) ----
const editVerse = ref(1)
const editCuts = ref<Array<'' | '*' | '†'>>([])
const editWords = computed(() => parsed.value[editVerse.value - 1]?.words.map(w => w.text) ?? [])
const editMarks = computed<Cut[]>(() => editCuts.value.flatMap((mark, after) => (mark ? [{ verse: editVerse.value, after, mark }] : [])))
const editProblem = computed(() => {
  const verse = parsed.value[editVerse.value - 1]
  if (!verse)
    return ''
  const marks = editMarks.value.map(c => c.mark)
  const words = verse.words.map(w => w.text)
  const text = words.reduce((acc, w, i) => `${acc}${i ? ' ' : ''}${w}${editCuts.value[i] ? ` ${editCuts.value[i]}` : ''}`, '')
  return structureProblem(marks, text) ?? ''
})

watch([editVerse, effective, editing], () => {
  const verse = effective.value[editVerse.value - 1]
  if (!verse)
    return
  const cuts = Array.from({ length: verse.words.length }, () => '' as '' | '*' | '†')
  for (const cut of cutsOf(editVerse.value, verse.jtext)) {
    if (cut.after >= 0 && cut.after < cuts.length)
      cuts[cut.after] = cut.mark
  }
  editCuts.value = cuts
}, { immediate: true })

function cycle(i: number) {
  const next = { '': '*', '*': '†', '†': '' } as const
  editCuts.value = editCuts.value.map((mark, k) => (k === i ? next[mark] : mark))
}

async function saveEdit() {
  const { localOverrides, saveLocalOverrides, allOverrides } = await import('../../features/psalmTone/overridesClient')
  const entry = makeEntry(props.name, parsed.value, editVerse.value, editVerse.value, editMarks.value, { note: 'edited by hand' })
  const local = localOverrides()
  saveLocalOverrides({ ...local, latin: mergeEntries(local.latin.filter(e => !(e.psalm === entry.psalm && e.from === entry.from && e.to === entry.to)), [entry]) })
  entries.value = (await allOverrides()).latin
  await apply()
}

async function skipVerse() {
  const { localOverrides, saveLocalOverrides, allOverrides } = await import('../../features/psalmTone/overridesClient')
  const entry = makeEntry(props.name, parsed.value, editVerse.value, editVerse.value, [], { skip: true, note: 'left unpointed by hand' })
  const local = localOverrides()
  saveLocalOverrides({ ...local, latin: mergeEntries(local.latin.filter(e => !(e.psalm === entry.psalm && e.from === entry.from && e.to === entry.to)), [entry]) })
  entries.value = (await allOverrides()).latin
  await apply()
}

async function exportAll() {
  const { downloadOverrides } = await import('../../features/psalmTone/overridesClient')
  await downloadOverrides()
}
</script>

<template>
  <div class="lh-psalm-tone">
    <label v-if="hasVerses" class="lh-tone-pick no-print" lang="zh-CN">
      <span>圣咏调式</span>
      <select v-model="choice" @focus="ensureChoices">
        <option :value="NO_TONE">不显示</option>
        <option v-for="item in choices" :key="item.value" :value="item.value">{{ item.label }}</option>
        <option v-if="choice && !choices.length" :value="choice">{{ choice }}</option>
      </select>
      <span v-if="busy" class="lh-tone-note">…</span>
      <span v-if="problem" class="lh-tone-note" :title="skippedNote">{{ problem }}</span>
    </label>
    <div v-if="editing && choice" class="lh-tone-edit no-print" lang="zh-CN">
      <label>节
        <select v-model.number="editVerse">
          <option v-for="n in parsed.length" :key="n" :value="n">{{ n }}</option>
        </select>
      </label>
      <span class="lh-tone-words">
        <template v-for="(word, i) in editWords" :key="i">{{ word }}<button v-if="i < editWords.length - 1" type="button" class="lh-tone-cut" :class="{ 'is-cut': editCuts[i] }" @click="cycle(i)">{{ editCuts[i] || '·' }}</button></template>
      </span>
      <span v-if="editProblem" class="lh-tone-note">{{ editProblem }}</span>
      <button type="button" :disabled="Boolean(editProblem)" @click="saveEdit">保存到本机</button>
      <button type="button" @click="skipVerse">本节不点词</button>
      <button type="button" @click="exportAll">导出 JSON</button>
    </div>
    <div class="lh-psalm-body" v-html="shown" />
  </div>
</template>

<style scoped>
.lh-psalm-tone,
.lh-psalm-body {
  display: contents;
}

.lh-tone-pick {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 0.4rem 0.6rem;
  align-items: center;
  margin: 0.8rem 0 0.2rem;
  color: var(--va-c-text-light);
  font-family: var(--va-font-sans, system-ui, sans-serif);
  font-size: 0.82rem;
}

.lh-tone-pick select,
.lh-tone-edit select {
  min-height: 2rem;
  border: 1px solid var(--va-c-divider);
  border-radius: 4px;
  background: var(--va-c-bg);
  color: var(--va-c-text);
  font: inherit;
}

.lh-tone-note {
  color: var(--lh-red);
}

.lh-tone-edit {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem 0.6rem;
  align-items: center;
  margin: 0.2rem 0 0.6rem;
  padding: 0.4rem 0.6rem;
  border: 1px dashed var(--va-c-divider);
  border-radius: 4px;
  color: var(--va-c-text-light);
  font-family: var(--va-font-sans, system-ui, sans-serif);
  font-size: 0.82rem;
}

.lh-tone-words {
  line-height: 2;
}

.lh-tone-cut {
  min-width: 1.4rem;
  margin: 0 0.15rem;
  padding: 0 0.2rem;
  border: 1px solid var(--va-c-divider);
  border-radius: 3px;
  background: none;
  color: var(--va-c-text-light);
  cursor: pointer;
}

.lh-tone-cut.is-cut {
  border-color: var(--lh-red);
  color: var(--lh-red);
}

/* a wide score scrolls sideways instead of shrinking; the SVG keeps its own size */
.lh-psalm-body :deep(.lh-tone-score) {
  max-width: 100%;
  margin: 0.4rem 0 0.8rem;
  overflow-x: auto;
  -webkit-overflow-scrolling: touch;
  line-height: 0;
}

.lh-psalm-body :deep(.lh-tone-score svg) {
  max-width: none;
  /* notes are <use> glyphs without a fill of their own: they take the text colour, in dark mode too */
  fill: currentColor;
}
</style>
