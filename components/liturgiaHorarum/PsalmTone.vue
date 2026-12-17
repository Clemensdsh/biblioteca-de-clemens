<script setup lang="ts">
// One Latin psalm with an optional psalm tone: a select above it (default "不显示"); chosen, the tone's score
// (GABC drawn by exsurge, SVG) is shown over the first verse and every verse is pointed by jgabc's rules:
// accented syllable bold, preparatory syllables italic. With "不显示" the psalm is the original HTML, unchanged.
import { computed, onMounted, ref, watch } from 'vue'
import { pointPsalm } from '../../features/psalmTone/point'
import { verseGroups } from '../../features/psalmTone/psalmHtml'
import { protectVerse } from '../../features/psalmTone/protect'
import { NO_TONE, toneChoices } from '../../features/psalmTone/tones'
import type { ToneChoice } from '../../features/psalmTone/tones'

const props = defineProps<{ html: string, name: string }>()

const STORAGE_KEY = 'liturgiaHorarum.psalmTone.v1:'
const choice = ref(NO_TONE)
const choices = ref<ToneChoice[]>([])
const pointed = ref<string | null>(null)
const svg = ref('')
const problem = ref('')
const busy = ref(false)

const groups = computed(() => verseGroups(props.html))
const hasVerses = computed(() => groups.value.verses.length > 0)

onMounted(() => {
  try { choice.value = localStorage.getItem(STORAGE_KEY + props.name) ?? NO_TONE } catch {}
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
    const verses = groups.value.verses
    const rebuilt = await pointPsalm(props.html, picked.tone, picked.ending, pointVerses)
    if (mine !== run)
      return
    pointed.value = rebuilt.ok ? rebuilt.html : null
    if (!rebuilt.ok) {
      problem.value = '点词与原文对不上，已显示原文'
      console.warn('[psalm tone]', props.name, rebuilt.reason)
    }
    const gabc = await scoreGabc(protectVerse(verses[0].text).clean, picked.tone, picked.ending)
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

watch([choice, () => props.html], apply)
onMounted(() => { if (choice.value) apply() })

// the score goes over the first verse (after the psalm's title lines), inside the psalm element
const shown = computed(() => {
  const html = pointed.value ?? props.html
  if (!choice.value || !svg.value)
    return html
  const first = html.search(/<p class="verse/)
  return first < 0 ? html : `${html.slice(0, first)}<div class="lh-tone-score">${svg.value}</div>${html.slice(first)}`
})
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
      <span v-if="problem" class="lh-tone-note">{{ problem }}</span>
    </label>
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

.lh-tone-pick select {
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
