// /missale-1962/ 页面状态的响应式封装：数据加载、各开关、当日 1962 抬头。
// 当日抬头另行请求，失败静默降级，不阻塞常规数据加载。
import { computed, reactive, ref } from 'vue'
import { loadOldRiteDay, type OldRiteDay } from '../features/dies/oldRite'
import type { MassForm, Ordo1962Data } from '../features/missale1962/schema'
import { defaultState, flagsFor, isPrayerExpanded, loadOrdo, localDate, type MissaleState, setAllPrayers, togglePrayer, visibleAnchors, visibleSections } from '../features/missale1962/state'

export function useMissale1962() {
  const state = reactive<MissaleState>(defaultState())
  const data = ref<Ordo1962Data>()
  const error = ref('')
  const oldRite = ref<OldRiteDay>()
  const date = ref(localDate())

  const flags = computed(() => flagsFor(state))
  const anchors = computed(() => (data.value ? visibleAnchors(data.value, flags.value) : []))
  const sections = computed(() => (data.value ? visibleSections(data.value, anchors.value) : []))
  const anchorById = computed(() => new Map(anchors.value.map(a => [a.id, a])))

  async function load(fetcher?: typeof fetch) {
    try {
      data.value = await loadOrdo(fetcher)
      error.value = ''
    }
    catch (cause) {
      error.value = cause instanceof Error ? cause.message : String(cause)
    }
  }

  async function loadDay(next = date.value) {
    date.value = next
    oldRite.value = undefined
    try {
      oldRite.value = await loadOldRiteDay(next)
    }
    catch {
      oldRite.value = undefined
    }
  }

  return {
    state,
    data,
    error,
    oldRite,
    date,
    flags,
    anchors,
    sections,
    anchorById,
    load,
    loadDay,
    setForm: (form: MassForm) => { state.form = form },
    isPrayerExpanded: (anchorId: string, index: number) => isPrayerExpanded(state, anchorId, index),
    togglePrayer: (anchorId: string, index: number) => togglePrayer(state, anchorId, index),
    setAllPrayers: (open: boolean) => setAllPrayers(state, open),
  }
}
