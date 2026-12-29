<script setup lang="ts">
// 中文正文：`（礼规）` 用红色小字，`*斜体*` 用于“跪下”到“起來”之间的经文。
import { zhSegments } from '../../features/missale1962/state'

defineProps<{ text: string }>()
</script>

<template>
  <template v-for="(seg, i) in zhSegments(text)" :key="i">
    <small v-if="seg.kind === 'rubric'" class="ml-zh-inline-rubric">{{ seg.text }}</small>
    <i v-else-if="seg.kind === 'em'" class="ml-zh-em">{{ seg.text }}</i>
    <template v-else>{{ seg.text }}</template>
  </template>
</template>
