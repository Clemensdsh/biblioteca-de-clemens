<script setup lang="ts">
// 经文段落：标题、正文、小字礼规（红字）、连祷缩进行。
import type { Item, Run } from '../../features/officiumSinicum/data'

const props = defineProps<{
  items: Item[]
  /** 《周年瞻礼经》：显示简体（hans）还是繁体原文（runs） */
  hans?: boolean
  /** 补入经文的出处说明 */
  supNote?: string
}>()

function runsOf(item: Item): Run[] {
  return props.hans && item.hans ? item.hans : item.runs
}

/** 补入经文的说明只在本段第一处补入前显示一次 */
function isSupStart(index: number): boolean {
  return index === props.items.findIndex(it => it.sup)
}
</script>

<template>
  <div class="os-items">
    <template v-for="(item, index) in items" :key="index">
      <p v-if="isSupStart(index)" class="os-sup-note">{{ supNote ?? '原书此处只印标题，经文据本书别处补入' }}</p>
      <h3 v-if="item.k === 'h1'" class="os-h1">
        <template v-for="(run, k) in runsOf(item)" :key="k">
          <small v-if="run[0] === 'r'" class="os-r">{{ run[1] }}</small><template v-else>{{ run[1] }}</template>
        </template>
      </h3>
      <h4 v-else-if="item.k === 'h2'" class="os-h2">
        <template v-for="(run, k) in runsOf(item)" :key="k">
          <small v-if="run[0] === 'r'" class="os-r">{{ run[1] }}</small><template v-else>{{ run[1] }}</template>
        </template>
      </h4>
      <p v-else :class="['os-p', { 'is-rubric': item.k === 'rubric', 'is-ind': item.ind, 'is-sup': item.sup }]">
        <template v-for="(run, k) in runsOf(item)" :key="k">
          <span v-if="run[0] === 'r'" class="os-r">{{ run[1] }}</span>
          <b v-else-if="run[0] === 'b'" class="os-b">{{ run[1] }}</b>
          <template v-else>{{ run[1] }}</template>
        </template>
      </p>
    </template>
  </div>
</template>

<style scoped>
.os-h1 {
  margin: 1.4rem 0 0.6rem;
  color: var(--os-heading);
  font-size: 1.15em;
  text-align: center;
  letter-spacing: 0.08em;
}

.os-h2 {
  margin: 1.2rem 0 0.4rem;
  color: var(--os-heading);
  font-size: 1.02em;
  font-weight: 700;
}

.os-p {
  margin: 0.35rem 0;
  line-height: 1.95;
  white-space: pre-wrap;
}

.os-p.is-ind {
  margin-block: 0.05rem;
  padding-left: 3.5em;
}

.os-p.is-rubric,
.os-r {
  color: var(--os-red);
  font-size: 0.86em;
}

.os-h1 .os-r,
.os-h2 .os-r {
  margin-left: 0.5em;
  font-weight: 400;
}

.os-b {
  color: var(--os-red);
}

.os-sup-note {
  margin: 0.2rem 0;
  color: var(--va-c-text-light);
  font-family: var(--va-font-sans, system-ui, sans-serif);
  font-size: 0.75em;
}

.os-p.is-sup {
  opacity: 0.85;
}
</style>
