<script setup lang="ts">
// 经文段落：标题、正文、小字礼规（红字）、连祷缩进行；parallel 时左拉丁右中文逐段（或整块）对照。
import { computed } from 'vue'
import type { Item, LatinData, Run } from '../../features/officiumSinicum/data'
import { attachLatin, expandResponses, markNames } from '../../features/officiumSinicum/data'

const props = defineProps<{
  items: Item[]
  /** 《周年瞻礼经》：显示简体（hans）还是繁体原文（runs） */
  hans?: boolean
  /** 补入经文的出处说明 */
  supNote?: string
  /** 左拉丁右中文对照 */
  parallel?: boolean
  latin?: LatinData
  /** items 已去掉篇名标题行时，按此篇名查拉丁 */
  leadTitle?: string
}>()

const expanded = computed(() => expandResponses(props.items))
const source = computed(() => (props.parallel && props.latin ? attachLatin(expanded.value, props.latin, props.leadTitle) : expanded.value))

function runsOf(item: Item): Run[] {
  return markNames(props.hans && item.hans ? item.hans : item.runs)
}

/** 对照时一行 = 一段中文（或共用一块拉丁的几段中文）及其拉丁 */
interface Row { at: number, items: Item[], la?: string, note?: string, head?: boolean }
const rows = computed<Row[]>(() => {
  const out: Row[] = []
  const list = source.value
  for (let i = 0; i < list.length; i++) {
    const item = list[i]
    const span = item.k === 'p' && item.la && item.laSpan && item.laSpan > 1 ? item.laSpan : 1
    out.push({ at: i, items: list.slice(i, i + span), la: item.la, note: item.laNote, head: item.k === 'h1' || item.k === 'h2' })
    i += span - 1
  }
  return out
})

/** 拉丁栏按行拆段，空行作间隔 */
function laLines(text: string): string[] {
  return text.split('\n')
}

/** 补入经文的说明只在本段第一处补入前显示一次 */
function isSupStart(index: number): boolean {
  return index === props.items.findIndex(it => it.sup)
}
</script>

<template>
  <div class="os-items" :class="{ 'is-parallel': parallel }">
    <div v-for="row in rows" :key="row.at" class="os-row" :class="{ 'has-la': parallel && row.la }">
      <div v-if="parallel" class="os-la" lang="la">
        <template v-if="row.la">
          <h4 v-if="row.head" class="os-la-title">{{ row.la }}</h4>
          <template v-else>
            <p v-for="(line, n) in laLines(row.la)" :key="n" :class="['os-la-line', { 'is-gap': !line }]">{{ line }}</p>
          </template>
          <p v-if="row.note" class="os-la-note" lang="zh-Hans">〔{{ row.note }}〕</p>
        </template>
      </div>
      <div class="os-zh">
        <template v-for="(item, k0) in row.items" :key="k0">
          <p v-if="isSupStart(row.at + k0)" class="os-sup-note">{{ supNote ?? '原书此处只印标题，经文据本书别处补入' }}</p>
          <h3 v-if="item.k === 'h1'" class="os-h1">
            <template v-for="(run, k) in runsOf(item)" :key="k">
              <small v-if="run[0] === 'r'" class="os-r">{{ run[1] }}</small><i v-else-if="run[0] === 'n'" class="os-n">{{ run[1] }}</i><template v-else>{{ run[1] }}</template>
            </template>
          </h3>
          <h4 v-else-if="item.k === 'h2'" class="os-h2">
            <template v-for="(run, k) in runsOf(item)" :key="k">
              <small v-if="run[0] === 'r'" class="os-r">{{ run[1] }}</small><i v-else-if="run[0] === 'n'" class="os-n">{{ run[1] }}</i><template v-else>{{ run[1] }}</template>
            </template>
          </h4>
          <p v-else :class="['os-p', { 'is-rubric': item.k === 'rubric', 'is-ind': item.ind, 'is-sup': item.sup }]">
            <template v-for="(run, k) in runsOf(item)" :key="k">
              <span v-if="run[0] === 'r'" class="os-r">{{ run[1] }}</span>
              <b v-else-if="run[0] === 'b'" class="os-b">{{ run[1] }}</b>
              <i v-else-if="run[0] === 'n'" class="os-n">{{ run[1] }}</i>
              <span v-else-if="run[0] === 'x'" class="os-x">{{ run[1] }}</span>
              <template v-else>{{ run[1] }}</template>
            </template>
          </p>
        </template>
      </div>
    </div>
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

/* 待填姓名处“（某）”：斜体亮色 */
.os-n {
  color: var(--os-name, #1b6fd1);
  font-style: italic;
  font-weight: 600;
}

/* 连祷各行补上的“应”：比原文略淡 */
.os-x {
  opacity: 0.7;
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

/* 左拉丁右中文对照：一行两栏，窄屏拉丁在上 */
.os-items.is-parallel .os-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  column-gap: 1.6rem;
  align-items: start;
}

.os-la {
  font-family: var(--va-font-latin, 'Cormorant Garamond', 'EB Garamond', Georgia, serif);
  font-size: 1.04em;
  line-height: 1.7;
  color: var(--va-c-text);
}

.os-la-title {
  margin: 1.2rem 0 0.4rem;
  color: var(--os-heading);
  font-size: 1.02em;
  font-style: italic;
  font-weight: 700;
}

.os-la-line {
  margin: 0.35rem 0;
}

.os-la-line.is-gap {
  margin: 0;
  min-height: 0.7em;
}

.os-la-note {
  margin: 0.2rem 0 0.5rem;
  color: var(--va-c-text-light);
  font-family: var(--va-font-sans, system-ui, sans-serif);
  font-size: 0.74em;
  line-height: 1.6;
}

@media (max-width: 720px) {
  .os-items.is-parallel .os-row {
    grid-template-columns: minmax(0, 1fr);
  }

  .os-row.has-la > .os-la {
    margin-bottom: 0.2rem;
    padding-left: 0.6rem;
    border-left: 2px solid var(--va-c-divider, #ddd);
  }
}
</style>
