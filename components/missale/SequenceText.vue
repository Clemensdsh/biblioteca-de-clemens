<script setup lang="ts">
// 继抒咏：拉丁（1977 年读经集）逐节 + 所选译本的中文（台湾主教团或万有真原；所选一家没有时改用另一家并注明）。
// 拉丁与中文节数相同时逐节对齐，不同时（如中文《圣母悼歌》是 7 节的歌词）各排一栏。
import { computed } from 'vue'
import type { SequenceData, SequenceZh, SequenceZhLine } from '../../features/missale/sequentia'

const props = defineProps<{
  la: string
  zh: string
  data: SequenceData
  display: 'parallel' | 'latin' | 'chinese'
  version: 'taiwan' | 'wanyou'
  required: boolean
}>()

const NAMES = { taiwan: '台湾主教团', wanyou: '万有真原' } as const
const zhPick = computed<{ id: 'taiwan' | 'wanyou', block: SequenceZh, fallback?: string } | undefined>(() => {
  const other = props.version === 'taiwan' ? 'wanyou' : 'taiwan'
  if (props.data.zh[props.version])
    return { id: props.version, block: props.data.zh[props.version]! }
  if (props.data.zh[other])
    return { id: other, block: props.data.zh[other]!, fallback: `（${NAMES[props.version]}没有这一篇，改用${NAMES[other]}）` }
  return undefined
})
const text = (l: SequenceZhLine) => typeof l === 'string' ? l : l.t
const role = (l: SequenceZhLine) => typeof l === 'string' ? '' : (l.r ?? '')
const zhLines = computed(() => zhPick.value?.block.lines ?? [])
const aligned = computed(() => props.display === 'parallel' && zhLines.value.length === props.data.la.lines.length)
const showLa = computed(() => props.display !== 'chinese')
const showZh = computed(() => props.display !== 'latin')
/** 简短式的起点（Lauda Sion、Stabat Mater 可从这一节念起） */
const shortFrom = computed(() => props.data.la.short)
const usage = computed(() => props.required ? '本日必须诵念' : '可随意诵念')
</script>

<template>
  <div class="mr-seq">
    <div class="mr-seq-head">
      <span class="mr-seq-name"><span lang="zh-CN">{{ zh }}</span> · <span lang="la">{{ la }}</span>：<span lang="la">{{ data.la.name }}</span></span>
    </div>
    <p class="mr-seq-note" lang="la">{{ data.la.rubric }}<span lang="zh-CN">　（{{ usage }}；{{ data.la.source }}）</span></p>
    <p v-if="showZh && zhPick?.block.note" class="mr-seq-note" lang="zh-CN">{{ zhPick.block.note }}</p>

    <!-- 节数相同：逐节对齐 -->
    <div v-if="aligned" class="mr-seq-rows">
      <template v-for="(line, i) in data.la.lines" :key="i">
        <p class="mr-seq-la" lang="la" :class="{ 'is-short': shortFrom === i + 1 }"><span v-if="shortFrom === i + 1" class="mr-seq-mark">＊</span>{{ line }}</p>
        <p class="mr-seq-zh" lang="zh-CN"><span v-if="role(zhLines[i])" class="mr-seq-role">{{ role(zhLines[i]) }}：</span>{{ text(zhLines[i]) }}</p>
      </template>
    </div>

    <!-- 否则各排一栏 -->
    <div v-else class="mr-seq-cols" :class="`is-${display}`">
      <div v-if="showLa" class="mr-seq-col" lang="la">
        <p v-for="(line, i) in data.la.lines" :key="i" class="mr-seq-la" :class="{ 'is-short': shortFrom === i + 1 }"><span v-if="shortFrom === i + 1" class="mr-seq-mark">＊</span>{{ line }}</p>
      </div>
      <div v-if="showZh" class="mr-seq-col" lang="zh-CN">
        <template v-if="zhPick">
          <p class="mr-seq-note">{{ NAMES[zhPick.id] }}<span v-if="zhPick.fallback">　{{ zhPick.fallback }}</span><span v-if="zhLines.length !== data.la.lines.length && display === 'parallel'">　（中文歌词 {{ zhLines.length }} 节，与拉丁 {{ data.la.lines.length }} 节不逐节对应）</span></p>
          <p v-for="(line, i) in zhLines" :key="i" class="mr-seq-zh"><span v-if="role(line)" class="mr-seq-role">{{ role(line) }}：</span>{{ text(line) }}</p>
        </template>
        <p v-else class="mr-seq-note">此篇暂无对应中文（本站只收官方译本，不自译）。</p>
      </div>
    </div>
    <p v-if="aligned && zhPick" class="mr-seq-note" lang="zh-CN">{{ NAMES[zhPick.id] }}<span v-if="zhPick.fallback">　{{ zhPick.fallback }}</span></p>
  </div>
</template>

<style scoped>
.mr-seq {
  margin: 0.8rem 0;
  padding: 0.6rem 0.9rem;
  border: 1px solid color-mix(in srgb, var(--mr-red) 28%, var(--va-c-divider));
  border-radius: 4px;
}

.mr-seq-name {
  color: var(--mr-heading);
  font-weight: 700;
}

.mr-seq-note {
  margin: 0.25rem 0;
  color: var(--va-c-text-light);
  font-family: var(--va-font-sans, system-ui, sans-serif);
  font-size: 0.8rem;
}

.mr-seq-rows,
.mr-seq-cols {
  display: grid;
  grid-template-columns: var(--mr-columns, 1fr 1fr);
  gap: 0.35rem 1.5rem;
  margin-top: 0.5rem;
}

.mr-seq-cols.is-latin,
.mr-seq-cols.is-chinese {
  grid-template-columns: 1fr;
}

.mr-seq-la,
.mr-seq-zh {
  margin: 0;
}

.mr-seq-la {
  font-family: Georgia, 'Times New Roman', serif;
}

.mr-seq-col .mr-seq-la,
.mr-seq-col .mr-seq-zh {
  margin-bottom: 0.4rem;
}

.mr-seq-role {
  color: var(--mr-red);
  font-weight: 700;
}

.mr-seq-mark {
  margin-right: 0.3em;
  color: var(--mr-red);
  font-weight: 700;
}

@media (max-width: 760px) {
  .mr-seq-rows,
  .mr-seq-cols {
    grid-template-columns: 1fr;
  }
}
</style>
