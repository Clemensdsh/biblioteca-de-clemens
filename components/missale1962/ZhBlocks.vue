<script setup lang="ts">
// 一个节点的 1948 中文栏：prayer 直接印；ref（只印经名的公经）点击展开并注明出处；versicle 启应；note 小字礼规。
import { zhPick } from '../../features/missale1962/state'
import type { AnchorZh, CommonPrayer } from '../../features/missale1962/schema'

defineProps<{
  anchorId: string
  zh: AnchorZh
  hans: boolean
  showRubrics: boolean
  commonPrayers: Record<string, CommonPrayer>
  isExpanded: (anchorId: string, index: number) => boolean
}>()

defineEmits<{ toggle: [anchorId: string, index: number] }>()
</script>

<template>
  <div class="ml-zh-blocks">
    <template v-for="(block, index) in zh.blocks" :key="index">
      <div v-if="block.type === 'prayer'" class="ml-prayer">
        <p v-if="block.title" class="ml-prayer-title">
          {{ zhPick(block, 'title', hans) }}
          <small v-if="block.repeat" class="ml-repeat">（{{ zhPick(block, 'repeat', hans) }}）</small>
        </p>
        <p class="ml-prayer-text">
          {{ zhPick(block, 'text', hans) }}
          <small v-if="!block.title && block.repeat" class="ml-repeat">（{{ zhPick(block, 'repeat', hans) }}）</small>
        </p>
        <p v-if="block.note && showRubrics" class="ml-zh-rubric">
          {{ zhPick(block, 'note', hans) }}
        </p>
      </div>

      <div v-else-if="block.type === 'ref' && block.prayerId" class="ml-ref">
        <button
          type="button"
          class="ml-ref-button"
          :aria-expanded="isExpanded(anchorId, index)"
          @click="$emit('toggle', anchorId, index)"
        >
          <span class="ml-ref-caret" aria-hidden="true">{{ isExpanded(anchorId, index) ? '▾' : '▸' }}</span>
          {{ zhPick(block, 'label', hans) ?? zhPick(commonPrayers[block.prayerId] ?? {}, 'title', hans) }}
          <small v-if="block.repeat" class="ml-repeat">（{{ zhPick(block, 'repeat', hans) }}）</small>
        </button>
        <small v-if="block.note && showRubrics" class="ml-zh-rubric ml-ref-note">{{ zhPick(block, 'note', hans) }}</small>
        <div v-if="isExpanded(anchorId, index) && commonPrayers[block.prayerId]" class="ml-ref-body">
          <p class="ml-prayer-text">
            {{ zhPick(commonPrayers[block.prayerId], 'text', hans) }}
          </p>
          <p class="ml-ref-source">
            原书此处只印经名；经文取自：{{ zhPick(commonPrayers[block.prayerId], 'source', hans) }}
          </p>
          <p v-if="commonPrayers[block.prayerId].note && showRubrics" class="ml-zh-rubric">
            {{ zhPick(commonPrayers[block.prayerId], 'note', hans) }}
          </p>
        </div>
      </div>

      <div v-else-if="block.type === 'versicle'" class="ml-versicle">
        <p class="ml-prayer-text">
          <b class="ml-vr">℣.</b> {{ zhPick(block, 'v', hans) }}
        </p>
        <p class="ml-prayer-text">
          <b class="ml-vr">℟.</b> {{ zhPick(block, 'r', hans) }}
        </p>
      </div>

      <p v-else-if="block.type === 'note' && showRubrics" class="ml-zh-rubric">
        {{ zhPick(block, 'text', hans) }}
      </p>
    </template>
  </div>
</template>
