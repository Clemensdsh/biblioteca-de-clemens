<script setup lang="ts">
// 每日读经卡片。只依赖 Vue 与 features/siddur/readings.ts（不引用 Valaxy）。
// 所有经文与版本信息都来自构建时生成的 JSON（Sefaria API）；这里不写任何经文。
import { computed, nextTick, ref, watch } from 'vue'
import type { SiddurDay, SiddurManifest, SiddurMonth, SiddurText } from '../../features/siddur/readings'
import { loadDay } from '../../features/siddur/readings'

// prayersHref：完整祷文页的链接，由页面传入（组件不假定网址）
const props = defineProps<{ date: string, prayersHref?: string }>()
// 每次内容画完发出，页面可据此刷新目录（组件本身不依赖 Valaxy）
const emit = defineEmits<{ rendered: [] }>()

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
    await nextTick()
    emit('rendered')
  }
}, { immediate: true })

const text = (ref: string): SiddurText | undefined => month.value?.texts[ref]

// 依据 @hebcal/core：“Chanukah: N Candles”标在当天，N 支蜡烛在当天傍晚点，chanukahDay = N - 1
function chanukahText(c: { day: number | null, candles: number | null }) {
  const today = c.day === null ? '光明节前夕' : `光明节第 ${c.day} 天`
  return c.candles === null ? today : `${today}；今晚点 ${c.candles} 支蜡烛`
}

const groups = (r: SiddurDay['readings'][number]) => [
  { key: 'torah', label: r.full ? '托拉（第 1 段）' : '托拉', refs: r.torah },
  { key: 'megillah', label: '经卷', refs: r.megillah },
  { key: 'haftara', label: '先知书（哈夫塔拉）', refs: r.haftara },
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
  <div class="siddur-card">
    <section v-if="loading" class="siddur-section">
      <p class="siddur-note">
        正在读取……
      </p>
    </section>
    <section v-else-if="error" class="siddur-section">
      <p class="siddur-note">
        读取失败：{{ error }}
      </p>
    </section>
    <section v-else-if="!day" class="siddur-section">
      <p class="siddur-note">
        所选日期不在已生成的数据范围内<template v-if="manifest">（{{ manifest.from }} 至 {{ manifest.to }}）</template>。
      </p>
    </section>
    <template v-else>
      <section class="siddur-section siddur-day">
        <p class="siddur-hdate">
          {{ day.hebrewDate.en }} · <span class="siddur-he-inline" lang="he" dir="rtl">{{ day.hebrewDate.he }}</span>
        </p>
        <ul v-if="day.holidays.length" class="siddur-holidays">
          <li v-for="h in day.holidays" :key="h.en">
            {{ h.en }} · <span class="siddur-he-inline" lang="he" dir="rtl">{{ h.he }}</span>
            <template v-if="h.chanukah">
              （{{ chanukahText(h.chanukah) }}）
            </template>
          </li>
        </ul>
        <p v-if="prayersHref" class="siddur-prayers-link">
          <a :href="prayersHref">当天完整祷文（早祷、午祷、晚祷）</a>
        </p>
      </section>

      <section class="siddur-section">
        <h2 id="siddur-readings" class="siddur-h">
          {{ day.kind === 'today' ? '今日读经' : `本周安息日读经（${day.readings[0]?.date}）` }}
        </h2>
        <p v-if="!day.readings.length" class="siddur-note">
          没有读经。
        </p>
        <article v-for="(r, ri) in day.readings" :key="r.name.en" class="siddur-reading">
          <h3 :id="`siddur-r${ri + 1}`" class="siddur-rname">
            {{ r.name.en }} · <span class="siddur-he-inline" lang="he" dir="rtl">{{ r.name.he }}</span>
          </h3>
          <div v-for="g in groups(r)" :key="g.key" class="siddur-group">
            <h4 :id="`siddur-r${ri + 1}-${g.key}`" class="siddur-glabel">
              {{ g.label }}
            </h4>
            <details v-for="refName in g.refs" :key="refName" class="siddur-text" open>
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
      </section>

      <section class="siddur-section">
        <h2 id="siddur-psalm" class="siddur-h">
          当日诗篇（{{ psalmDay }}）
        </h2>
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
      </section>

      <footer class="siddur-section siddur-attrib">
        <h2 id="siddur-sources" class="siddur-h">
          出处
        </h2>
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
  </div>
</template>

<style scoped>
/* 颜色全部取站点主题变量（--va-c-text / --va-c-divider / --va-c-primary / --va-c-bg），不写死颜色、不用透明度调淡文字。
   背景不在这里设：组件放在页面的卡片底上（见 features/siddur/siddur.scss）。 */
.siddur-card {
  color: var(--va-c-text);
  line-height: 1.7;
}

.siddur-section {
  padding: 1rem 0;
  border-top: 1px solid var(--va-c-divider);
}

.siddur-section:first-child {
  border-top: 0;
  padding-top: 0;
}

.siddur-hdate {
  font-size: 1.25rem;
  margin: 0;
  text-align: center;
}

.siddur-prayers-link {
  font-family: var(--va-font-sans);
  font-size: 0.95rem;
  margin: 0.5rem 0 0;
  text-align: center;
}

.siddur-holidays {
  list-style: none;
  margin: 0.4rem 0 0;
  padding: 0;
  text-align: center;
}

.siddur-h {
  font-size: 1.45rem;
  line-height: 1.3;
  margin: 0 0 0.6rem;
  padding-left: 0.6rem;
  border-left: 3px solid var(--va-c-primary);
}

.siddur-rname {
  font-size: 1.15rem;
  margin: 0.8rem 0 0.3rem;
}

.siddur-glabel {
  font-family: var(--va-font-sans);
  font-size: 1rem;
  font-weight: 700;
  margin: 0.8rem 0 0.2rem;
}

.siddur-text {
  margin: 0.3rem 0;
}

.siddur-text summary {
  cursor: pointer;
  font-family: var(--va-font-sans);
  font-weight: 600;
  padding: 0.2rem 0;
}

.siddur-verses {
  list-style: none;
  padding: 0;
  margin: 0.4rem 0 0.8rem;
}

/* 宽屏：节号 | 希伯来文 | 英文 */
.siddur-verses li {
  display: grid;
  grid-template-columns: 3.2rem 1fr 1fr;
  gap: 0.8rem;
  padding: 0.5rem 0;
  border-bottom: 1px solid var(--va-c-divider);
}

.siddur-vno {
  font-family: var(--va-font-sans);
  font-size: 0.85rem;
  font-weight: 700;
}

.siddur-he,
.siddur-en {
  margin: 0;
}

/* 希伯来文字体：带元音点和诵读符号（te'amim）。首选本站自带的 Noto Serif Hebrew
   （@font-face 在 features/siddur/siddur.scss）；组件用在别处、没有引入那份样式时，按顺序退回常见的系统字体。 */
.siddur-he,
.siddur-he-inline {
  font-family: 'Siddur Noto Serif Hebrew', 'SBL Hebrew', 'Taamey Frank CLM', 'Ezra SIL', 'Noto Serif Hebrew', 'Noto Sans Hebrew', 'Times New Roman', serif;
}

.siddur-he {
  font-size: 1.35rem;
  line-height: 1.9;
  text-align: right;
}

.siddur-en {
  font-size: 1rem;
}

.siddur-card a {
  color: var(--va-c-text);
  text-decoration: underline;
  text-decoration-color: var(--va-c-primary);
  text-decoration-thickness: 2px;
  text-underline-offset: 3px;
}

.siddur-card a:hover,
.siddur-card a:focus-visible {
  text-decoration-thickness: 3px;
}

.siddur-full {
  font-size: 0.95rem;
  margin: 0.4rem 0;
}

.siddur-attrib {
  font-family: var(--va-font-sans);
  font-size: 0.9rem;
}

.siddur-attrib p,
.siddur-attrib ul {
  margin: 0.3rem 0;
}

.siddur-note {
  margin: 0;
}

/* 手机（约 380px）：节号单独一行，下面希伯来文（右对齐），再下面英文 */
@media (max-width: 640px) {
  .siddur-verses li {
    grid-template-columns: 1fr;
    gap: 0.3rem;
  }

  .siddur-he {
    font-size: 1.3rem;
  }

  .siddur-h {
    font-size: 1.3rem;
  }
}
</style>
