<script setup lang="ts">
// 薄页面：日期选择 + 读经卡片。网址与分馆入口待定，暂不收录。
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
    <h1>每日读经</h1>
    <p>
      <label>日期 <input v-model="date" type="date"></label>
    </p>
    <SiddurReadingCard v-if="date" :date="date" />
  </main>
</template>

<style scoped>
.siddur-page { max-width: 56rem; margin: 0 auto; padding: 1rem; }
</style>
