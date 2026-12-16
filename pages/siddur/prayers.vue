<script setup lang="ts">
// 完整祷文页（阶段一：平日三次祈祷）。版式与日期选择照 pages/siddur/index.vue（每日读经页）：
// 左侧资料栏、右侧目录照常显示；目录取自正文 .markdown-body 里带 id 的 h2–h3。
// 网址与分馆入口待定，暂不收录。
import { useHead } from '@unhead/vue'
import { runContentUpdated } from 'valaxy'
import { onMounted, ref } from 'vue'
import SiddurPrayers from '../../components/siddur/SiddurPrayers.vue'
import { localIsoDate } from '../../features/siddur/readings'

useHead({
  title: '每日祷文',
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
  <!-- 外层结构照 valaxy-theme-yun 的 components/ValaxyMain.vue，与每日读经页相同 -->
  <main class="yun-main siddur-page lt-md:w-full" flex="~ center">
    <div class="content w-full md:w-3xl lg:w-2xl xl:w-2xl 2xl:w-4xl" flex="~ col grow" p="lt-md:0">
      <YunCard m="0">
        <div class="mt-8 mb-4">
          <YunPageHeader title="每日祷文" />
        </div>
        <div p="x-4 b-8" class="sm:px-6 lg:px-12 xl:px-16" w="full">
          <p class="siddur-date-row">
            <label class="date-picker">
              <span>日期</span>
              <input v-model="date" type="date">
            </label>
          </p>
          <article class="markdown-body">
            <SiddurPrayers v-if="date" :date="date" :readings-href="`/siddur/?date=${date}`" @rendered="runContentUpdated" />
          </article>
        </div>
      </YunCard>
    </div>
  </main>
</template>

<style src="../../features/siddur/siddur.scss"></style>
