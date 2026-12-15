<script setup lang="ts">
// 薄页面：页眉 + 日期选择 + 读经卡片。版式照 pages/martyrology/index.vue。网址与分馆入口待定，暂不收录。
import { useHead } from '@unhead/vue'
import { onMounted, ref } from 'vue'
import SiddurReadingCard from '../../components/siddur/SiddurReadingCard.vue'
import { localIsoDate } from '../../features/siddur/readings'

useHead({
  title: '每日读经',
  htmlAttrs: { lang: 'zh-CN' },
  meta: [{ name: 'robots', content: 'noindex,nofollow' }],
})

// 日期取浏览器本机日期（构建时 SSR 用 UTC，所以挂载后再定）
const date = ref('')
onMounted(() => {
  date.value = new URLSearchParams(location.search).get('date') || localIsoDate()
})
</script>

<template>
  <main class="siddur-page">
    <header class="siddur-header">
      <p class="siddur-eyebrow">
        托拉 · 先知书 · 当日诗篇
      </p>
      <h1>每日读经</h1>
      <label class="date-picker">
        <span>日期</span>
        <input v-model="date" type="date">
      </label>
    </header>
    <SiddurReadingCard v-if="date" :date="date" />
  </main>
</template>

<style src="../../features/siddur/siddur.scss"></style>
