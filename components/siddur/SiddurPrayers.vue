<script setup lang="ts">
// 完整祷文（阶段一：平日三次祈祷）。只依赖 Vue 与 features/siddur/prayers.ts（不引用 Valaxy）。
// 祷文、礼规说明、脚注全部来自构建时生成的 JSON（Sefaria-Export 的 Metsudah 版本）；这里不写任何祷文。
// 页面上的中文只有界面文字、省略原因、占位说明与习俗说明，依据写在 scripts/siddur/weekday-rules.mjs。
import { computed, nextTick, ref, watch } from 'vue'
import type { Block, DayService, Leaf, Plan, PlanLeaf, PrayerManifest, PrayerMonth, ServiceKey, ServiceText } from '../../features/siddur/prayers'
import { isLongRubric, isSkip, leafBody, leafEmpty, loadPrayerDay, loadServiceText, SERVICE_KEYS } from '../../features/siddur/prayers'

const props = defineProps<{ date: string, readingsHref?: string }>()
const emit = defineEmits<{ rendered: [] }>()

const loading = ref(true)
const error = ref('')
const manifest = ref<PrayerManifest>()
const month = ref<PrayerMonth>()
const day = ref<Record<ServiceKey, DayService>>()
const texts = ref<Partial<Record<ServiceKey, ServiceText>>>({})

watch(() => props.date, async (date) => {
  loading.value = true
  error.value = ''
  try {
    const result = await loadPrayerDay(date)
    manifest.value = result.manifest
    month.value = result.month
    day.value = result.day
    if (result.day) {
      const needed = SERVICE_KEYS.filter(k => 'plan' in result.day![k])
      const loaded = await Promise.all(needed.map(loadServiceText))
      texts.value = Object.fromEntries(needed.map((k, i) => [k, loaded[i]]))
    }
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

const LABELS: Record<ServiceKey, { zh: string, en: string }> = {
  shacharit: { zh: '早祷', en: 'Shacharit' },
  minchah: { zh: '午祷', en: 'Minchah' },
  maariv: { zh: '晚祷（今晚）', en: 'Maariv' },
}

interface Row {
  key: string
  group?: { id: string, en: string, he: string }
  skip?: { names: string, why: string }
  leaf?: Leaf
  item?: PlanLeaf
  showTitle?: boolean
}

// 一次祈祷的显示行：大段标题（h3，进目录）在大段变化时出现一次
function rows(service: ServiceKey, plan: Plan): Row[] {
  const text = texts.value[service]
  if (!text)
    return []
  const out: Row[] = []
  let lastGroup = ''
  let groupNo = 0
  for (const item of plan.items) {
    const first = text.leaves[isSkip(item) ? item.skip[0] : item.id]
    const row: Row = { key: isSkip(item) ? `skip-${item.skip[0]}` : item.id }
    if (first.group.en !== lastGroup) {
      lastGroup = first.group.en
      groupNo++
      row.group = { id: `${service}-${groupNo}`, ...first.group }
    }
    if (isSkip(item)) {
      row.skip = { names: item.skip.map(id => text.leaves[id].title.en).join('、'), why: item.why }
    }
    else {
      row.leaf = first
      row.item = item
      row.showTitle = first.title.en !== first.group.en
    }
    out.push(row)
  }
  return out
}

const planOf = (s: DayService) => ('plan' in s ? month.value?.plans[s.plan] : undefined)

const services = computed(() => {
  if (!day.value)
    return []
  return SERVICE_KEYS.map((key) => {
    const s = day.value![key]
    const plan = planOf(s)
    return { key, entry: s, plan, rows: plan ? rows(key, plan) : [] }
  })
})

const minyanLabel = '通常需十人会众（点开显示）'
const blocksOf = (row: Row): Block[] => (row.leaf && row.item ? leafBody(row.leaf, row.item) : [])
</script>

<template>
  <div class="siddur-card siddur-prayers">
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
      <section class="siddur-section">
        <p class="siddur-note">
          {{ manifest?.phase }}。安息日、节日、月朔、斋日、中间节日、光明节、普珥节与悔罪十日，本站暂不提供。
          <template v-if="readingsHref">
            当天读经见<a :href="readingsHref">每日读经</a>。
          </template>
        </p>
      </section>

      <section v-for="s in services" :key="s.key" class="siddur-section">
        <h2 :id="`siddur-${s.key}`" class="siddur-h">
          {{ LABELS[s.key].zh }} · {{ LABELS[s.key].en }}
        </h2>
        <p v-if="'unsupported' in s.entry" class="siddur-note">
          本站暂不提供（{{ s.entry.unsupported }}）。
        </p>
        <template v-else-if="s.plan">
          <p class="siddur-hdate-small">
            {{ s.entry.hebrewDate.en }} · <span class="siddur-he-inline" lang="he" dir="rtl">{{ s.entry.hebrewDate.he }}</span>
          </p>
          <p v-for="n in s.plan.notes ?? []" :key="n.zh" class="siddur-custom">
            {{ n.zh }}（依据：{{ n.src }}）
          </p>
          <template v-for="row in s.rows" :key="row.key">
            <h3 v-if="row.group" :id="row.group.id" class="siddur-group-h">
              {{ row.group.en }} · <span class="siddur-he-inline" lang="he" dir="rtl">{{ row.group.he }}</span>
            </h3>
            <p v-if="row.skip" class="siddur-skip">
              省略：{{ row.skip.names }}（{{ row.skip.why }}）
            </p>
            <div v-else-if="row.leaf && row.item" class="siddur-leaf">
              <h4 v-if="row.showTitle" class="siddur-leaf-h">
                {{ row.leaf.title.en }} · <span class="siddur-he-inline" lang="he" dir="rtl">{{ row.leaf.title.he }}</span>
              </h4>
              <p v-if="leafEmpty(row.leaf)" class="siddur-missing">
                此版本没有这一段
              </p>
              <p v-for="n in row.item.notes ?? []" :key="n.zh" class="siddur-custom">
                {{ n.zh }}（依据：{{ n.src }}）
              </p>
              <p v-if="row.item.reading" class="siddur-custom">
                今天的托拉经文见<a v-if="readingsHref" :href="readingsHref">每日读经</a><template v-else>每日读经页</template>。
              </p>
              <template v-for="(b, bi) in blocksOf(row)" :key="bi">
                <p v-if="b.kind === 'ph'" class="siddur-placeholder">
                  待确认（规则 {{ b.ph.rule }}）：{{ b.ph.zh }}
                </p>
                <details v-else-if="b.kind === 'minyan'" class="siddur-minyan">
                  <summary>{{ minyanLabel }}</summary>
                  <template v-for="m in b.blocks" :key="m.kind === 'seg' ? m.index : 'ph'">
                    <div v-if="m.kind === 'seg'" class="siddur-seg" :class="{ 'siddur-rubric-row': (!m.seg.en || m.seg.er) && (!m.seg.he || m.seg.hr) }">
                      <div class="siddur-he" lang="he" dir="rtl" :class="{ 'siddur-rubric': m.seg.hr }">
                        <span v-if="m.seg.he" v-html="m.seg.he" />
                        <span v-else class="siddur-missing">此版本没有这一段</span>
                      </div>
                      <div class="siddur-en" lang="en" :class="{ 'siddur-rubric': m.seg.er }">
                        <span v-if="m.seg.en" v-html="m.seg.en" />
                        <span v-else class="siddur-missing">此版本没有这一段</span>
                        <details v-if="m.seg.fn" class="siddur-fn">
                          <summary>脚注（{{ m.seg.fn.length }}）</summary>
                          <ol>
                            <li v-for="f in m.seg.fn" :key="f[0]">
                              <sup>{{ f[0] }}</sup> <span v-html="f[1]" />
                            </li>
                          </ol>
                        </details>
                      </div>
                    </div>
                  </template>
                </details>
                <details v-else-if="isLongRubric(b.seg)" class="siddur-long-rubric">
                  <summary>礼规说明（点开显示）</summary>
                  <div class="siddur-seg siddur-rubric-row">
                    <div class="siddur-he siddur-rubric" lang="he" dir="rtl">
                      <span v-if="b.seg.he" v-html="b.seg.he" />
                    </div>
                    <div class="siddur-en siddur-rubric" lang="en">
                      <span v-if="b.seg.en" v-html="b.seg.en" />
                      <details v-if="b.seg.fn" class="siddur-fn">
                        <summary>脚注（{{ b.seg.fn.length }}）</summary>
                        <ol>
                          <li v-for="f in b.seg.fn" :key="f[0]">
                            <sup>{{ f[0] }}</sup> <span v-html="f[1]" />
                          </li>
                        </ol>
                      </details>
                    </div>
                  </div>
                </details>
                <div v-else class="siddur-seg" :class="{ 'siddur-rubric-row': (!b.seg.en || b.seg.er) && (!b.seg.he || b.seg.hr) }">
                  <div class="siddur-he" lang="he" dir="rtl" :class="{ 'siddur-rubric': b.seg.hr }">
                    <span v-if="b.seg.he" v-html="b.seg.he" />
                    <span v-else class="siddur-missing">此版本没有这一段</span>
                  </div>
                  <div class="siddur-en" lang="en" :class="{ 'siddur-rubric': b.seg.er }">
                    <span v-if="b.seg.en" v-html="b.seg.en" />
                    <span v-else class="siddur-missing">此版本没有这一段</span>
                    <details v-if="b.seg.fn" class="siddur-fn">
                      <summary>脚注（{{ b.seg.fn.length }}）</summary>
                      <ol>
                        <li v-for="f in b.seg.fn" :key="f[0]">
                          <sup>{{ f[0] }}</sup> <span v-html="f[1]" />
                        </li>
                      </ol>
                    </details>
                  </div>
                </div>
              </template>
              <p v-if="row.item.omit" class="siddur-skip">
                本叶省略 {{ row.item.omit.n }} 段（{{ row.item.omit.why }}）
              </p>
            </div>
          </template>
        </template>
      </section>

      <footer v-if="manifest" class="siddur-section siddur-attrib">
        <h2 id="siddur-prayer-sources" class="siddur-h">
          出处
        </h2>
        <p>
          祷文：<a :href="texts.shacharit?.meta.sefaria ?? 'https://www.sefaria.org/Siddur_Ashkenaz'" rel="noopener">Siddur Ashkenaz</a>，
          经 Sefaria-Export 取得（<a href="https://github.com/Sefaria/Sefaria-Export" rel="noopener">github.com/Sefaria/Sefaria-Export</a>）。
          全页只用下面两个版本，没有混用其他版本：
        </p>
        <ul>
          <li>希伯来文：{{ manifest.versions.he.title }}（{{ manifest.versions.he.license }}；<a :href="manifest.versions.he.source" rel="noopener">出处</a>）</li>
          <li>英文：{{ manifest.versions.en.title }}（{{ manifest.versions.en.license }}；<a :href="manifest.versions.en.source" rel="noopener">出处</a>）</li>
        </ul>
        <p>英文脚注照原版本保留，默认收起。“通常需十人会众”的段落默认收起。</p>
        <p>希伯来日期、念不念 Tachanun、读经日与季节：{{ manifest.calendar }}，构建时计算；与书中礼规不同处照书，并在当处注明。</p>
      </footer>
    </template>
  </div>
</template>

<style scoped>
/* 颜色全部取站点主题变量，不写死颜色、不用透明度调淡文字（与 SiddurReadingCard.vue 相同）。 */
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

.siddur-h {
  font-size: 1.45rem;
  line-height: 1.3;
  margin: 0 0 0.6rem;
  padding-left: 0.6rem;
  border-left: 3px solid var(--va-c-primary);
}

.siddur-group-h {
  font-size: 1.2rem;
  margin: 1.4rem 0 0.4rem;
}

.siddur-leaf-h {
  font-family: var(--va-font-sans);
  font-size: 1rem;
  font-weight: 700;
  margin: 1rem 0 0.3rem;
}

.siddur-hdate-small,
.siddur-note,
.siddur-skip,
.siddur-custom,
.siddur-placeholder,
.siddur-missing {
  font-family: var(--va-font-sans);
  font-size: 0.92rem;
}

.siddur-hdate-small {
  margin: 0 0 0.4rem;
}

.siddur-skip {
  margin: 0.3rem 0;
  font-style: italic;
}

.siddur-custom {
  margin: 0.3rem 0;
  padding-left: 0.6rem;
  border-left: 2px solid var(--va-c-divider);
}

.siddur-placeholder {
  margin: 0.4rem 0;
  padding: 0.4rem 0.6rem;
  border: 1px dashed var(--va-c-primary);
  border-radius: 4px;
}

.siddur-missing {
  font-style: italic;
}

/* 宽屏：希伯来文 | 英文 两栏并排 */
.siddur-seg {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1rem;
  padding: 0.45rem 0;
  border-bottom: 1px solid var(--va-c-divider);
}

.siddur-he,
.siddur-en {
  margin: 0;
}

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

/* 礼规说明：用小一号的无衬线字与斜体区分，颜色仍是正文色（不降低对比度） */
.siddur-rubric {
  font-family: var(--va-font-sans);
  font-size: 0.9rem;
  font-style: italic;
}

.siddur-he.siddur-rubric {
  font-size: 1.05rem;
  font-style: normal;
}

.siddur-minyan,
.siddur-long-rubric {
  margin: 0.3rem 0;
  border-left: 2px solid var(--va-c-divider);
  padding-left: 0.6rem;
}

.siddur-minyan > summary,
.siddur-long-rubric > summary,
.siddur-fn > summary {
  cursor: pointer;
  font-family: var(--va-font-sans);
  font-size: 0.9rem;
  font-weight: 600;
}

.siddur-fn {
  margin-top: 0.3rem;
  font-size: 0.88rem;
}

.siddur-fn ol {
  list-style: none;
  padding-left: 0;
  margin: 0.2rem 0;
}

.siddur-card a {
  color: var(--va-c-text);
  text-decoration: underline;
  text-decoration-color: var(--va-c-primary);
  text-decoration-thickness: 2px;
  text-underline-offset: 3px;
}

.siddur-attrib {
  font-family: var(--va-font-sans);
  font-size: 0.9rem;
}

.siddur-attrib p,
.siddur-attrib ul {
  margin: 0.3rem 0;
}

/* 手机（约 380px）：希伯来文在上（右对齐），英文在下 */
@media (max-width: 640px) {
  .siddur-seg {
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
