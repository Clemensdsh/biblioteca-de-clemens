<script setup lang="ts">
// 礼仪节点块（Anchor Block）：顶部跨栏锚点条（编号与中拉段名 + 1948 司铎动作提示 + 身体礼节徽章），
// 下面左栏 DO 1962 拉丁、右栏 1948 中文。1948 中文是动作伴随式，不做逐句等高对齐。
import { computed } from 'vue'
import type { AnchorBlock, CommonPrayer } from '../../features/missale1962/schema'
import { type MassFlags, postureBadges, type ViewMode, visibleLatin, zhPick } from '../../features/missale1962/state'
import LatinEntries from './LatinEntries.vue'
import ZhBlocks from './ZhBlocks.vue'

const props = defineProps<{
  anchor: AnchorBlock
  flags: MassFlags
  view: ViewMode
  hans: boolean
  showRubrics: boolean
  commonPrayers: Record<string, CommonPrayer>
  isExpanded: (anchorId: string, index: number) => boolean
}>()

defineEmits<{ toggle: [anchorId: string, index: number] }>()

const latin = computed(() => visibleLatin(props.anchor.la, props.flags, props.showRubrics))
const hasSpoken = computed(() => latin.value.some(e => e.kind !== 'rubric' && e.kind !== 'sep'))
const badges = computed(() => postureBadges(props.anchor.zh.postures, props.hans))
const pages = computed(() => {
  const p = props.anchor.zh.bookPages
  return p.length > 1 ? `p.${p[0]}–${p.at(-1)}` : `p.${p[0]}`
})
const emptyNote = computed(() => {
  if (latin.value.length)
    return ''
  if (!props.anchor.la.length)
    return props.anchor.laNote ?? '此节无对应拉丁。'
  return '此形式下，这一节的拉丁礼文见前一节。'
})
</script>

<template>
  <article :id="`ml-${anchor.id}`" class="ml-anchor" :data-anchor="anchor.id">
    <header class="ml-bar">
      <div class="ml-bar-title">
        <strong class="ml-bar-zh">{{ zhPick(anchor, 'labelZh', hans) }}</strong>
        <i lang="la" class="ml-bar-la">{{ anchor.labelLa }}</i>
        <small class="ml-bar-page">1948 {{ pages }}</small>
      </div>
      <p v-if="anchor.zh.rubric && showRubrics" class="ml-hint">
        {{ zhPick(anchor.zh, 'rubric', hans) }}
      </p>
      <ul v-if="badges.length" class="ml-badges" aria-label="身体礼节">
        <li v-for="(badge, index) in badges" :key="index" class="ml-badge">
          {{ badge.label }}<small v-if="badge.hint">（{{ badge.hint }}）</small>
        </li>
      </ul>
      <p v-if="anchor.rubricDiff1962" class="ml-diff">
        <span class="ml-diff-tag">1962 礼规</span>{{ zhPick(anchor, 'rubricDiff1962', hans) }}
      </p>
    </header>

    <div :class="['ml-grid', `view-${view}`]">
      <section v-if="view !== 'zh'" class="ml-col ml-col-la" aria-label="拉丁（Divinum Officium 1962）">
        <details v-if="anchor.laOptional && latin.length" class="ml-optional">
          <summary>{{ zhPick(anchor, 'laNote', hans) ?? '拉丁（选读）' }}</summary>
          <LatinEntries :entries="latin" :show-rubrics="showRubrics" />
        </details>
        <template v-else-if="latin.length">
          <p v-if="anchor.laNote" class="ml-la-note">
            {{ anchor.laNote }}
          </p>
          <LatinEntries :entries="latin" :show-rubrics="showRubrics" />
          <p v-if="!hasSpoken && anchor.la.length && !anchor.properSlot" class="ml-empty">
            此形式下此节只有礼规。
          </p>
        </template>
        <p v-else class="ml-empty">
          {{ emptyNote }}
        </p>
      </section>

      <section v-if="view !== 'la'" class="ml-col ml-col-zh" aria-label="1948 中文">
        <ZhBlocks
          :anchor-id="anchor.id"
          :zh="anchor.zh"
          :hans="hans"
          :show-rubrics="showRubrics"
          :common-prayers="commonPrayers"
          :is-expanded="isExpanded"
          @toggle="(id, index) => $emit('toggle', id, index)"
        />
        <p v-if="!anchor.zh.blocks.length" class="ml-empty">
          原书此处只有礼规，无念诵经文。
        </p>
      </section>
    </div>
  </article>
</template>
