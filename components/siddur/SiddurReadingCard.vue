<script setup lang="ts">
// 每日读经卡片。只依赖 Vue 与 features/siddur/readings.ts（不引用 Valaxy）。
// 所有经文与版本信息都来自构建时生成的 JSON（Sefaria API）；这里不写任何经文。
import { computed, ref, watch } from 'vue'
import type { SiddurDay, SiddurManifest, SiddurMonth, SiddurText } from '../../features/siddur/readings'
import { loadDay } from '../../features/siddur/readings'

const props = defineProps<{ date: string }>()

const loading = ref(true)
const error = ref('')
const manifest = ref<SiddurManifest>()
const month = ref<SiddurMonth>()
const day = ref<SiddurDay>()

watch(() => props.date, async (date) => {
  loading.value = true
  error.value = ''
  try {
    const result = await loadDay(date)
    manifest.value = result.manifest
    month.value = result.month
    day.value = result.day
  }
  catch (e) {
    error.value = e instanceof Error ? e.message : String(e)
    day.value = undefined
  }
  finally {
    loading.value = false
  }
}, { immediate: true })

const text = (ref: string): SiddurText | undefined => month.value?.texts[ref]

// 依据 @hebcal/core：“Chanukah: N Candles”标在当天，N 支蜡烛在当天傍晚点，chanukahDay = N - 1
function chanukahText(c: { day: number | null, candles: number | null }) {
  const today = c.day === null ? '光明节前夕' : `光明节第 ${c.day} 天`
  return c.candles === null ? today : `${today}；今晚点 ${c.candles} 支蜡烛`
}

const groups = (r: SiddurDay['readings'][number]) => [
  { label: r.full ? '托拉（第 1 段）' : '托拉', refs: r.torah },
  { label: '经卷', refs: r.megillah },
  { label: '先知书（哈夫塔拉）', refs: r.haftara },
].filter(g => g.refs.length)

const weekdayZh = ['日', '一', '二', '三', '四', '五', '六']
const psalmDay = computed(() => `星期${weekdayZh[new Date(`${props.date}T12:00:00`).getDay()]}`)

// 页面上用到的每个版本各列一次
const attributions = computed(() => {
  const d = day.value
  if (!d || !month.value)
    return []
  const refs = [...d.readings.flatMap(r => [...r.torah, ...r.megillah, ...r.haftara]), d.psalm.ref]
  const seen = new Map<string, { language: string, version: string, license: string, source: string }>()
  for (const r of refs) {
    const t = text(r)
    if (!t)
      continue
    for (const [language, v] of [['希伯来文', t.he], ['英文', t.en]] as const)
      seen.set(`${language}|${v.version}`, { language, version: v.version, license: v.license, source: v.source })
  }
  return [...seen.values()]
})
</script>

<template>
  <section class="siddur-card">
    <p v-if="loading" class="siddur-note">
      正在读取……
    </p>
    <p v-else-if="error" class="siddur-note">
      读取失败：{{ error }}
    </p>
    <p v-else-if="!day" class="siddur-note">
      {{ date }} 不在已生成的数据范围内<template v-if="manifest">（{{ manifest.from }} 至 {{ manifest.to }}）</template>。
    </p>
    <template v-else>
      <header class="siddur-head">
        <p class="siddur-date">
          {{ date }}
        </p>
        <p class="siddur-hdate">
          {{ day.hebrewDate.en }} · <span lang="he" dir="rtl">{{ day.hebrewDate.he }}</span>
        </p>
        <ul v-if="day.holidays.length" class="siddur-holidays">
          <li v-for="h in day.holidays" :key="h.en">
            {{ h.en }} · <span lang="he" dir="rtl">{{ h.he }}</span>
            <template v-if="h.chanukah">
              （{{ chanukahText(h.chanukah) }}）
            </template>
          </li>
        </ul>
      </header>

      <h3 class="siddur-h">
        {{ day.kind === 'today' ? '今日读经' : `本周安息日读经（${day.readings[0]?.date}）` }}
      </h3>
      <p v-if="!day.readings.length" class="siddur-note">
        没有读经。
      </p>
      <article v-for="r in day.readings" :key="r.name.en" class="siddur-reading">
        <h4 class="siddur-rname">
          {{ r.name.en }} · <span lang="he" dir="rtl">{{ r.name.he }}</span>
        </h4>
        <div v-for="g in groups(r)" :key="g.label" class="siddur-group">
          <p class="siddur-glabel">
            {{ g.label }}
          </p>
          <details v-for="refName in g.refs" :key="refName" class="siddur-text">
            <summary>{{ text(refName)?.ref ?? refName }}</summary>
            <ol v-if="text(refName)" class="siddur-verses">
              <li v-for="(v, i) in text(refName)!.he.verses" :key="v[0]">
                <span class="siddur-vno">{{ v[0] }}</span>
                <p class="siddur-he" lang="he" dir="rtl">
                  {{ v[1] }}
                </p>
                <p class="siddur-en" lang="en">
                  {{ text(refName)!.en.verses[i]?.[1] }}
                </p>
              </li>
            </ol>
          </details>
        </div>
        <p v-if="r.full" class="siddur-full">
          全段：<template v-for="(f, i) in r.full" :key="f.ref">
            <template v-if="i">、</template><a :href="f.url" rel="noopener">{{ f.ref }}（Sefaria）</a>
          </template>
        </p>
      </article>

      <h3 class="siddur-h">
        当日诗篇（{{ psalmDay }}）
      </h3>
      <details class="siddur-text" open>
        <summary>{{ text(day.psalm.ref)?.ref ?? day.psalm.ref }}</summary>
        <ol v-if="text(day.psalm.ref)" class="siddur-verses">
          <li v-for="(v, i) in text(day.psalm.ref)!.he.verses" :key="v[0]">
            <span class="siddur-vno">{{ v[0] }}</span>
            <p class="siddur-he" lang="he" dir="rtl">
              {{ v[1] }}
            </p>
            <p class="siddur-en" lang="en">
              {{ text(day.psalm.ref)!.en.verses[i]?.[1] }}
            </p>
          </li>
        </ol>
      </details>

      <footer class="siddur-attrib">
        <p>经文 via <a href="https://www.sefaria.org" rel="noopener">Sefaria.org</a>：</p>
        <ul>
          <li v-for="a in attributions" :key="a.language + a.version">
            {{ a.language }}：{{ a.version }}（{{ a.license }}；<a :href="a.source" rel="noopener">出处</a>）
          </li>
        </ul>
        <p>当日诗篇的选段依据 Sefaria《{{ day.psalm.siddur }}》所链接的诗篇。</p>
        <p>希伯来日期、节日与读经段落：{{ month?.calendar }}，构建时计算。</p>
      </footer>
    </template>
  </section>
</template>

<style scoped>
.siddur-card { max-width: 52rem; margin: 0 auto; line-height: 1.6; }
.siddur-head { margin-bottom: 1rem; }
.siddur-date { font-size: 0.9rem; opacity: 0.7; margin: 0; }
.siddur-hdate { font-size: 1.25rem; margin: 0.2rem 0; }
.siddur-holidays { margin: 0.3rem 0; padding-left: 1.2rem; }
.siddur-h { margin: 1.2rem 0 0.5rem; }
.siddur-rname { margin: 0.6rem 0 0.3rem; }
.siddur-glabel { font-size: 0.9rem; opacity: 0.75; margin: 0.4rem 0 0.2rem; }
.siddur-text summary { cursor: pointer; }
.siddur-verses { list-style: none; padding: 0; margin: 0.5rem 0; }
.siddur-verses li { display: grid; grid-template-columns: 3.2rem 1fr 1fr; gap: 0.8rem; padding: 0.3rem 0; border-bottom: 1px solid rgba(128, 128, 128, 0.15); }
.siddur-vno { font-size: 0.8rem; opacity: 0.6; }
.siddur-he, .siddur-en { margin: 0; }
.siddur-he { font-family: 'SBL Hebrew', 'Ezra SIL', 'Taamey Frank CLM', 'Noto Serif Hebrew', serif; font-size: 1.2rem; text-align: right; }
.siddur-attrib { margin-top: 1.5rem; font-size: 0.85rem; opacity: 0.8; }
.siddur-note { opacity: 0.8; }
.siddur-full { font-size: 0.9rem; margin: 0.4rem 0; }
@media (max-width: 640px) {
  .siddur-verses li { grid-template-columns: 1fr; gap: 0.2rem; }
}
</style>
