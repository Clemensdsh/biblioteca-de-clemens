<script setup lang="ts">
// 薄页面：日期选择 + 读经卡片。版式照普通文章页（valaxy-theme-yun 的 post 布局与 ValaxyMain）：
// 左侧资料栏、右侧目录照常显示；目录取自正文 .markdown-body 里带 id 的 h2–h4。
// 网址与分馆入口待定，暂不收录。
import { useHead } from '@unhead/vue'
import { runContentUpdated } from 'valaxy'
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
  <!-- 外层结构照 valaxy-theme-yun 的 components/ValaxyMain.vue -->
  <main class="yun-main siddur-page lt-md:w-full" flex="~ center">
    <div class="content w-full md:w-3xl lg:w-2xl xl:w-2xl 2xl:w-4xl" flex="~ col grow" p="lt-md:0">
      <YunCard m="0">
        <div class="mt-8 mb-4">
          <YunPageHeader title="每日读经" />
        </div>
        <div p="x-4 b-8" class="sm:px-6 lg:px-12 xl:px-16" w="full">
          <p class="siddur-date-row">
            <label class="date-picker">
              <span>日期</span>
              <input v-model="date" type="date">
            </label>
          </p>
          <article class="markdown-body">
            <SiddurReadingCard v-if="date" :date="date" :prayers-href="`/siddur/prayers?date=${date}`" @rendered="runContentUpdated" />
          </article>
        </div>
      </YunCard>
    </div>
  </main>
</template>

<style src="../../features/siddur/siddur.scss"></style>
