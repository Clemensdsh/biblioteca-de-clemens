<script setup lang="ts">
// 时辰礼仪页里凡出现“圣人录”的地方，在第一处圣人录相关文字之前必须先放这条提醒（用户要求）。
// 文字固定，不要改成别的说法。
</script>

<template>
  <aside class="mr-notice" role="note" lang="zh-CN">
    <span class="mr-notice-icon" aria-hidden="true">!</span>
    <strong>圣人录中文是自译，并非法定文本，诵念须用拉丁文</strong>
  </aside>
</template>

<style scoped>
.mr-notice {
  display: flex;
  gap: 0.6rem;
  align-items: center;
  justify-content: center;
  margin: 0.6rem auto;
  padding: 0.6rem 0.9rem;
  border: 2px solid var(--lh-red, #b3261e);
  border-radius: 6px;
  background: color-mix(in srgb, var(--lh-red, #b3261e) 10%, var(--va-c-bg, #fff));
  color: var(--lh-red, #b3261e);
  font-family: var(--va-font-sans, system-ui, sans-serif);
  font-size: 1rem;
  line-height: 1.5;
  text-align: center;
}

.mr-notice-icon {
  display: inline-grid;
  flex: none;
  width: 1.5rem;
  height: 1.5rem;
  place-items: center;
  border-radius: 50%;
  background: var(--lh-red, #b3261e);
  color: var(--va-c-bg, #fff);
  font-weight: 700;
}

@media print {
  .mr-notice {
    border-color: #000;
    background: none;
    color: #000;
  }
}
</style>
