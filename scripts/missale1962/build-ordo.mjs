// 1962 弥撒规程（弥撒常规）双栏对照（/missale-1962/）离线构建脚本。
// 输入：Divinum Officium 1962 拉丁弥撒常规（missa/Latin/Ordo/*.txt）
//       + resources/missale1962/{ordo-zh-1948,common-prayers-zh,anchor-map}.json
// 输出：public/data/missale1962/ordo.json
// 用法：node scripts/missale1962/build-ordo.mjs [--do-root=<DO Ordo 目录>]
// 只能是 .mjs（Cloudflare Node 22.16 构建链不可 import .ts）。
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const argRoot = process.argv.find(a => a.startsWith('--do-root='))?.slice('--do-root='.length)
const DO_ROOT = argRoot || process.env.DO_ORDO_ROOT || 'Q:\\GithubSRC\\divinum-officium\\web\\www\\missa\\Latin\\Ordo'
const OUT = join(ROOT, 'public/data/missale1962/ordo.json')

const OpenCC = await import(pathToFileURL(join(ROOT, 'node_modules/opencc-js/dist/esm/full.js')).href)
const t2s = OpenCC.Converter({ from: 't', to: 'cn' })

const readDo = (name) => {
  const path = join(DO_ROOT, name)
  if (!existsSync(path))
    throw new Error(`缺少 DO 文件：${path}`)
  return readFileSync(path, 'utf8').replace(/\r\n?/g, '\n').split('\n')
}
const readJson = rel => JSON.parse(readFileSync(join(ROOT, rel), 'utf8'))

const files = Object.fromEntries(['Ordo', 'Communio', 'Prayers', 'Ante', 'Post', 'Prefationes'].map(n => [`${n}.txt`, readDo(`${n}.txt`)]))
const zhOrdo = readJson('resources/missale1962/ordo-zh-1948.json')
const commonZh = readJson('resources/missale1962/common-prayers-zh.json')
const anchorMap = readJson('resources/missale1962/anchor-map.json')

// ───────────────────────── 拉丁清洗 ─────────────────────────

/** 条件标记 → when。D=亡者弥撒，S=大礼（奉香），R=低礼，n 前缀=否。 */
const COND = {
  D: { requiem: true },
  nD: { requiem: false },
  S: { incense: true },
  R: { lowMass: true },
  SnD: { incense: true, requiem: false },
  RnD: { lowMass: true, requiem: false },
}
/** 钩子型条件：只有这些改变显示；其余（GloriaM、Credo、Introibo、placeattibi、CheckUltimaEv）由节点级 when 或恒显示处理。 */
const HOOK_COND = {
  CheckQuiDixisti: { requiem: false },
  CheckPax: { requiem: false },
  CheckBlessing: { requiem: false },
}
const IGNORED_HOOK_COND = new Set(['GloriaM', 'Credo', 'Introibo', 'placeattibi', 'CheckUltimaEv'])
/** 整行钩子 → 专有经文插槽 */
const SLOT_HOOK = {
  introitus: 'Introitus',
  collect: 'Oratio',
  lectio: 'Lectio',
  graduale: 'Graduale',
  evangelium: 'Evangelium',
  offertorium: 'Offertorium',
  secreta: 'Secreta',
  prefatio: 'Prefatio',
  communicantes: 'Communicantes',
  hancigitur: 'HancIgitur',
  communio: 'Communio',
  postcommunio: 'Postcommunio',
}
const SKIP_HOOK = new Set(['Vidiaquam', 'AgnusHook', 'Communio_Populi'])
/** DO 脚本里的显式修正：Ordo.txt 的 *D 规则文字说明亡者弥撒略去圣咏 42（行号为 1 起）。 */
const WHEN_OVERRIDES = [
  { file: 'Ordo.txt', from: 14, to: 26, when: { requiem: false } },
  // *SnD 块（103–117）被拆成 inc-02（103–110）与 j10（111–116）：后半仍只属于大礼
  { file: 'Ordo.txt', from: 111, to: 116, when: { incense: true, requiem: false } },
]
const SPEAKER = {
  V: ['verse', '℣.'], S: ['verse', 'S.'], D: ['verse', 'D.'], Ant: ['verse', 'Ant.'], Ps: ['verse', 'Ps.'],
  R: ['response', '℟.'], M: ['response', 'M.'], O: ['response', 'O.'],
}

const mergeWhen = (...items) => {
  const merged = Object.assign({}, ...items.filter(Boolean))
  return Object.keys(merged).length ? merged : undefined
}

/** 去掉 DO 内部记号：wait、N.p/N.b、+ 十字、行尾下划线 */
function tidy(s) {
  return s
    .replace(/\bwait\d+\b/g, '')
    .replace(/\bN\.[pb]\b/g, 'N.')
    .replace(/\s*\+{1,2}\s*/g, ' ✠ ')
    .replace(/\t+/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .replace(/\s+([,.;:!?])/g, '$1')
    .replace(/[\s_]+$/g, '')
    .trim()
}

/** 括号与 /:…:/ 都是行内礼规。返回 [{text, rubric?}] */
function splitInline(raw) {
  const parts = []
  let last = 0
  const re = /\(([^()]*)\)|\/:(.*?):\//g
  for (let m = re.exec(raw); m; m = re.exec(raw)) {
    if (m.index > last)
      parts.push({ text: tidy(raw.slice(last, m.index)) })
    parts.push({ text: tidy(m[1] ?? m[2]), rubric: true })
    last = m.index + m[0].length
  }
  if (last < raw.length)
    parts.push({ text: tidy(raw.slice(last)) })
  return parts.filter(p => p.text)
}

function makeEntry(kind, raw, extra = {}) {
  const parts = splitInline(raw)
  if (!parts.length)
    return null
  const spoken = parts.filter(p => !p.rubric)
  if (!spoken.length)
    return { kind: 'rubric', text: parts.map(p => p.text).join(' '), ...extra.when ? { when: extra.when } : {} }
  const entry = { kind, ...(extra.label ? { label: extra.label } : {}), text: tidy(spoken.map(p => p.text).join(' ')) }
  if (parts.some(p => p.rubric))
    entry.parts = parts
  if (extra.emphasis)
    entry.emphasis = true
  if (extra.when)
    entry.when = extra.when
  return entry
}

/** 取 Prayers.txt 等文件里 [名] 段的行 */
function section(fileName, name) {
  const lines = files[fileName]
  const start = lines.findIndex(l => l.trim() === `[${name}]`)
  if (start < 0)
    throw new Error(`${fileName} 缺少段 [${name}]`)
  const out = []
  for (let i = start + 1; i < lines.length && !/^\[.+\]\s*$/.test(lines[i]); i++)
    out.push(lines[i])
  return out
}

/**
 * 把一组 DO 行解析为结构化拉丁条目。
 * opts.file：用于行号覆盖；opts.firstLine：lines[0] 的 1 起行号；opts.hashRubric：把 `# 标题` 当礼规。
 */
function parseLines(lines, opts = {}) {
  const entries = []
  let cond
  const push = (entry, whenExtra) => {
    if (!entry)
      return
    const when = mergeWhen(cond, whenExtra, entry.when)
    if (when)
      entry.when = when
    else
      delete entry.when
    entries.push(entry)
  }
  lines.forEach((rawLine, index) => {
    const lineNo = (opts.firstLine ?? 1) + index
    const line = rawLine.replace(/\s+$/, '')
    if (!line.trim()) {
      cond = undefined
      return
    }
    const override = opts.file && WHEN_OVERRIDES.find(o => o.file === opts.file && lineNo >= o.from && lineNo <= o.to)?.when
    let m = /^!\*(\S*)\s*(.*)$/.exec(line)
    if (m) {
      const token = m[1]
      if (token.startsWith('&')) {
        const hook = token.slice(1)
        if (HOOK_COND[hook])
          cond = HOOK_COND[hook]
        else if (!IGNORED_HOOK_COND.has(hook))
          throw new Error(`未知钩子条件 !*${token}（行 ${lineNo}）`)
      }
      else if (COND[token]) {
        cond = COND[token]
      }
      else {
        throw new Error(`未知条件 !*${token}（行 ${lineNo}）`)
      }
      if (m[2])
        push(makeEntry('rubric', `(${m[2]})`), override)
      return
    }
    if (line.startsWith('!!!')) {
      push(makeEntry('text', line.slice(3), { emphasis: true }), override)
      return
    }
    if (line.startsWith('!!'))
      return
    if (/^!&\w+\s*$/.test(line)) {
      expandHook(line.slice(2).trim(), push, override, lineNo)
      return
    }
    if (line.startsWith('!')) {
      const text = tidy(line.slice(1))
      if (text)
        push({ kind: 'rubric', text }, override)
      return
    }
    if (line.startsWith('#')) {
      if (opts.hashRubric && !line.startsWith('##')) {
        const text = tidy(line.replace(/^#+/, ''))
        if (text)
          push({ kind: 'rubric', text }, override)
      }
      return
    }
    if (/^_+$/.test(line.trim())) {
      if (entries.length && entries.at(-1).kind !== 'sep')
        entries.push({ kind: 'sep' })
      return
    }
    if (line.startsWith('&')) {
      const hook = line.slice(1).trim()
      expandHook(hook, push, override, lineNo)
      return
    }
    m = /^(Ant|Ps|[VRSMDOvr])\.\s*(.*)$/.exec(line)
    if (m) {
      const [, who, rest] = m
      if (who === 'v' || who === 'r')
        push(makeEntry('text', rest), override)
      else
        push(makeEntry(SPEAKER[who][0], rest, { label: SPEAKER[who][1] }), override)
      return
    }
    push(makeEntry('text', line), override)
  })
  while (entries.at(-1)?.kind === 'sep')
    entries.pop()
  return entries
}

function sectionEntries(file, name, opts) {
  return parseLines(section(file, name), { file, ...opts })
}

function expandHook(hook, push, override, lineNo) {
  if (SKIP_HOOK.has(hook))
    return
  if (SLOT_HOOK[hook]) {
    const slot = SLOT_HOOK[hook]
    const entry = { kind: 'properSlot', slot }
    if (slot === 'Prefatio') {
      const common = sectionEntries('Prefationes.txt', 'Communis').filter(e => !(e.kind === 'rubric' && e.text === 'Communis'))
      const dead = sectionEntries('Prefationes.txt', 'Defunctorum').filter(e => !(e.kind === 'rubric' && e.text === 'Defunctorum'))
      entry.fallback = [
        ...common.map(e => ({ ...e, when: mergeWhen(e.when, { requiem: false }) })),
        ...dead.map(e => ({ ...e, when: mergeWhen(e.when, { requiem: true }) })),
      ]
      entry.fallbackLabel = 'Præfatio Communis（亡者弥撒：Præfatio de Defunctis）'
    }
    if (slot === 'Communicantes') {
      entry.fallback = [{
        kind: 'text',
        text: 'Communicántes, et memóriam venerántes, in primis gloriósæ semper Vírginis Maríæ, Genetrícis Dei et Dómini nostri Jesu Christi: sed et beáti Joseph, ejúsdem Vírginis Sponsi,',
      }]
      entry.fallbackLabel = 'Communicántes（常用式；圣诞、主显、复活、升天、圣神降临各有专有插句）'
    }
    push(entry, override)
    return
  }
  if (hook === 'Gloria') {
    for (const e of sectionEntries('Prayers.txt', 'Gloria'))
      push(e, override)
    return
  }
  if (hook === 'DominusVobiscum') {
    for (const e of sectionEntries('Prayers.txt', 'Dominus vobiscum'))
      push(e, override)
    return
  }
  if (hook === 'Ultimaev') {
    for (const e of sectionEntries('Prayers.txt', 'Ultima Evangelium'))
      push(e, override)
    return
  }
  if (hook === 'itemissaest') {
    push({ kind: 'verse', label: '℣.', text: 'Ite, Missa est.' }, mergeWhen(override, { requiem: false, gloria: true }))
    push({ kind: 'response', label: '℟.', text: 'Deo grátias.' }, mergeWhen(override, { requiem: false, gloria: true }))
    push({ kind: 'verse', label: '℣.', text: 'Benedicámus Dómino.' }, mergeWhen(override, { requiem: false, gloria: false }))
    push({ kind: 'response', label: '℟.', text: 'Deo grátias.' }, mergeWhen(override, { requiem: false, gloria: false }))
    push({ kind: 'verse', label: '℣.', text: 'Requiéscant in pace.' }, mergeWhen(override, { requiem: true }))
    push({ kind: 'response', label: '℟.', text: 'Amen.' }, mergeWhen(override, { requiem: true }))
    return
  }
  throw new Error(`未处理的钩子 &${hook}（行 ${lineNo}）`)
}

/** 教友领圣体（Communio.txt 非空行 1 起编号）。 */
const COMMUNIO_PARTS = { confiteor: [1, 7], 'ecce-agnus': [8, 13], 'corpus-domini': [14, 16] }
function communioPart(part) {
  const range = COMMUNIO_PARTS[part]
  if (!range)
    throw new Error(`未知 Communio 部分：${part}`)
  const lines = files['Communio.txt'].filter(l => l.trim())
  if (lines.length !== 16)
    throw new Error(`Communio.txt 非空行应为 16，实为 ${lines.length}；请更新 COMMUNIO_PARTS`)
  return parseLines(lines.slice(range[0] - 1, range[1]), { file: 'Communio.txt' })
}

function asperges() {
  const asp = sectionEntries('Prayers.txt', 'Asperges me').map(e => ({ ...e, when: mergeWhen(e.when, { paschal: false }) }))
  const vidi = sectionEntries('Prayers.txt', 'Vidi aquam').map(e => ({ ...e, when: mergeWhen(e.when, { paschal: true }) }))
  const trimHeading = list => list.filter(e => !(e.kind === 'rubric' && /^(Asperges me|Vidi aquam)$/.test(e.text)))
  return [...trimHeading(asp), { kind: 'sep', when: { paschal: true } }, ...trimHeading(vidi)]
}

function latinFor(anchor) {
  const d = anchor.do
  if (!d)
    return { la: [] }
  if (d.file === 'Ordo.txt' && d.startLine) {
    const slice = files['Ordo.txt'].slice(d.startLine - 1, d.endLine)
    return { la: parseLines(slice, { file: 'Ordo.txt', firstLine: d.startLine }) }
  }
  if (d.file === 'Communio.txt')
    return { la: communioPart(d.part) }
  if (d.file === 'Prayers.txt' && d.section === 'Asperges')
    return { la: asperges() }
  if (anchor.id === 'pre-vesting')
    return { la: parseLines(files['Ante.txt'], { file: 'Ante.txt', hashRubric: true }), laNote: '以下为司铎穿祭衣时所念经文；右栏是教友在此时的善愿，二者并不对应。' }
  if (anchor.id === 'thanksgiving')
    return { la: parseLines(files['Post.txt'], { file: 'Post.txt', hashRubric: true }), laOptional: true, laSummary: '司铎弥撒后谢恩诵' }
  if (d.mode === 'optional-summary')
    return { la: [], laNote: '无对应拉丁。' }
  return { la: [] }
}

// ───────────────────────── 中文与简体 ─────────────────────────

const NUM = { 一: 1, 二: 2, 三: 3, 四: 4, 五: 5 }
/** repeat（三遍、二遍、三遍、三拊心）→ 明文展开：prayer 重复成多行，ref 记 times；拊心写成行内礼规。 */
function expandRepeats(zh) {
  for (const block of zh.blocks) {
    if (!block.repeat)
      continue
    const count = NUM[/([一二三四五])遍/.exec(block.repeat)?.[1]] ?? 1
    const strike = block.repeat.includes('拊心')
    if (block.type === 'ref') {
      if (count > 1)
        block.times = count
    }
    else if (block.text) {
      const line = strike ? `${block.text}（拊心）` : block.text
      block.text = Array.from({ length: count }, () => line).join('\n')
    }
    delete block.repeat
  }
  return zh
}

const HANS_KEYS = new Set(['title', 'text', 'label', 'rubric', 'note', 'v', 'r', 'repeat', 'laSummary', 'altTitle', 'source', 'titleZh', 'labelZh', 'rubricDiff1962'])
function addHans(node) {
  if (Array.isArray(node)) {
    node.forEach(addHans)
    return node
  }
  if (node && typeof node === 'object') {
    for (const key of Object.keys(node)) {
      const value = node[key]
      if (HANS_KEYS.has(key) && typeof value === 'string') {
        const hans = t2s(value)
        if (hans !== value)
          node[`${key}S`] = hans
      }
      else if (value && typeof value === 'object') {
        addHans(value)
      }
    }
  }
  return node
}

// ───────────────────────── 装配 ─────────────────────────

const sections = []
const anchors = []
const usedSteps = new Set()

for (const sec of anchorMap.sections) {
  sections.push({ id: sec.id, titleZh: sec.titleZh, titleLa: sec.titleLa, anchorIds: sec.anchors.map(a => a.id) })
  for (const a of sec.anchors) {
    const step = zhOrdo.steps[a.zhStepId]
    if (!step)
      throw new Error(`中文节点缺失：${a.zhStepId}`)
    usedSteps.add(a.zhStepId)
    const { section: _s, ...zh } = expandRepeats(structuredClone(step))
    const latin = latinFor(a)
    anchors.push({
      id: a.id,
      section: sec.id,
      labelZh: a.labelZh,
      labelLa: a.labelLa,
      ...(a.when ? { when: a.when } : {}),
      ...(a.properSlot ? { properSlot: a.properSlot } : {}),
      ...(a.rubricDiff1962 ? { rubricDiff1962: a.rubricDiff1962 } : {}),
      ...(a.do?.file === 'Ordo.txt' && a.do.startLine ? { doRef: `Ordo.txt:${a.do.startLine}-${a.do.endLine}` } : a.do?.file ? { doRef: a.do.file } : {}),
      la: latin.la,
      ...(latin.laOptional ? { laOptional: true, laSummary: latin.laSummary } : {}),
      ...(latin.laNote ? { laNote: latin.laNote } : {}),
      zh,
    })
  }
}

const unused = Object.keys(zhOrdo.steps).filter(id => !usedSteps.has(id))
if (unused.length)
  throw new Error(`中文节点未被锚点表引用：${unused.join(', ')}`)

const commonPrayers = commonZh.prayers

const data = {
  meta: {
    schemaVersion: 1,
    title: '1962 弥撒规程（弥撒常规） · 拉中双栏对照（模式一）',
    latinSource: 'Divinum Officium 1962（missa/Latin/Ordo：Ordo、Communio、Prayers、Ante、Post、Prefationes）',
    zhSource: zhOrdo.source,
    commonPrayersNote: commonZh.description,
    anchorMapNote: anchorMap.description,
    forms: ['low', 'high', 'requiem'],
    extensionSlots: {
      properSlots: '专有经文（Introitus、Oratio、Lectio、Graduale、Evangelium、Offertorium、Secreta、Prefatio、Communicantes、HancIgitur、Communio、Postcommunio）：第二阶段接入 1962 当日 Proper',
      rightColumnSources: ['zhou-nian-zhan-li-jing-1948', 'beiping-shan-yu-misa-gui-shi', 'li-lei-si-1670'],
    },
    counts: { sections: sections.length, anchors: anchors.length, commonPrayers: Object.keys(commonPrayers).length },
  },
  sections,
  anchors,
  commonPrayers,
}

addHans({ sections: data.sections })
for (const a of data.anchors) {
  addHans(a.zh)
  const own = { labelZh: a.labelZh, ...(a.rubricDiff1962 ? { rubricDiff1962: a.rubricDiff1962 } : {}), ...(a.laNote ? { laNote: a.laNote } : {}) }
  addHans(own)
  for (const key of Object.keys(own)) {
    if (key.endsWith('S'))
      a[key] = own[key]
  }
}
addHans(Object.values(commonPrayers))

mkdirSync(dirname(OUT), { recursive: true })
writeFileSync(OUT, `${JSON.stringify(data)}\n`)
const laCount = anchors.reduce((n, a) => n + a.la.length, 0)
console.log(`ordo.json：${sections.length} 段，${anchors.length} 个锚点，${laCount} 条拉丁，${Object.keys(commonPrayers).length} 篇公经 → ${OUT}`)
