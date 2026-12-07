<script setup lang="ts">
// 当日专有经文的一节（进堂咏、集祷经、献礼经、领主咏、领圣体后经）：拉丁 + 台湾主教团中文 + 万有真原中文。
import { computed } from 'vue'
import type { LatinBlock, ZhBlock, ZhLine } from '../../features/missale/proper'

const props = defineProps<{
  la: string
  zh: string
  latin?: LatinBlock
  taiwan?: ZhBlock
  wanyou?: ZhBlock
  display: 'parallel' | 'latin' | 'chinese'
  /** 中文版本：两家并列，或只显示其一 */
  version: 'both' | 'taiwan' | 'wanyou'
  /** 拉丁文来源的注（如 2002 年后新增纪念日的官方集祷经） */
  note?: string
  pendingNote?: string
}>()

const NAMES = { taiwan: '台湾主教团', wanyou: '万有真原' } as const
// 一段拉丁配一段中文：选了一家就只显示那一家；那一家没有这一节时改用另一家并注明；只有选“两家并列”才并排两段
const versions = computed(() => {
  const out: Array<{ id: string, name: string, block: ZhBlock, fallback?: string }> = []
  const blocks = { taiwan: props.taiwan, wanyou: props.wanyou }
  if (props.version === 'both') {
    for (const id of ['taiwan', 'wanyou'] as const) {
      if (blocks[id])
        out.push({ id, name: NAMES[id], block: blocks[id]! })
    }
    return out
  }
  const other = props.version === 'taiwan' ? 'wanyou' : 'taiwan'
  if (blocks[props.version])
    out.push({ id: props.version, name: NAMES[props.version], block: blocks[props.version]! })
  else if (blocks[other])
    out.push({ id: other, name: NAMES[other], block: blocks[other]!, fallback: `（${NAMES[props.version]}没有这一节，改用${NAMES[other]}）` })
  return out
})
const text = (l: ZhLine) => typeof l === 'string' ? l : l.t
const conclusion = computed(() => props.latin?.conclFull ?? props.latin?.concl)
const showLatin = computed(() => props.display !== 'chinese')
const showZh = computed(() => props.display !== 'latin')
</script>

<template>
  <div class="mr-proper" :class="`is-${display}`">
    <div class="mr-proper-head">
      <span class="mr-proper-name"><span lang="zh-CN">{{ zh }}</span> · <span lang="la">{{ la }}</span></span>
    </div>
    <p v-if="note" class="mr-proper-note" lang="zh-CN">{{ note }}</p>
    <div class="mr-proper-body">
      <div v-if="showLatin" class="mr-proper-la" lang="la">
        <p v-if="latin?.ref" class="mr-proper-ref">{{ latin.ref }}</p>
        <template v-if="latin?.lines?.length">
          <p v-for="(line, i) in latin.lines" :key="i" class="mr-line">{{ line }}</p>
          <p v-if="conclusion" class="mr-line mr-concl">{{ conclusion }}</p>
          <p v-if="latin.concl && latin.concl !== conclusion" class="mr-ref-small">（{{ latin.concl }}）</p>
          <div v-for="(alt, k) in latin.alts" :key="k" class="mr-alt">
            <p class="mr-ref-small">Vel:</p>
            <p v-for="(line, i) in alt.lines" :key="i" class="mr-line">{{ line }}</p>
            <p v-if="alt.conclFull ?? alt.concl" class="mr-line mr-concl">{{ alt.conclFull ?? alt.concl }}</p>
          </div>
        </template>
        <p v-else class="mr-missing" lang="zh-CN">{{ pendingNote || '本节拉丁文暂缺。' }}</p>
      </div>
      <div v-if="showZh" class="mr-proper-zh" lang="zh-CN">
        <template v-if="versions.length">
          <div v-for="v in versions" :key="v.id" class="mr-zh-version">
            <p class="mr-zh-name">{{ v.name }}<span v-if="v.block.ref">　{{ v.block.ref }}</span><span v-if="v.fallback">　{{ v.fallback }}</span></p>
            <p v-for="(line, i) in v.block.lines" :key="i" class="mr-line">{{ text(line) }}</p>
          </div>
        </template>
        <p v-else class="mr-missing">此节暂无对应中文（本站只收官方译本，不自译）。</p>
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
.mr-missing {
  margin: 0.25rem 0;
  color: var(--va-c-text-light);
  font-family: var(--va-font-sans, system-ui, sans-serif);
  font-size: 0.8rem;
}

.mr-missing {
  color: var(--mr-red);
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
  margin: 0.15rem 0;
}

.mr-proper-la .mr-line {
  font-family: Georgia, 'Times New Roman', serif;
}

.mr-concl {
  margin-top: 0.3rem;
  font-style: italic;
}

.mr-zh-version + .mr-zh-version {
  margin-top: 0.7rem;
  padding-top: 0.5rem;
  border-top: 1px dashed var(--va-c-divider);
}

.mr-alt {
  margin-top: 0.5rem;
}

@media (max-width: 720px) {
  .mr-proper-body {
    grid-template-columns: 1fr;
  }
}
</style>
