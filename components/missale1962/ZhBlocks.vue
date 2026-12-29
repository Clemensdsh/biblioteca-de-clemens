<script setup lang="ts">
// 一个节点的 1948 中文栏：prayer 直接印；ref（只印经名的公经）默认展开，可点标题收起；versicle 启应；note 小字礼规。
import type { AnchorZh, CommonPrayer } from '../../features/missale1962/schema'
import { zhPick } from '../../features/missale1962/state'
import ZhText from './ZhText.vue'

defineProps<{
  anchorId: string
  zh: AnchorZh
  hans: boolean
  showRubrics: boolean
  commonPrayers: Record<string, CommonPrayer>
  isExpanded: (anchorId: string, index: number) => boolean
}>()

defineEmits<{ toggle: [anchorId: string, index: number] }>()

function repeated(text: string | undefined, times = 1): string {
  return text ? Array.from({ length: times }, () => text).join('\n') : ''
}
</script>

<template>
  <div class="ml-zh-blocks">
    <template v-for="(block, index) in zh.blocks" :key="index">
      <div v-if="block.type === 'prayer'" class="ml-prayer">
        <p v-if="block.title" class="ml-prayer-title">
          {{ zhPick(block, 'title', hans) }}
        </p>
        <p v-if="block.text" class="ml-prayer-text">
          <ZhText :text="zhPick(block, 'text', hans) ?? ''" />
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
        </button>
        <small v-if="block.note && showRubrics" class="ml-zh-rubric ml-ref-note">{{ zhPick(block, 'note', hans) }}</small>
        <div v-if="isExpanded(anchorId, index) && commonPrayers[block.prayerId]" class="ml-ref-body">
          <p class="ml-prayer-text">
            <ZhText :text="repeated(zhPick(commonPrayers[block.prayerId], 'text', hans), block.times)" />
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
