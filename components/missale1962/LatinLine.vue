<script setup lang="ts">
// 单条拉丁文：拉丁一律放在 <p lang="la"> 里（站点全局样式会隐藏带 lang 的 span/div）。
import type { LatinEntry } from '../../features/missale1962/schema'

const props = defineProps<{
  entry: LatinEntry
  /** false 时去掉行内括号礼规 */
  showRubrics: boolean
}>()

function inlineParts() {
  const parts = props.entry.parts
  if (!parts)
    return undefined
  return props.showRubrics ? parts : parts.filter(p => !p.rubric)
}
</script>

<template>
  <hr v-if="entry.kind === 'sep'" class="ml-sep">
  <p v-else-if="entry.kind === 'rubric'" lang="la" class="ml-la-line ml-la-rubric">
    {{ entry.text }}
  </p>
  <p v-else lang="la" :class="['ml-la-line', `is-${entry.kind}`, { 'is-emphasis': entry.emphasis }]">
    <b v-if="entry.label" class="ml-la-label">{{ entry.label }}</b>
    <template v-if="inlineParts()">
      <template v-for="(part, index) in inlineParts()" :key="index">
        <i v-if="part.rubric" class="ml-la-inline-rubric">({{ part.text }})</i>
        <template v-else>{{ part.text }}</template>{{ ' ' }}
      </template>
    </template>
    <template v-else>{{ entry.text }}</template>
  </p>
</template>
