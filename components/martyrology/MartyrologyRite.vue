<script setup lang="ts">
// 时辰礼仪页里的“圣人录”：单独诵读（时辰之外，原位在已取消的第一时辰经 Prima 之处），
// 或接在晨祷、午前祷、午时祷、午后祷的结束祷词之后（《殉道圣人录》程序第 1、5、6 条）。
// 诵读当天的规则（圣周三日不诵读、复活主日、移动庆节）见 features/martyrology/rite.ts。
// 数据：public/data/martyrology/bilingual/（每日赞辞按日期配对，拉丁与中文各成一列，不逐条对齐）。
import { computed, ref, watch } from 'vue'
import MartyrologyNotice from './MartyrologyNotice.vue'
import MrPair from './MrPair.vue'
import MrTitle from './MrTitle.vue'
import { diffDays, getEaster } from '../../features/martyrology/liturgicalCalendar'
import { type BilingualDay, entryLine, entryNoteLines, type Frame, type FrameReading, latinDieLine, loadFrame, loadLuna, loadMonth, type MonthFile, readingDates } from '../../features/martyrology/bilingual'
import { monthDayToChineseHeading } from '../../features/martyrology/parser'
import { defaultReadingNumbers, riteForReadingDate } from '../../features/martyrology/rite'
import { lunaAge, lunaChinese, lunaInRange, lunaLatin, type LunaFile, LUNA_FIRST_YEAR, LUNA_LAST_YEAR } from '../../features/martyrology/luna'

const props = defineProps<{
  /** 诵读日期 YYYY-MM-DD（今天）；宣报的是它的次日 */
  readingDate: string
  /** laudes：接在晨祷之后；minor：接在小时辰之后；standalone：时辰礼仪之外单独诵读 */
  form: 'laudes' | 'minor' | 'standalone'
  display: 'latin' | 'chinese' | 'parallel'
  /** 接在哪个小时辰之后（中文名，如“午前祷”），form = minor 时用 */
  hourZh?: string
}>()

const frame = ref<Frame | null>(null)
const month = ref<MonthFile | null>(null)
const error = ref('')
let sequence = 0

const date = computed(() => {
  const [y, m, d] = props.readingDate.split('-').map(Number)
  return new Date(y, m - 1, d)
})
// 地区习惯：升天节、圣体圣血节移到主日（书的脚注 46、47）。默认按周四；选择记在本机浏览器里。
const REGION_KEY = 'martyrology-regional-feasts'
const ascensionOnSunday = ref(false)
const corpusChristiOnSunday = ref(false)
if (typeof localStorage !== 'undefined') {
  try {
    const saved = JSON.parse(localStorage.getItem(REGION_KEY) ?? '{}')
    ascensionOnSunday.value = saved.ascensionOnSunday === true
    corpusChristiOnSunday.value = saved.corpusChristiOnSunday === true
  }
  catch {}
}
watch([ascensionOnSunday, corpusChristiOnSunday], () => {
  try {
    localStorage.setItem(REGION_KEY, JSON.stringify({ ascensionOnSunday: ascensionOnSunday.value, corpusChristiOnSunday: corpusChristiOnSunday.value }))
  }
  catch {}
})
// 月龄宣报（任选，程序第 10 条）：在宣报日期之后加入。默认关；选择记在本机浏览器里。
const LUNA_KEY = 'martyrology-luna'
const showLuna = ref(false)
if (typeof localStorage !== 'undefined')
  showLuna.value = localStorage.getItem(LUNA_KEY) === '1'
const lunaData = ref<LunaFile | null>(null)
const lunaError = ref('')
watch(showLuna, async (on) => {
  try {
    localStorage.setItem(LUNA_KEY, on ? '1' : '0')
  }
  catch {}
  if (on && !lunaData.value) {
    try {
      lunaData.value = await loadLuna()
    }
    catch (e) {
      lunaError.value = `月龄表加载失败：${(e as Error).message}`
    }
  }
}, { immediate: true })

const rite = computed(() => riteForReadingDate(date.value, { ascensionOnSunday: ascensionOnSunday.value, corpusChristiOnSunday: corpusChristiOnSunday.value }))
const day = computed<BilingualDay | undefined>(() => month.value?.days[rite.value.targetKey])

watch(() => props.readingDate, async () => {
  const mine = ++sequence
  error.value = ''
  try {
    const [loadedFrame, loadedMonth] = await Promise.all([loadFrame(), loadMonth(rite.value.targetDate.getMonth() + 1)])
    if (mine !== sequence)
      return
    frame.value = loadedFrame
    month.value = loadedMonth
  }
  catch (e) {
    if (mine === sequence)
      error.value = `圣人录数据加载失败：${(e as Error).message}`
  }
}, { immediate: true })

// ---- 选择：短读经、祷词、小时辰的结尾方式
const readingN = ref(0) // 0 = 不念短读经
const prayerN = ref(0) // 0 = 开场程式“Sancta María et omnes Sancti…”
const closing = ref<'benedicamus' | 'blessing'>('benedicamus')
// 诵读方式：共同诵读（有司铎、执事或平信徒主持、会众在场）用降福与遣散程式／“请赞美上主”；个人诵读（独自）祷词照念，
// 只以降福一句结束。选择记在本机浏览器里。
const COMMON_KEY = 'martyrology-common'
const common = ref(false)
if (typeof localStorage !== 'undefined') {
  try {
    common.value = localStorage.getItem(COMMON_KEY) === '1'
  }
  catch {}
}
watch(common, (on) => {
  try {
    localStorage.setItem(COMMON_KEY, on ? '1' : '0')
  }
  catch {}
})
watch([frame, () => props.readingDate], () => {
  if (frame.value)
    readingN.value = defaultReadingNumbers(date.value, readingDates(frame.value))[0] ?? 0
}, { immediate: true })

const readingGroups = computed(() => {
  const groups: Array<{ label: string, items: FrameReading[] }> = [
    { label: '时间性（常年专用）', items: [] },
    { label: '圣人专用', items: [] },
    { label: '通用', items: [] },
  ]
  for (const reading of frame.value?.readings ?? []) {
    if (reading.n === 12)
      continue // 圣周三日“从略”，不是可念的短读经
    groups[reading.group === 'tempus' ? 0 : reading.group === 'sanctorum' ? 1 : 2].items.push(reading)
  }
  return groups
})
const reading = computed(() => frame.value?.readings.find(item => item.n === readingN.value))
const prayer = computed(() => frame.value?.prayers.items.find(item => item.n === prayerN.value))

// ---- 固定文字（来自 frame.json 的程序条文：每条第 1 块是说明，其后是要念的文字）
const ordo = (n: number) => frame.value?.ordo.intra.find(item => item.n === n)
const spoken = (n: number) => ({ la: ordo(n)?.la.slice(1) ?? [], zh: ordo(n)?.zh.slice(1) ?? [] })
const responsory = computed(() => spoken(1))
const acclamation = computed(() => spoken(2))
// 降福程式：拉丁 “Dóminus nos benedícat et ab omni malo deféndat et ad vitam perdúcat ætérnam.” 是一行，中文译稿拆成了三行：接成一行，才与拉丁对齐
const blessing = computed(() => {
  const { la, zh } = spoken(4)
  return la.length === 7 && zh.length === 9 ? { la, zh: [zh.slice(0, 3).join(''), ...zh.slice(3)] } : { la, zh }
})
const BENEDICAMUS = { la: ['V. Benedicámus Dómino.', 'R. Deo grátias.'], zh: ['领：请赞美上主。', '应：感谢天主。'] }
// 个人诵读的结语：降福程式（第 4 条）只取第一句“Dóminus nos benedícat…／愿全能的天主降福我们……”，不要对会众的遣散
// （“凡诸信者灵魂……”“祝大家平安”），后接“阿们”。中文译稿把这一句拆成了三行，接成一行才与拉丁对齐。
const soloBlessing = computed(() => {
  const { la, zh } = spoken(4)
  return {
    la: [...la.slice(0, 1), 'R. Amen.'],
    zh: [zh.slice(0, la.length === 7 && zh.length === 9 ? 3 : 1).join(''), '应：阿们。'],
  }
})

// ---- 移动庆节：说明性的块（“Deinde pronuntiatur …”）是礼仪指示，不是要念的文字
const movable = computed(() => rite.value.movable ? frame.value?.movable.find(item => item.n === rite.value.movable) : undefined)
const isRubricBlock = (text: string) => /^Deinde pronuntiatur/.test(text)
const movableSpoken = computed(() => ({
  la: (movable.value?.la ?? []).filter(text => !isRubricBlock(text)),
  zh: (movable.value?.zh ?? []).filter((_, i) => !isRubricBlock(movable.value?.la[i] ?? '')),
}))
const movableRubric = computed(() => ({
  la: (movable.value?.la ?? []).filter(isRubricBlock),
  zh: (movable.value?.zh ?? []).filter((_, i) => isRubricBlock(movable.value?.la[i] ?? '')),
}))

// ---- 宣报日期与赞辞
const dateLa = computed(() => [`${latinDieLine(rite.value.targetKey)}.`, ...(day.value?.la?.roman ? [`${day.value.la.roman}.`] : [])])
const dateZh = computed(() => {
  const zh = day.value?.zh
  if (!zh)
    return [monthDayToChineseHeading(rite.value.targetKey)]
  return [zh.roman.split('·')[1]?.trim() || zh.heading]
})
// 月龄是被宣报那一天的（总论：在宣报日期之后）；年份用被宣报日所在的年（12 月 31 日宣报的是次年 1 月 1 日）
const lunaOutOfRange = computed(() => showLuna.value && !lunaInRange(rite.value.targetDate.getFullYear()))
const lunaLines = computed(() => {
  if (!showLuna.value || !lunaData.value || lunaOutOfRange.value)
    return null
  const age = lunaAge(rite.value.targetDate, lunaData.value)
  return age ? { la: [lunaLatin(age)], zh: [lunaChinese(age)] } : null
})
// 赞辞一条一条对齐：拉丁与中文按条号配成一行（拉丁条的脚注紧跟在该条之后）。
// 拉丁 2004 版没有、只见于西班牙语版的条（如 7 月 12 日第 1 条）：拉丁栏写明，中文栏照出。
const entryRows = computed(() => {
  const la = new Map((day.value?.la?.entries ?? []).map(entry => [entry.n, entry]))
  const zh = new Map((day.value?.zh?.entries ?? []).map(entry => [entry.n, entry]))
  const numbers = [...new Set([...la.keys(), ...zh.keys()])].sort((a, b) => a - b)
  return numbers.map((n) => {
    const l = la.get(n)
    const z = zh.get(n)
    return {
      n,
      la: l ? [entryLine(l), ...entryNoteLines(l)] : [`${n}. 〔拉丁 2004 版印本没有此条〕`],
      zh: z ? [`${entryLine(z)}${z.esOnly ? '〔此条拉丁 2004 版没有，仅见于西班牙语版〕' : ''}`] : [],
    }
  })
})
const hasStar = computed(() => [...(day.value?.la?.entries ?? []), ...(day.value?.zh?.entries ?? [])].some(entry => entry.star))

// 升天节、圣体圣血节的地区选项只在可能受影响的诵读日显示：诵读日是宣报日的前一天。
// 升天节在复活后第 39 日（周四）或第 42 日（主日）→ 诵读日是复活后第 38、41 日；圣体圣血节在第 60、63 日 → 诵读日第 59、62 日。
const afterEaster = computed(() => diffDays(date.value, getEaster(date.value.getFullYear())))
const showAscensionOption = computed(() => [38, 41].includes(afterEaster.value))
const showCorpusOption = computed(() => [59, 62].includes(afterEaster.value))

const position = computed(() => props.form !== 'standalone' && rite.value.mode !== 'normal'
  ? `圣周的这一天圣人录不诵读（《诵读程序》第 8 条）；${props.form === 'laudes' ? '晨祷' : (props.hourZh ?? '该时辰')}照常以自己的结语结束，不改由圣人录承担。`
  : props.form === 'laudes'
  ? '接在晨祷结束祷词之后（《诵读程序》第 1 条）。晨祷自己的结语改由下面圣人录的结尾承担，所以上面晨祷只显示到结束祷词的“阿们”。个人诵读以“愿全能的天主降福我们……”一句结束，共同诵读才用降福与遣散程式。'
  : props.form === 'minor'
    ? `接在${props.hourZh ?? '小时辰'}结束祷词之后（《诵读程序》第 5、6 条）。末尾加短句；共同举行时继以“请赞美上主”及惯常的应答，或用降福程式；个人诵读只以“愿全能的天主降福我们……”一句降福结束。`
    : '时辰礼仪之外诵读（《诵读程序》第 13–17 条）：会众聚集后，诵读者径直从次日的日期开始。此位置原是已取消的第一时辰经（Prima）。')
</script>

<template>
  <section class="mr" :class="`is-${display}`">
    <MartyrologyNotice />
    <h3 class="mr-title" lang="la">
      Martyrologium<span v-if="display !== 'latin'" lang="zh-CN"> · 圣人录</span>
    </h3>
    <p class="mr-position no-print" lang="zh-CN">
      {{ position }}
    </p>

    <div class="mr-region no-print" lang="zh-CN">
      <label v-if="rite.mode === 'normal'"><input v-model="common" type="checkbox"> 共同诵读（有司铎、执事或平信徒主持、会众在场）：结尾用降福与遣散程式／“请赞美上主”；不勾选为个人诵读，祷词照念，只以“愿全能的天主降福我们……”一句降福结束</label>
      <label><input v-model="showLuna" type="checkbox"> 加月龄宣报（任选，《诵读程序》第 10 条；日期宣报之后加一句“月龄……”，只适用于 2004–2199 年）</label>
      <label v-if="showAscensionOption"><input v-model="ascensionOnSunday" type="checkbox"> 本地区升天节移到主日（复活后第七主日）；不选则在复活后第 40 日（周四）</label>
      <label v-if="showCorpusOption"><input v-model="corpusChristiOnSunday" type="checkbox"> 本地区圣体圣血节移到主日（圣三主日后的主日）；不选则在圣三主日后的周四</label>
    </div>

    <p v-if="error" class="mr-status is-error" role="alert" lang="zh-CN">
      {{ error }}
    </p>
    <p v-else-if="!frame || !month" class="mr-status" role="status" lang="zh-CN">
      正在加载圣人录……
    </p>

    <p v-else-if="rite.mode === 'excluded'" class="mr-status is-error" lang="zh-CN">
      圣周星期四、主受难日（圣周星期五）及圣周六，殉道圣人录之诵读一律省略，当日不诵读（《诵读程序》第 8 条：<span lang="la">lectio Martyrologii omnino excludatur</span>）。
    </p>

    <template v-else>
      <!-- 移动庆节先于赞辞宣报；复活主日当天是复活纪念（程序第 7 条） -->
      <template v-if="movable">
        <MrTitle :la="movable.title.la" :zh="movable.title.zh" :display="display" />
        <MrPair :la="movableSpoken.la" :zh="movableSpoken.zh" :display="display" />
        <MrPair v-if="movableRubric.la.length" :la="movableRubric.la" :zh="movableRubric.zh" :display="display" rubric />
        <MrPair v-if="movable.note" :la="[movable.note.la]" :zh="[movable.note.zh]" :display="display" rubric />
      </template>

      <MrTitle la="DIEI ENUNTIATIO" zh="日期宣报" :display="display" />
      <MrPair :la="dateLa" :zh="dateZh" :display="display" />
      <MrPair v-if="lunaLines" :la="lunaLines.la" :zh="lunaLines.zh" :display="display" />
      <p v-if="lunaOutOfRange" class="mr-rubric no-print" lang="zh-CN">
        书里的月龄表只适用于 {{ LUNA_FIRST_YEAR }}–{{ LUNA_LAST_YEAR }} 年，这一年没有月龄宣报。
      </p>
      <p v-if="lunaError" class="mr-status is-error" role="alert" lang="zh-CN">
        {{ lunaError }}
      </p>
      <p v-if="rite.christmasProclamation" class="mr-rubric" lang="zh-CN">
        圣诞前夕：宣报十二月二十五日之后，应以特别方式隆重宣报圣诞宣报词（《诵读程序》第 9 条）；下面第 1 至 3 条即宣报词的文字。
      </p>

      <template v-if="rite.mode === 'normal'">
        <MrTitle la="ELOGIA" zh="赞辞" :display="display" />
        <p v-if="hasStar" class="mr-rubric" lang="zh-CN">
          编号带星号（*）的圣人或真福，只在获准敬礼的教区或修会团体中诵读（《诵读程序》第 11 条；星号的含义见总论第 29 条）。
        </p>
        <MrPair
          v-for="(row, index) in entryRows"
          :key="row.n"
          :la="row.la"
          :zh="row.zh"
          :display="display"
          :zh-missing="!day?.zh && index === 0"
        />
        <details v-if="day?.zh?.notes && display !== 'latin'" class="mr-notes no-print" lang="zh-CN">
          <summary>校注（仅供阅读，诵念时不念）</summary>
          <div class="mr-notes-body">
            {{ day.zh.notes }}
          </div>
        </details>

        <!-- 诵读以这一领一答结束（程序第 1、6 条）。拉丁 versiculus（程序第 6 条），即《日课礼仪总论》里的 versus，中文统一称“短句” -->
        <MrTitle la="VERSICULUS" zh="短句" :display="display" />
        <MrPair :la="responsory.la" :zh="responsory.zh" :display="display" />

        <!-- 小时辰之后：末尾加“请赞美上主”及惯常应答，或降福程式（程序第 6 条） -->
        <template v-if="form === 'minor' && !common">
          <!-- 个人诵读：小时辰的“请赞美上主”只在共同举行时加（时辰礼仪里写明 saltem in celebratione communi），个人诵读到短句即止 -->
          <p class="mr-rubric no-print" lang="zh-CN">
            个人诵读：不加“请赞美上主”与遣散，只以降福一句结束。共同举行时才加（请在上方勾选“共同诵读”）。
          </p>
          <MrTitle la="BENEDICTIO" zh="降福" :display="display" />
          <MrPair :la="soloBlessing.la" :zh="soloBlessing.zh" :display="display" />
        </template>
        <template v-else-if="form === 'minor'">
          <MrTitle la="DIMISSIO" zh="遣散" :display="display" />
          <label class="mr-choice no-print" lang="zh-CN">
            <span>结尾</span>
            <select v-model="closing">
              <option value="benedicamus">请赞美上主 / 感谢天主</option>
              <option value="blessing">降福与遣散程式（第 4 条）</option>
            </select>
          </label>
          <MrPair v-if="closing === 'benedicamus'" :la="BENEDICAMUS.la" :zh="BENEDICAMUS.zh" :display="display" />
          <MrPair v-else :la="blessing.la" :zh="blessing.zh" :display="display" />
        </template>

        <!-- 晨祷之后或单独诵读：可选短读经、祷词，然后降福与遣散（程序第 2–4、14–16 条） -->
        <template v-else>
          <MrTitle la="LECTIO BREVIS" zh="短读经（可选）" :display="display" />
          <label class="mr-choice no-print" lang="zh-CN">
            <span>选择</span>
            <select v-model.number="readingN">
              <option :value="0">不念短读经</option>
              <optgroup v-for="group in readingGroups" :key="group.label" :label="group.label">
                <option v-for="item in group.items" :key="item.n" :value="item.n">
                  {{ item.n }}. {{ item.title.zh }}{{ item.variants.length > 1 ? `（${item.variants.length} 式）` : '' }}
                </option>
              </optgroup>
            </select>
          </label>
          <template v-if="reading">
            <template v-for="(variant, k) in reading.variants" :key="k">
              <p v-if="k > 0" class="mr-or" lang="zh-CN">
                或
              </p>
              <MrPair :la="[`${variant.cit.la}`]" :zh="[`${variant.cit.zh}`]" :display="display" rubric />
              <MrPair :la="[variant.la]" :zh="[variant.zh]" :display="display" />
            </template>
            <MrPair :la="acclamation.la" :zh="acclamation.zh" :display="display" />
          </template>

          <MrTitle la="ORATIO" zh="祷词" :display="display" />
          <label class="mr-choice no-print" lang="zh-CN">
            <span>选择</span>
            <select v-model.number="prayerN">
              <option :value="0">开场程式：圣母玛利亚及诸圣人……</option>
              <option v-for="item in frame.prayers.items" :key="item.n" :value="item.n">
                第 {{ item.n }} 式
              </option>
            </select>
          </label>
          <MrPair
            v-if="prayerN === 0"
            :la="[frame.prayers.head.la[1]]"
            :zh="[frame.prayers.head.zh.slice(1, -1).join('')]"
            :display="display"
          />
          <MrPair v-else-if="prayer" :la="prayer.la" :zh="prayer.zh" :display="display" />
          <MrPair :la="['R. Amen.']" :zh="['应：阿们。']" :display="display" />

          <template v-if="common">
            <MrTitle la="BENEDICTIO ET DIMISSIO" zh="降福与遣散" :display="display" />
            <MrPair :la="blessing.la" :zh="blessing.zh" :display="display" />
          </template>
          <!-- 个人诵读：与时辰个人诵念时一样，祷词照念，只把对会众的遣散（第 4 条）换成降福一句 -->
          <template v-else>
            <MrTitle la="BENEDICTIO" zh="降福" :display="display" />
            <MrPair :la="soloBlessing.la" :zh="soloBlessing.zh" :display="display" />
          </template>
        </template>
      </template>
    </template>
  </section>
</template>

<style scoped>
.mr-region {
  margin: 0.4rem 0 0.8rem;
  color: var(--va-c-text-light);
  font-family: var(--va-font-sans, system-ui, sans-serif);
  font-size: 0.85rem;
}

.mr-region label {
  display: block;
  margin: 0.3rem 0;
}

.mr {
  margin-top: 2.2rem;
  padding-top: 0.6rem;
  border-top: 2px solid var(--va-c-divider);
}

.mr-title {
  margin: 1rem 0 0.2rem;
  color: var(--lh-heading, #6d3530);
  font-size: 1.25rem;
  text-align: center;
}

.mr-position {
  margin: 0.2rem 0 1rem;
  color: var(--va-c-text-light);
  font-family: var(--va-font-sans, system-ui, sans-serif);
  font-size: 0.82rem;
  line-height: 1.6;
  text-align: center;
}

.mr-sub {
  margin: 1.6rem 0 0.4rem;
  color: var(--lh-red, #b3261e);
  font-size: 0.95rem;
  font-variant: small-caps;
  letter-spacing: 0.05em;
}

.mr-status,
.mr-rubric {
  margin: 0.6rem 0;
  padding: 0.5rem 0.75rem;
  border-left: 3px solid var(--va-c-primary, #3b82f6);
  font-family: var(--va-font-sans, system-ui, sans-serif);
  font-size: 0.88rem;
  line-height: 1.6;
}

.mr-status.is-error,
.mr-rubric {
  border-color: var(--lh-red, #b3261e);
  background: color-mix(in srgb, var(--lh-red, #b3261e) 6%, var(--va-c-bg));
}

.mr-or {
  margin: 0.8rem 0 0.2rem;
  color: var(--lh-red, #b3261e);
  font-style: italic;
}

.mr-choice {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem 0.6rem;
  align-items: center;
  margin: 0.6rem 0;
  padding: 0.45rem 0.7rem;
  border: 1px solid var(--va-c-divider);
  border-radius: 4px;
  background: color-mix(in srgb, var(--lh-red, #b3261e) 5%, var(--va-c-bg));
  color: var(--va-c-text-light);
  font-family: var(--va-font-sans, system-ui, sans-serif);
  font-size: 0.82rem;
}

.mr-choice select {
  min-height: 2.1rem;
  max-width: 100%;
  border: 1px solid var(--va-c-divider);
  border-radius: 4px;
  background: var(--va-c-bg);
  color: var(--va-c-text);
  font: inherit;
}

.mr-notes {
  margin: 0.8rem 0;
  color: var(--va-c-text-light);
  font-family: var(--va-font-sans, system-ui, sans-serif);
  font-size: 0.85rem;
}

.mr-notes summary {
  cursor: pointer;
  font-weight: 700;
}

.mr-notes-body {
  margin-top: 0.5rem;
  line-height: 1.7;
  white-space: pre-wrap;
}

@media print {
  .no-print { display: none !important; }
}
</style>
