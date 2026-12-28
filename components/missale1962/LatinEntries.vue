<script setup lang="ts">
// 一个节点的拉丁栏：条目已按弥撒形式与开关过滤；专有经文插槽（第二阶段接入当日 Proper）先显示通用文本。
import type { LatinEntry } from '../../features/missale1962/schema'
import LatinLine from './LatinLine.vue'

defineProps<{
  entries: LatinEntry[]
  showRubrics: boolean
}>()

const SLOT_ZH: Record<string, string> = {
  Introitus: '进堂咏',
  Oratio: '集祷经',
  Lectio: '书信',
  Graduale: '升阶咏 / 阿肋路亚',
  Evangelium: '福音',
  Offertorium: '奉献咏',
  Secreta: '密祷经',
  Prefatio: '颂谢词',
  Communicantes: '诸圣相通（专有插句）',
  HancIgitur: 'Hanc igitur（专有增文）',
  Communio: '领主咏',
  Postcommunio: '领圣体后经',
}
</script>

<template>
  <div class="ml-la-entries">
    <template v-for="(entry, index) in entries" :key="index">
      <div v-if="entry.kind === 'properSlot'" class="ml-slot" :data-slot="entry.slot">
        <p class="ml-slot-label">
          〔专有经文位 · {{ SLOT_ZH[entry.slot ?? ''] ?? entry.slot }}<template v-if="entry.fallback?.length"> · 暂以通用文本代〕</template><template v-else>：随当日弥撒而定，待接入〕</template>
        </p>
        <template v-if="entry.fallback?.length">
          <p v-if="entry.fallbackLabel" class="ml-slot-fallback-note">
            {{ entry.fallbackLabel }}
          </p>
          <LatinLine v-for="(item, k) in entry.fallback" :key="k" :entry="item" :show-rubrics="showRubrics" />
        </template>
      </div>
      <LatinLine v-else :entry="entry" :show-rubrics="showRubrics" />
    </template>
  </div>
</template>
