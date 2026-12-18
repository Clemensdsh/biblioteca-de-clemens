<script setup lang="ts">
// Overrides valaxy-theme-yun's YunPrologueSquare (v0.28.11): identical except the hard-coded
// 「文章」button is removed — the post list is right below the prologue on the home page.
import { ref } from 'vue'

import { useThemeConfig } from 'valaxy'

const themeConfig = useThemeConfig()

const showContent = ref(false)
</script>

<template>
  <div
    flex="~ col"
    class="yun-square-container items-center justify-center text-center max-w-2xl"
  >
    <slot />

    <div
      flex="~ col center"
      class="info-with-avatar relative duration-800 transition-cubic-bezier-ease-in"
      :class="{
        show: showContent,
      }"
    >
      <Transition
        enter-from-class="enter-from"
        enter-to-class="enter-to"
        appear
        @after-appear="showContent = true"
      >
        <div
          flex="~ col"
          class="yun-square square-rotate z-1 bg-white/80"
        >
          <LineBurstEffects
            class="absolute top-0 left-0 right-0 bottom-0 size-full scale-200"
            :delay="200"
            :duration="400"
          />
          <Transition
            enter-from-class="op-0"
            enter-to-class="op-100"
            enter-active-class="transition-400 delay-400"
            appear
          >
            <YunAuthorAvatar />
          </Transition>
        </div>
      </Transition>

      <div
        class="info"
        :class="{
          show: showContent,
        }"
      >
        <YunAuthorName class="mt-3" />
        <YunAuthorIntro />

        <div class="py-4 md:py-5 lg:pt-6">
          <YunAnimLineDraw :active="showContent" />
        </div>
        <div
          flex="~ col"
          class="gap-2 items-center justify-center"
        >
          <YunSiteTitle />
          <YunSiteSubtitle />
          <YunSiteDescription />
        </div>
        <div class="scale-x--100 py-4 md:py-5 lg:pb-6">
          <YunAnimLineDraw :active="showContent" />
        </div>

        <YunSocialLinks />

        <div
          class="hall-links mt-4 flex-center m-auto gap-2"
          flex="~ wrap"
        >
          <slot />
          <!-- 「今日礼仪」独占第一行，下面一行是各馆 -->
          <AppLink class="dies-entry" to="/dies/" title="今日礼仪">
            <img src="/images/cross-lotus-mini.svg" alt="" width="44" height="44">
            <span>今日礼仪</span>
          </AppLink>
          <span class="hall-break" />
          <YunSiteLinkItem
            v-for="item, i in themeConfig.pages.filter(p => p.url !== '/dies/')"
            :key="i" :page="item"
          />
        </div>
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
// use scoped for css injection
@use 'sass:map';
@use 'valaxy-theme-yun/styles/vars.scss' as *;

// 首页入口按钮：宽屏五个排一行（居中），窄屏自动换行
.hall-links {
  width: min(48rem, 94vw);
}

// 换行占位：把后面的各馆推到下一行
.hall-break {
  flex-basis: 100%;
  height: 0;
}

.dies-entry {
  display: inline-flex;
  align-items: center;
  gap: 0.6rem;
  padding: 0.4rem 1.4rem 0.4rem 1rem;
  border: 2px solid currentcolor;
  border-radius: 0.6rem;
  background: transparent;
  backdrop-filter: none;
  color: #000; // 亮色黑、暗色白，与其他四个按钮的默认字色一致
  font-size: 1.6rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  transition: all 0.2s;

  &:hover {
    background: transparent;
  }

  img {
    display: block;
    width: 2.75rem;
    height: 2.75rem;
  }
}

:global(html.dark) .dies-entry {
  color: #fff;
}

.yun-square {
  transition: all 0.8s map.get($cubic-bezier, 'ease-in');
  border-radius: 50%;
  transform: rotate(0deg) translateY(0%);
  width: var(--avatar-size);
  height: var(--avatar-size);
  box-shadow: 0 5px 100px rgb(0 0 0 / 0.15);

  &.enter-from {
    border-radius: 0%;

    // width: var(--total-char-height);
    // height: var(--total-char-height);
    transform: rotate(135deg) translateY(0%);
    box-shadow: none;
  }
}

.yun-square-container {
  --avatar-size: 100px;

  .info-with-avatar {
    position: relative;

    &.show {
      // transform: translateY(-50%);
    }
  }

  .info {
    position: relative;
    opacity: 0;
    transform: translateY(0);
    transition: all 0.8s map.get($cubic-bezier, 'ease-in');

    &.show {
      opacity: 1;

      // transform: translateY(calc(50% + var(--avatar-size) / 2));
    }
  }
}
</style>
