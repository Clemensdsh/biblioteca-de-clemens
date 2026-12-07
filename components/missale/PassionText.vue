<script setup lang="ts">
// 受难史（圣枝主日的玛窦/马尔谷/路加、圣周五的若望）：拉丁（1977 年 Missale Romanum cum lectionibus）+ 台湾主教团 + 万有真原，
// 带角色标记（† 基督、C. 叙述、S. 个人、O. 群众），长式/短式可选。数据由 scripts/missale/build-passion.mjs 装配（readings/passion.json）。
import { computed, ref, watch } from 'vue'
import type { PassionForm, PassionLine, PassionRole, ReadingEntry, ReadingZh, ZhVersion } from '../../features/missale/readings'
import { passionFormOptions, passionRoleMark, passionRoleName } from '../../features/missale/passion'

const props = defineProps<{
  la: string
  zh: string
  items: Array<{ version: ZhVersion, key: string, entry: ReadingEntry, note?: string }>
  display: 'parallel' | 'latin' | 'chinese'
  version: 'both' | 'taiwan' | 'wanyou'
}>()

const NAME: Record<ZhVersion, string> = { taiwan: '台湾主教团', wanyou: '万有真原' }
const shown = computed(() => props.items.filter(i => props.version === 'both' || i.version === props.version))
const latin = computed(() => shown.value.find(i => i.entry.la)?.entry.la)
const zhOf = (i: { version: ZhVersion, entry: ReadingEntry }): ReadingZh | undefined => i.entry.zh[i.version]
const options = computed(() => passionFormOptions(latin.value?.forms, shown.value.map(i => zhOf(i)?.forms)))
const chosen = ref('long')
// 条目（哪一年的福音书）变了，或当前所选式不存在时，回到第一个可选式
watch(options, (o) => { if (!o.some(x => x.id === chosen.value)) chosen.value = o[0]?.id ?? 'long' }, { immediate: true })
const showLatin = computed(() => props.display !== 'chinese')
const showZh = computed(() => props.display !== 'latin')
const laForm = computed<PassionForm | undefined>(() => latin.value?.forms?.find(f => f.id === chosen.value))
const zhForm = (i: { version: ZhVersion, entry: ReadingEntry }) => zhOf(i)?.forms?.find(f => f.id === chosen.value)
const cast = computed(() => shown.value.map(i => zhOf(i)?.cast).find(Boolean))
const roles: PassionRole[] = ['+', 'C', 'S', 'P']
const lines = (f: PassionForm | undefined): PassionLine[] => f?.paras ?? f?.lines ?? []
</script>

<template>
  <div class="mr-proper mr-reading mr-passion" :class="`is-${display}`">
    <div class="mr-proper-head">
      <span class="mr-proper-name"><span lang="zh-CN">{{ zh }}</span> · <span lang="la">{{ la }}</span>　<span lang="zh-CN">（受难史）</span></span>
    </div>
    <p v-if="items[0]?.note" class="mr-proper-note" lang="zh-CN">{{ items[0].note }}</p>
    <div v-if="options.length > 1" class="mr-passion-forms" lang="zh-CN" role="radiogroup" aria-label="受难史长式或短式">
      <span class="mr-passion-label">选择：</span>
      <label v-for="o in options" :key="o.id" class="mr-passion-opt">
        <input v-model="chosen" type="radio" :value="o.id" :name="`passion-${items[0]?.key}`">
        {{ o.label }}
      </label>
    </div>
    <p class="mr-proper-note" lang="zh-CN">
      角色标记：<template v-for="r in roles" :key="r"><span class="mr-role">{{ passionRoleMark(r) }}</span> {{ passionRoleName(r) }}　</template>
      <template v-if="cast?.length">（唱诵分工：{{ cast.map(c => c.t.replace(/[。.]$/, '')).join('；') }}。）</template>
    </p>
    <div class="mr-proper-body">
      <div v-if="showLatin" class="mr-proper-la" lang="la">
        <template v-if="laForm">
          <p class="mr-proper-ref">{{ latin?.head }}<template v-if="laForm.ref">{{ ' ' }}{{ laForm.ref }}</template></p>
          <p v-for="(l, i) in lines(laForm)" :key="i" class="mr-line" :class="{ 'mr-rubric': l.rubric }">
            <span v-if="l.r" class="mr-role">{{ passionRoleMark(l.r) }}</span>{{ l.t }}
          </p>
          <p class="mr-ref-small" lang="zh-CN">【拉丁文取自 1977 年《Missale Romanum cum lectionibus》扫描页（PaddleOCR 识别，并与新拉丁通行本逐词对照检查过；1977 年版此处没有角色标记，各段前的斜体小标题已略去）。】</p>
          <p v-if="(latin?.suspect ?? 0) >= 3" class="mr-ref-small" lang="zh-CN">本篇文字识别有较多可疑字符，拉丁文尚未复核。</p>
        </template>
        <p v-else class="mr-missing" lang="zh-CN">本式的拉丁文暂缺（1977 年版读经集的这篇受难史尚未录入，或这一式不存在）。</p>
      </div>
      <div v-if="showZh" class="mr-proper-zh" lang="zh-CN">
        <div v-for="i in shown" :key="i.version" class="mr-zh-version">
          <p class="mr-zh-name">{{ NAME[i.version] }}<template v-if="zhForm(i)?.ref">　{{ zhForm(i)!.ref }}</template></p>
          <template v-if="zhForm(i)">
            <p v-for="(l, k) in lines(zhForm(i))" :key="k" class="mr-line">
              <span v-if="l.r" class="mr-role">{{ passionRoleMark(l.r) }}</span>{{ l.t }}
            </p>
          </template>
          <p v-else class="mr-missing">{{ NAME[i.version] }}没有这一式的中文（本站只收官方译本，不自译）。</p>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.mr-proper {
  margin: 0.8rem 0;
  padding: 0.6rem 0.9rem;
  border: 1px solid color-mix(in srgb, var(--mr-red) 28%, var(--va-c-divider));
  border-radius: 4px;
}

.mr-proper-name {
  color: var(--mr-heading);
  font-weight: 700;
}

.mr-proper-note,
.mr-ref-small,
.mr-proper-ref,
.mr-zh-name,
.mr-missing,
.mr-passion-forms {
  margin: 0.25rem 0;
  color: var(--va-c-text-light);
  font-family: var(--va-font-sans, system-ui, sans-serif);
  font-size: 0.8rem;
}

.mr-missing {
  color: var(--mr-red);
}

.mr-passion-forms {
  display: flex;
  flex-wrap: wrap;
  gap: 0.2rem 1rem;
  align-items: center;
}

.mr-passion-opt {
  cursor: pointer;
}

.mr-proper-body {
  display: grid;
  grid-template-columns: var(--mr-columns, 1fr 1fr);
  gap: 0.4rem 1.4rem;
  margin-top: 0.35rem;
}

.mr-proper.is-latin .mr-proper-body,
.mr-proper.is-chinese .mr-proper-body {
  grid-template-columns: 1fr;
}

.mr-line {
  margin: 0.25rem 0;
}

.mr-proper-la .mr-line {
  font-family: Georgia, 'Times New Roman', serif;
}

.mr-rubric {
  color: var(--mr-red);
  font-style: italic;
}

.mr-role {
  display: inline-block;
  min-width: 1.6em;
  margin-right: 0.15em;
  color: var(--mr-red);
  font-weight: 700;
}

.mr-zh-version + .mr-zh-version {
  margin-top: 0.7rem;
  padding-top: 0.5rem;
  border-top: 1px dashed var(--va-c-divider);
}

@media (max-width: 720px) {
  .mr-proper-body {
    grid-template-columns: 1fr;
  }
}
</style>
