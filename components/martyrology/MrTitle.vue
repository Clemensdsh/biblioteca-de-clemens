<script setup lang="ts">
// 圣人录的小标题（日期宣报、赞辞、短读经……）：版式与时辰礼仪里的 HYMNUS / 赞美诗 一致——
// 拉丁文标题（大写、小型大写字母、粗体）在拉丁栏，中文标题（红色、粗体）在中文栏；只显示一种语言时只出那一种。
defineProps<{
  la?: string
  zh?: string
  display: 'latin' | 'chinese' | 'parallel'
}>()
</script>

<template>
  <div class="mr-title-row" :class="`is-${display}`">
    <p v-if="display !== 'chinese' && la" class="mr-sec-la" lang="la">
      {{ la }}
    </p>
    <p v-if="display !== 'latin' && zh" class="mr-sec-zh" lang="zh-CN">
      {{ zh }}
    </p>
  </div>
</template>

<style scoped>
.mr-title-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  margin: 1.8rem 0 0.5rem;
  align-items: start;
}

.mr-title-row.is-parallel {
  grid-template-columns: minmax(0, var(--lh-column-width, 50%)) minmax(0, 1fr);
}

.mr-title-row.is-parallel > .mr-sec-la { padding-right: 0.75rem; }
.mr-title-row.is-parallel > .mr-sec-zh { padding-left: 0.75rem; }

.mr-title-row p {
  margin: 0;
  line-height: 1.7;
}

.mr-sec-la {
  color: var(--lh-heading, var(--lh-red, #b3261e));
  font-variant: small-caps;
  font-weight: 700;
  letter-spacing: 0.05em;
}

.mr-sec-zh {
  color: var(--lh-red, #b3261e);
  font-weight: 700;
}

@media (max-width: 42rem) {
  .mr-title-row.is-parallel {
    grid-template-columns: minmax(0, 1fr);
    gap: 0.1rem;
  }

  .mr-title-row.is-parallel > .mr-sec-la,
  .mr-title-row.is-parallel > .mr-sec-zh { padding: 0; }
}
</style>
