// 平日三次祈祷（Weekday Shacharit / Minchah / Maariv）的逐叶规则表。只在构建脚本里用。
//
// 原则（用户 2026-12-15 决定 D13–D17）：
//  - 默认照《Siddur Ashkenaz》（Metsudah）书中的次序，整叶整段都显示。
//  - 任何“今天不念这一段”的例外都要有来源：书里该处的礼规说明（rubric），或 Sefaria 上可引用的律法出处。
//    来源写在每条规则的 src 里，用 Sefaria 的写法、段号从 1 数（与网页上 Sefaria 的段号一致）。
//  - 没有来源的规则不实现，在原处显示占位行（ph），注明规则编号（docs/siddur-phase2-plan.md）。
//
// 每条规则是 (ctx) => 结果。ctx 由 build-prayers.mjs 用 @hebcal/core 算好（见那里的 context()）：
//   dow 星期几（0=星期日）；tachanun 当次祈祷念不念 Tachanun；torah 当天早祷读不读托拉；
//   season 'dew' | 'rain'；tal 'bracha' | 'tal' | 'pending'；omer 0 或 1–49；
//   motzeiShabbat 星期六晚上；festivalWeek 下一周的平日里有节日（Yom Tov）；
//   elulSeason 以禄月 1 日至住棚节第八日之间；erevPesach；purimKatan。
// 结果：null 或省略 = 整叶照常显示；否则是下列字段的组合：
//   skip: '原因'                  整叶不显示（页面上在原位置写一行“省略”及原因）
//   segs: [i, …]                  只显示这些段（从 0 数）；其余段计入“省略 N 段”并写原因 why
//   why: '原因'                   segs 的省略原因
//   ph: { at, rule, zh }          在第 at 段的位置显示占位行（at 为 null 表示整叶只显示占位行）
//   minyan: true | [i, …]         通常需十人会众的段落，默认收起（D6）
//   notes: [{ zh, src }]          习俗不同处的说明（D13）

const SA = 'Siddur Ashkenaz, Weekday'
const sh = (path, n) => `${SA}, Shacharit, ${path} ${n}`
const mi = (path, n) => `${SA}, Minchah, ${path} ${n}`
const ma = (path, n) => `${SA}, Maariv, ${path} ${n}`

const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i)
const without = (n, drop) => range(0, n - 1).filter(i => !drop.includes(i))

// ---- 共用的省略原因（中文，页面上直接显示） ----
const TEN_DAYS = '只在悔罪十日念'
const FAST = '只在斋日念'
const RC_CHM = '只在月朔与中间节日念'
const CHANUKAH_PURIM = '只在光明节与普珥节念'
const TISHA_BAV = '只在阿布月九日念'

// 来源（书中礼规说明），供 docs 与页面引用
export const SOURCES = {
  minyan: sh('Blessings of the Shema, Barchu', 1),
  noTachanunSh: sh('Amidah, Concluding Passage', 5),
  noTachanunMi: mi('Amida, Concluding Passage', 5),
  monThuSh: sh('Post Amidah, Avinu Malkenu', 54),
  longVehuRachum: sh('Post Amidah, Tachanun, For Monday and Thursday', 1),
  noTorah: sh('Post Amidah, Tachanun, Half Kaddish', 7),
  torahDays: sh('Torah Reading, Returning Sefer to Aron, Yehalelu', 1),
  elErech: sh('Torah Reading, Removing the Torah from Ark, El Erech Appayim', 1),
  yehiRatzon: sh('Torah Reading, Reading from Sefer, Raising the Torah', 4),
  mizmorLetoda: sh('Pesukei Dezimra, Mizmor Letoda', 1),
  avinuMalkenu: sh('Post Amidah, Avinu Malkenu', 1),
  psalm130: sh('Pesukei Dezimra, Psalm 130', 1),
  barchiNafshi: sh('Concluding Prayers, Barchi Nafshi', 1),
  ledavid: sh('Concluding Prayers, LeDavid', 1),
  dewRain: sh('Amidah, Divine Might', '2, 4'),
  talUmatar: sh('Amidah, Prosperity', '2, 4'),
  birkatKohanimMi: mi('Amida, Birkat Kohanim', 1),
  maarivKaddish: ma('Kaddish Shalem', 1),
  omer: ma('Sefirat HaOmer', 1),
}

// ---- Amidah 里各次祈祷相同的条件段（三次祈祷叶节点内的段号不同，分别列出） ----
// 降雨句 / 露水句：段 1–2 露水（夏），段 3–5 降雨（冬，含漏念说明）。依据该叶第 2、4 段礼规。
function divineMight(n, ten) {
  return c => ({
    segs: without(n, [...(c.season === 'dew' ? [3, 4, 5] : [1, 2]), ...ten]),
    why: `${c.season === 'dew' ? '降雨句只在冬季念' : '露水句只在夏季念'}；“Who is like You”${TEN_DAYS}`,
  })
}

// v'ten tal umatar：段 1–2 “blessing”，段 3–4 “dew and rain”，漏念说明段 last 随后者。
// 公历闰年那条说明在 2027 年有两种读法（规则 S1-16，待确认），落在两种读法之间的日子显示占位。
function prosperity(n, bracha, tal, forgot) {
  return (c) => {
    if (c.tal === 'pending') {
      return {
        segs: without(n, [...bracha, ...tal, ...forgot]),
        why: '两种说法之一，见占位行',
        ph: { at: bracha[0], rule: 'S1-16', zh: '今天该念“blessing”还是“dew and rain for a blessing”取决于书中“on a civil leap year, December 5”的理解，尚未确认，这里暂不显示这两行。' },
      }
    }
    return {
      segs: without(n, c.tal === 'tal' ? bracha : [...tal, ...forgot]),
      why: c.tal === 'tal' ? '“blessing”只在夏季念' : '“dew and rain”只在冬季念',
    }
  }
}

const omitWhy = (segs, why) => () => ({ segs, why })

// Tachanun：ctx.tachanun 为 true / false / { rule, zh }（待确认，见 build-prayers.mjs）
const NO_T = '今天不念 Tachanun'
const PENDING_T = '今天念不念 Tachanun 尚未确认，见上方占位行'
const tState = c => (c.tachanun === true ? 'yes' : c.tachanun === false ? 'no' : 'pending')
// Tachanun 段落的第一叶：待确认时整段换成一行占位
const tFirst = c => ({ yes: null, no: { skip: NO_T }, pending: { ph: { at: null, ...c.tachanun } } })[tState(c)]
// 其余各叶：念 Tachanun 时按 yes() 处理
const tInner = (c, yes = () => null) => (tState(c) === 'yes' ? yes() : { skip: tState(c) === 'no' ? NO_T : PENDING_T })
const S1_17 = { ph: { at: null, rule: 'S1-17', zh: '书中礼规的字面意思是这一段只在星期一、星期四念，与通常做法不同，尚未确认，这里暂不显示。' } }

// ---- 早祷 Shacharit（106 个叶节点；84、87、100–103 不收进文本文件，见 HIDDEN） ----
export const SHACHARIT = {
  // 20 Order of the Temple Service：段 3–4 月朔加念
  20: omitWhy(without(5, [3, 4]), '只在月朔念'),
  23: () => ({ minyan: true }),
  25: () => ({ minyan: true }),
  // 28 Mizmor Letoda：赎罪日前夕、逾越节前夕、逾越节中间节日不念（该叶第 1 段礼规）
  28: c => (c.erevPesach ? { skip: '逾越节前夕不念（本叶礼规）' } : null),
  41: () => ({ skip: `诗篇 130 ${TEN_DAYS}` }),
  42: () => ({ minyan: true }),
  43: () => ({ minyan: true }),
  48: omitWhy(without(6, [3, 4]), TEN_DAYS),
  49: divineMight(11, [7, 8]),
  50: omitWhy(without(4, [2, 3]), TEN_DAYS),
  51: () => ({ minyan: true }),
  55: omitWhy(without(2, [1]), FAST),
  57: prosperity(7, [1, 2], [3, 4], [6]),
  59: omitWhy(without(4, [2, 3]), TEN_DAYS),
  65: omitWhy(without(5, [1, 2, 3]), RC_CHM),
  66: omitWhy(without(12, [4, 5, 6, 7, 9, 10]), `${CHANUKAH_PURIM}；${TEN_DAYS}`),
  68: omitWhy(without(4, [1, 2]), TEN_DAYS),
  // Tachanun：不念的日子，领诵者接念 Half Kaddish（第 69 叶第 5 段礼规），即跳过 70–75
  70: tFirst,
  // 71 Avinu Malkenu 只在悔罪十日与斋日念；但最后一段（第 54 段）是 Tachanun 的礼规，念 Tachanun 的日子保留
  71: c => tInner(c, () => ({ segs: [53], why: `Avinu Malkenu ${TEN_DAYS}和斋日念` })),
  72: c => tInner(c, () => (c.monThu ? null : { skip: '只在星期一、星期四念（本叶礼规）' })),
  // 73、74：第 71 叶第 54 段说“星期一、四加念以下各段，其他日子接念 Shomer Yisrael”，
  // 字面上 73、74 也只在星期一、四念，与通常做法不一致（规则 S1-17，待确认），其他日子显示占位
  73: c => tInner(c, () => (c.monThu ? null : S1_17)),
  74: c => tInner(c, () => (c.monThu ? null : S1_17)),
  75: c => tInner(c),
  76: () => ({ minyan: true }),
  // 读经部分（77–90）：只在读托拉的日子（第 76 叶第 7 段：不读托拉的日子接念 Ashrei）
  77: c => (!c.torah
    ? { skip: '今天不读托拉' }
    : c.erevPesach || c.purimKatan
      ? { skip: '逾越节前夕、小普珥节不念（本叶礼规）' }
      : c.tachanun === true ? null : { notes: [{ zh: '本叶希伯来文礼规另记：有些会众在所有不念 Tachanun 的日子都不念这一段。', src: SOURCES.elErech }] }),
  78: c => (c.torah ? null : { skip: '今天不读托拉' }),
  79: c => (c.torah ? null : { skip: '今天不读托拉' }),
  80: c => (c.torah ? null : { skip: '今天不读托拉' }),
  81: c => (c.torah ? null : { skip: '今天不读托拉' }),
  82: c => (c.torah ? null : { skip: '今天不读托拉' }),
  83: c => (c.torah ? { reading: true } : { skip: '今天不读托拉' }),
  85: c => (c.torah ? { minyan: true } : { skip: '今天不读托拉' }),
  // 86 段 4–9：只在念 Tachanun 的星期一、四（本叶第 4 段礼规）
  86: c => (!c.torah
    ? { skip: '今天不读托拉' }
    : { yes: null, no: { segs: [0, 1, 2], why: '只在念 Tachanun 的星期一、星期四念' }, pending: { segs: [0, 1, 2], why: '见占位行', ph: { at: 3, ...c.tachanun } } }[tState(c)]),
  88: c => (c.torah ? null : { skip: '今天不读托拉' }),
  89: c => (c.torah ? null : { skip: '今天不读托拉' }),
  90: c => (c.torah ? null : { skip: '今天不读托拉' }),
  // 92 Lamenatze'ach：书里只说安息日、节日不念；不念 Tachanun 的平日是否省略没有来源（S1-07，待确认）
  92: c => (c.tachanun === true ? null : { ph: { at: null, rule: 'S1-07', zh: '不念 Tachanun 的日子是否念这一篇，书中没有说明，尚未确认，这里暂不显示。' } }),
  94: () => ({ minyan: true }),
  96: () => ({ minyan: true }),
  // 97 Song of the Day：第 1 段说明，之后每天 3 段（标签、引言、诗篇），只取当天
  97: c => ({ segs: [0, 1 + 3 * c.dow, 2 + 3 * c.dow, 3 + 3 * c.dow], why: '其他日子的诗篇' }),
  98: () => ({ skip: '诗篇 104 在月朔念（本叶礼规）' }),
  99: c => (c.elulSeason ? null : { skip: '只在以禄月 1 日至住棚节第八日念（本叶礼规）' }),
}

// ---- 午祷 Minchah（30 个叶节点） ----
export const MINCHAH = {
  1: () => ({ minyan: [1, 2, 3, 4, 5, 6] }),
  2: omitWhy(without(7, [4, 5]), TEN_DAYS),
  3: divineMight(11, [7, 8]),
  4: omitWhy(without(4, [2, 3]), TEN_DAYS),
  5: () => ({ minyan: true }),
  9: omitWhy(without(2, [1]), FAST),
  11: prosperity(7, [1, 2], [3, 4], [6]),
  13: omitWhy(without(4, [2, 3]), TEN_DAYS),
  16: omitWhy(without(4, [1, 2]), TISHA_BAV),
  18: omitWhy(without(4, [1, 2]), FAST),
  19: omitWhy(without(5, [1, 2, 3]), RC_CHM),
  20: omitWhy(without(12, [4, 5, 6, 7, 9, 10]), `${CHANUKAH_PURIM}；${TEN_DAYS}`),
  21: () => ({ skip: '午祷的祭司祝福只在斋日念（本叶礼规）' }),
  22: omitWhy(without(5, [2, 3]), TEN_DAYS),
  // 不念 Tachanun 的日子跳过 24–27（第 23 叶第 5 段礼规）
  24: tFirst,
  25: c => tInner(c, () => ({ skip: `Avinu Malkenu ${TEN_DAYS}和斋日念` })),
  26: c => tInner(c),
  27: c => tInner(c),
  28: () => ({ minyan: true }),
  30: () => ({ minyan: true }),
}

// ---- 晚祷 Maariv（38 个叶节点；38 不收进文本文件，见 HIDDEN） ----
export const MAARIV = {
  2: () => ({ minyan: true }),
  9: () => ({ minyan: true }),
  10: omitWhy(without(6, [3, 4]), TEN_DAYS),
  11: divineMight(10, [7, 8]),
  12: omitWhy(without(5, [3, 4]), TEN_DAYS),
  // 13 Knowledge 第 2 段 Atah Chonantanu（英文在括号里），书中没有说明何时念（S3-03，待确认）
  13: () => ({ segs: [0, 2], why: '见占位行', ph: { at: 1, rule: 'S3-03', zh: '括号里的 Atah Chonantanu 何时念，书中没有说明，尚未确认，这里暂不显示。' } }),
  18: prosperity(5, [1], [2], [4]),
  20: omitWhy(without(4, [2, 3]), TEN_DAYS),
  26: omitWhy(without(4, [1, 2]), RC_CHM),
  27: omitWhy(without(10, [2, 3, 4, 5, 7, 8]), `${CHANUKAH_PURIM}；${TEN_DAYS}`),
  28: omitWhy(without(4, [1, 2]), TEN_DAYS),
  // 30：平日晚上整篇 Kaddish；星期六晚上只念到 Half Kaddish（段 1–6），接 Viyehi Noam；
  // 下一周的平日有节日时仍念整篇、不念 Viyehi Noam（本叶第 1 段礼规）
  30: c => (c.motzeiShabbat && !c.festivalWeek
    ? { segs: [0, 1, 2, 3, 4, 5], why: '星期六晚上只念 Half Kaddish（本叶礼规）', minyan: [1, 2, 3, 4, 5] }
    : { minyan: [1, 2, 3, 4, 5, 6, 7, 8] }),
  31: c => (!c.motzeiShabbat ? { skip: '只在星期六晚上念' } : c.festivalWeek ? { skip: '下一周的平日有节日，不念（第 30 叶礼规）' } : null),
  32: c => (c.motzeiShabbat ? null : { skip: '只在星期六晚上念' }),
  // 33 数俄梅珥：第 6–54 段是第 1–49 天，只取当晚那一段
  33: c => (c.omer ? { segs: [0, 1, 2, 3, 4, 4 + c.omer, ...range(54, 64)], why: '其他日子的计数' } : { skip: '只在逾越节第二晚至七七节前一晚数俄梅珥' }),
  35: () => ({ minyan: true }),
  36: c => (c.elulSeason ? null : { skip: '只在以禄月 1 日至住棚节第八日念（第 36 叶礼规）' }),
  37: () => ({ ph: { at: null, rule: 'S3-05', zh: '祝月（Birkat HaLevana）在哪些晚上念，书中只写“新月出现七天之后”，尚未确认完整规则，这里暂不显示。' } }),
}

// 第一版不收的叶节点（用户决定）
export const HIDDEN = {
  Shacharit: { 84: 'D7', 87: 'D7', 100: 'D5', 101: 'D5', 102: 'D5', 103: 'D5' },
  Minchah: {},
  Maariv: { 38: 'D9' },
}

export const RULES = { Shacharit: SHACHARIT, Minchah: MINCHAH, Maariv: MAARIV }
