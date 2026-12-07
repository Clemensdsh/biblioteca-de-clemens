<script setup lang="ts">
// 当日读经的一个位置（读经一/二、答唱咏、福音前欢呼、福音）：拉丁（1977 年 Missale Romanum cum lectionibus，OCR）+ 台湾主教团 + 万有真原。
import { computed } from 'vue'
import type { ZhLine } from '../../features/missale/proper'
import type { ReadingEntry, ReadingZh, ZhVersion } from '../../features/missale/readings'

const props = defineProps<{
  la: string
  zh: string
  /** 各中文版本在这一位置的条目（两家所列读经可能不同，各用各自的键） */
  items: Array<{ version: ZhVersion, key: string, entry: ReadingEntry, note?: string }>
  display: 'parallel' | 'latin' | 'chinese'
  version: 'both' | 'taiwan' | 'wanyou'
}>()

const NAME: Record<ZhVersion, string> = { taiwan: '台湾主教团', wanyou: '万有真原' }
// 页面已按所选译本组好各位置的条目：选一家就只有那一家（该家当日没有读经表时改用另一家，下面注明），选“两家并列”才有两家
const shown = computed(() => props.items)
const fallbackNote = (i: { version: ZhVersion }) => props.version !== 'both' && i.version !== props.version ? `（${NAME[props.version]}当日没有这一篇，改用${NAME[i.version]}）` : ''
/** 拉丁取显示中的第一家所列的条目；若两家所列出处不同，在中文栏各自标明 */
const latin = computed(() => shown.value.find(i => i.entry.la)?.entry.la)
const text = (l: ZhLine) => typeof l === 'string' ? l : l.t
/** 标题行：OCR 常把出处直接接在书名后（“Romanos15, 4-9”），补空格；标题里没有出处时附上 ref */
const headText = computed(() => {
  const l = latin.value
  if (!l)
    return ''
  const head = l.head.replace(/([A-Za-zæœ])(\d)/g, '$1 $2').replace(/\s+/g, ' ').trim()
  return l.ref && !/\d/.test(head) ? `${head} ${l.ref}` : head
})
const showLatin = computed(() => props.display !== 'chinese')
const showZh = computed(() => props.display !== 'latin')
const differs = computed(() => new Set(shown.value.map(i => i.key)).size > 1)
const MATCH_NOTE: Record<string, string> = {
  loose: '拉丁出处与中文只吻合到章首节（长短式或分段不同），请核对。',
  range: '拉丁读经集（1977 年版）对这篇读经的起止节划分与中文略有不同（如拉丁 1,15-23，中文 1,17-23），已按同一篇对应，请核对。',
  manual: '拉丁出处在扫描识别中有误（如章号丢位）或与中文写法不同，经人工对照拉丁正文后与中文对应，请核对。',
  vulg: '1977 年版拉丁读经集按武加大（Vulgata）的章节编号，与中文（希伯来/现代编号）的节号相差一两节；已对照拉丁提要句与正文，按同一篇对应。',
  nova: '这一篇不在 1977 年版读经集的可用页里（该版缺页，或是 1981 年第二版才增补的读经），拉丁文直接取自新拉丁通行本（Nova Vulgata，梵蒂冈官网），不是 1977 年版的文字；拼写（ae/oe）与 1977 年版略有不同。',
  approx: '拉丁出处与中文节号编排略有差异（圣咏编号），请核对。',
  'psalm-only': '中文只给咏号，拉丁取该篇圣咏全文。',
  nums: '拉丁福音前欢呼仅按经文数字对应，未校验书名，请核对。',
}
const matchNote = computed(() => latin.value?.match ? MATCH_NOTE[latin.value.match] : undefined)
function zhOf(i: { version: ZhVersion, entry: ReadingEntry }): ReadingZh | undefined {
  return i.entry.zh[i.version]
}
const shortNote = (z: ReadingZh) => z.ls ? `（${z.ls.note}）` : ''
</script>

<template>
  <div class="mr-proper mr-reading" :class="`is-${display}`">
    <div class="mr-proper-head">
      <span class="mr-proper-name"><span lang="zh-CN">{{ zh }}</span> · <span lang="la">{{ la }}</span></span>
    </div>
    <p v-if="items[0]?.note" class="mr-proper-note" lang="zh-CN">{{ items[0].note }}</p>
    <p v-if="matchNote" class="mr-proper-note" lang="zh-CN">{{ matchNote }}</p>
    <div class="mr-proper-body">
      <div v-if="showLatin" class="mr-proper-la" lang="la">
        <template v-if="latin">
          <p v-if="latin.head" class="mr-proper-ref">{{ headText }}</p>
          <p v-if="latin.incipit" class="mr-ref-small">{{ latin.incipit }}</p>
          <template v-if="latin.paras?.length">
            <p v-for="(p, i) in latin.paras" :key="i" class="mr-line">{{ p }}</p>
          </template>
          <template v-else-if="latin.stanzas?.length">
            <p v-if="latin.refrain" class="mr-line mr-refrain"><span class="mr-resp">℟.</span> {{ latin.refrain }}</p>
            <div v-for="(s, i) in latin.stanzas" :key="i" class="mr-stanza">
              <p v-for="(line, j) in s.lines" :key="j" class="mr-line">{{ line }}</p>
              <p v-if="latin.refrain" class="mr-line mr-refrain-mark"><span class="mr-resp">℟.</span></p>
            </div>
          </template>
          <template v-else-if="latin.verse?.length">
            <p class="mr-line mr-refrain"><span class="mr-resp">℟.</span> {{ latin.refrain }}</p>
            <p v-for="(line, i) in latin.verse" :key="i" class="mr-line"><span v-if="i === 0" class="mr-resp">℣.</span><span v-else class="mr-indent" /> {{ line }}</p>
            <p class="mr-line mr-refrain"><span class="mr-resp">℟.</span> {{ latin.refrain }}</p>
          </template>
          <template v-else-if="latin.lines?.length">
            <p v-for="(line, i) in latin.lines" :key="i" class="mr-line">{{ line }}</p>
          </template>
          <p v-if="latin.source === 'nova-vulgata'" class="mr-ref-small" lang="zh-CN">【拉丁文直接取自新拉丁通行本（Nova Vulgata）<a v-if="latin.url" :href="latin.url" target="_blank" rel="noopener">梵蒂冈官网</a>，非 1977 年版读经集】</p>
          <p v-if="latin.truncated" class="mr-ref-small" lang="zh-CN">【这一篇读经在原书里跨页，拉丁文只取到前半，后半待补。】</p>
          <p v-if="(latin.suspect ?? 0) >= 3" class="mr-ref-small" lang="zh-CN">本篇文字识别有较多可疑字符，拉丁文尚未复核。</p>
        </template>
        <p v-else class="mr-missing" lang="zh-CN">本篇拉丁文暂缺（1977 年版读经集里找不到这一篇的对应选段，或所在页缺失；原因见读经说明）。</p>
      </div>
      <div v-if="showZh" class="mr-proper-zh" lang="zh-CN">
        <template v-if="shown.some(i => zhOf(i))">
          <div v-for="i in shown.filter(x => zhOf(x))" :key="i.version" class="mr-zh-version">
            <p class="mr-zh-name">{{ NAME[i.version] }}<span v-if="differs">　（所列出处与另一家不同）</span><span v-if="zhOf(i)!.ls">　{{ shortNote(zhOf(i)!) }}</span><span v-if="fallbackNote(i)">　{{ fallbackNote(i) }}</span></p>
            <p v-if="zhOf(i)!.intro" class="mr-ref-small">{{ zhOf(i)!.intro }}</p>
            <p v-for="(line, k) in zhOf(i)!.lines" :key="k" class="mr-line">{{ text(line) }}</p>
            <p v-if="zhOf(i)!.outro" class="mr-ref-small">{{ zhOf(i)!.outro }}</p>
          </div>
        </template>
        <p v-else class="mr-missing">此篇暂无对应中文（本站只收官方译本，不自译）。</p>
      </div>
    </div>
  </div>
</template>

<style scoped>
.mr-proper {
  margin: 0.8rem 0;
  padding: 0.6rem 0.9rem;
  border: 1px solid color-mix(in srgb, var(--mr-red) 28%, var(--va-c-divider));
  border-radius: 4px;
}

.mr-proper-name {
  color: var(--mr-heading);
  font-weight: 700;
}

.mr-proper-note,
.mr-ref-small,
.mr-proper-ref,
.mr-zh-name,
.mr-missing {
  margin: 0.25rem 0;
  color: var(--va-c-text-light);
  font-family: var(--va-font-sans, system-ui, sans-serif);
  font-size: 0.8rem;
}

.mr-missing {
  color: var(--mr-red);
}

.mr-proper-body {
  display: grid;
  grid-template-columns: var(--mr-columns, 1fr 1fr);
  gap: 0.4rem 1.4rem;
  margin-top: 0.35rem;
}

.mr-proper.is-latin .mr-proper-body,
.mr-proper.is-chinese .mr-proper-body {
  grid-template-columns: 1fr;
}

.mr-line {
  margin: 0.15rem 0;
}

.mr-proper-la .mr-line {
  font-family: Georgia, 'Times New Roman', serif;
}

.mr-refrain {
  font-weight: 700;
}

.mr-stanza {
  margin-top: 0.45rem;
}

.mr-refrain-mark {
  color: var(--mr-red);
  font-size: 0.85em;
}

.mr-resp {
  color: var(--mr-red);
}

.mr-indent {
  display: inline-block;
  width: 1.1em;
}

.mr-zh-version + .mr-zh-version {
  margin-top: 0.7rem;
  padding-top: 0.5rem;
  border-top: 1px dashed var(--va-c-divider);
}

@media (max-width: 720px) {
  .mr-proper-body {
    grid-template-columns: 1fr;
  }
}
</style>
