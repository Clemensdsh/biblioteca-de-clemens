// 《Missale Romanum cum lectionibus》1977 的 Marker OCR（out/rml1977/marker/vol*/NNN/vol*/vol*.md）→ 读经块。
// 做法：不依赖“某日的标题”（扫描时丢页、标题错乱常有），而是把每一篇读经/福音/答唱咏/福音前欢呼各切成独立块，
// 以“书卷 + 章节出处”为键；每日读经的出处取自中文语料（万有真原/台湾主教团的 reading/psalm/alleluia/gospel 条目），
// 经出处对上即得拉丁文。因此日期、周年（甲乙丙/单双数年）、地区移日都不影响拉丁文的取用。
// 用法：node scripts/missale/parse-rml.mjs [--stats]   → out/parsed/rml-blocks.json
import { readdirSync, readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { structureAcclamation, structurePsalm } from './rml-psalm.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const base = join(here, 'out', 'rml1977', 'marker')

// 拉丁书名（属格词干，去重音、æ→ae）→ 缩写
const BOOKS = [
  [/genes/, 'Gen'], [/exod/, 'Ex'], [/leviti/, 'Lev'], [/numer/, 'Num'], [/deuter/, 'Deut'], [/[il]osue|iosu|[il][o6]sue/, 'Ios'], [/[il]udith/, 'Iudit'], [/[il]udic/, 'Iudic'],
  [/ruth/, 'Ruth'], [/samuh|samuel/, 'Sam'], [/regum|regnum|\br.gum/, 'Reg'], [/paralip|chronic/, 'Chr'], [/esdr/, 'Esd'], [/nehem/, 'Neh'],
  [/tob[iíf]/, 'Tob'], [/esther/, 'Est'], [/macch|mach/, 'Mac'], [/\b[il]ob\b/, 'Iob'], [/prover/, 'Prov'],
  [/eccles(?!iastici)|qohel/, 'Eccle'], [/cantici/, 'Cant'], [/sapient/, 'Sap'], [/s[ijl]r[a-z]{0,4}c[iíl]d|sirac|ecclesiastici/, 'Sir'], [/\b[il]sa[iíf]|\b[il]sa\b|[il]sa[iíf]/, 'Is'], [/[il]erem/, 'Ier'],
  [/lament|threni/, 'Lam'], [/baruch/, 'Bar'], [/ezech/, 'Ez'], [/dan[ij]el/, 'Dan'], [/\bose[ea]|\bosee/, 'Os'], [/[il]oel/, 'Ioel'], [/\bamos/, 'Am'],
  [/abdi/, 'Abd'], [/\b[il]on[aeífr]/, 'Ion'], [/mich/, 'Mich'], [/nahum/, 'Nah'], [/habac/, 'Hab'], [/sophon/, 'Soph'], [/agg/, 'Agg'],
  [/zacha[rd]/, 'Zac'], [/malach/, 'Mal'],
  [/apocal|apoc\S{0,5}s/, 'Ap'], // 须在 Io 之前：标题“Apocalypsis beati Ioannis”含 Ioannis
  [/roman/, 'Rom'], [/cor\W{0,2}[iíf]?\W{0,2}n[tl]|codnth/, 'Cor'], [/galat/, 'Gal'], [/ephes/, 'Eph'], [/p[bh]ilipp/, 'Phil'], [/coloss/, 'Col'],
  [/thessal/, 'Thess'], [/tim[o6]th/, 'Tim'], [/\btit/, 'Tit'], [/philem/, 'Philem'], [/he[bh]r/, 'Hebr'], [/[il]ac[o6]b/, 'Iac'],
  [/petri/, 'Petr'], [/[il]oannis|[il]o[:f]?[iíoa]nnis|[il]ofonis/, 'Io'], [/[il]ud(ae|re|as)\b/, 'Iud'], [/actuum|actus/, 'Act'],
]
const GOSPELS = [[/matth/, 'Mt'], [/marc/, 'Mc'], [/luc/, 'Lc'], [/[il]oann/, 'Io']]
const flat = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/æ/g, 'ae').replace(/œ/g, 'oe').replace(/Æ/g, 'AE').toLowerCase()
const ORD = { 'primae': 1, 'primi': 1, 'prima': 1, 'secundae': 2, 'secundi': 2, 'secunda': 2, 'tertiae': 3, 'tertia': 3 }

const REF = /^\s*[.,'·]{0,2}\s*(\d{1,3}\s*,\s*\d[\d\s.,;\-–—a-cA-C()]*|\d{1,3}\s*[-–]\s*\d+\s*[a-c]?)\s*$/ // 单独一行的出处：“2, 1-5”“63, 16 b-17; 64, 1. 3 b-8”
const REFEND = /(\d{1,3}\s*,\s*\d[\d\s.,;\-–—a-cA-C()]*)\s*$/ // 出处接在标题行末

function mdFiles() {
  const out = []
  if (!existsSync(base)) return out
  // vol1…vol4：第一轮（含读经标题的页）；vol1x…vol4x：补页轮（已选页之间的间隙页，chunks-gap.json），块名加前缀 x
  // vol1y…vol4y：第二轮定向补页（未 OCR 页里文字层命中读经开头套语的页及其下一页，chunks-gap2.json），块名加前缀 y
  // vol1z…vol4z：第三轮（其余全部未 OCR 页，按连续段分块，chunks-gap3.json），块名前缀 z
  for (const dir of readdirSync(base).filter(d => /^vol\d[vwxyz]?$/.test(d)).sort()) {
    const vol = dir.slice(0, 4)
    const tag = dir.length > 4 ? dir[4] : ''
    // 块与块之间若页码相连（上一块末页+1＝下一块首页），一篇读经跨块时要接上下一块开头的几十行
    const cj = join(base, '..', tag === 'x' ? 'chunks-gap.json' : tag === 'y' ? 'chunks-gap2.json' : tag === 'z' ? 'chunks-gap3.json' : tag === 'w' ? 'chunks-gap4.json' : tag === 'v' ? 'chunks-gap5.json' : 'chunks.json')
    const plist = existsSync(cj) ? (JSON.parse(readFileSync(cj, 'utf8'))[vol] ?? []) : []
    for (const chunk of readdirSync(join(base, dir)).sort()) {
      const p = join(base, dir, chunk, vol, `${vol}.md`)
      if (!existsSync(p)) continue
      const n = Number(chunk)
      out.push({ vol, chunk: `${tag}${chunk}`, path: p, lastPage: plist[n] != null ? lastP(plist[n]) : null, firstPage: plist[n] != null ? firstP(plist[n]) : null })
    }
  }
  // 末页+1 恰是（任何一轮）某块的首页：该块开头接在本块后面（跨块的读经）
  const byFirst = new Map(out.filter(f => f.firstPage != null).map(f => [f.vol + ':' + f.firstPage, f.path]))
  for (const f of out) f.nextPath = f.lastPage != null ? byFirst.get(f.vol + ':' + (f.lastPage + 1)) ?? null : null
  return out
}
const firstP = s => Number(String(s).split(',')[0].split('-')[0])
const lastP = s => Number(String(s).split(',').at(-1).split('-').at(-1))

// 出处的字母后缀只收小写 a-c 且后面不能紧跟字母（“4, 13-17 Nolumus”“1-5 Carissimi”不能把 N、C 吞进去）
const REFPAT = /(\d{1,3}\s*,\s*\d(?:[\d\s.,;\-–—()]|[a-c](?![a-zæ]))*)/
const findRef = s => { const m = REFPAT.exec(s.replace(/\*/g, '')); return m ? m[1].trim().replace(/\s+/g, ' ') : null }
const clean = l => l.replace(/\\\*/g, '*').replace(/\s+$/, '')

/** 读经正文清理：去掉 Markdown 记号，行尾连字符接词（保留行结构为段落）。 */
function bodyOf(lines) {
  const text = lines.map(clean).join('\n')
  return text.replace(/-\s*\n\s*/g, '').replace(/ {2,}\n/g, '\n').split(/\n{2,}/).map(p => p.replace(/\n/g, ' ').replace(/\s+/g, ' ').trim()).filter(Boolean)
}

/** 单独成行、被 OCR 弄坏的出处：“7' 10-14”（逗号→撇号）、“10 17-19”（逗号丢失）、“24, l-2 a. 15-17”（1→l）、“lO, 11-18”“LO, 38-42”（10）。成功返回规范化的“章, 节…”，否则 null。 */
function refLine(s) {
  s = s.replace(/\*/g, '').trim()
  if (s.length > 40 || !/\d/.test(s)) return null
  if (!/^[\dlIOLo]{1,3}\s*['’`´.,]?\s+[\dlIO]/.test(s)) return null
  if (/[^\dlIOLoa-cA-C\s.,;'’`´\-–—()]/.test(s)) return null
  const digitize = x => x.replace(/(?<![A-Za-z])[lI](?![A-Za-z])/g, '1').replace(/[LIl]/g, '1').replace(/[Oo]/g, '0')
  const m = /^([\dlIOLo]{1,3})\s*['’`´.,]?\s+(.*)$/.exec(s)
  if (!m) return null
  const ch = digitize(m[1]), rest = digitize(m[2])
  if (!/^\d/.test(rest) || Number(ch) < 1 || Number(ch) > 150 || !/[-–—.;]/.test(rest)) return null
  return `${ch}, ${rest}`.replace(/\s+/g, ' ')
}

// 标题行是否读经/福音起首：先去掉 Markdown 粗体记号（“**L**éctio sancti Evangélii”“**Léctio** sancti…”）
const isStart = s => { const x = s.replace(/[*\\]/g, ''); return START_RE.test(x) || /L[eé]ctio\W*sanct[ie]\s*,?\s*E\s?v/i.test(x) || /Uctio\W*sanct[ie]\s*,?\s*E\s?v/i.test(x) }

const BLOCK_REF_MANUAL = (() => { try { return JSON.parse(readFileSync(new URL('./rml-block-ref-manual.json', import.meta.url), 'utf8')).blocks } catch { return [] } })()

// 读经/福音标题起首：Léctio（OCR：Uctio、Léctfo）/ Initium（lnitium、Inftium）+ libri｜Epístolæ（带重音的 í 不在 [a-z] 里！Epfstolre）｜Actuum｜Apocalýpsis｜Prophet｜sancti Evangélii（E vangélii、Evapgélii、aneti）
const START_RE = /(L[eé]ct[iíf]o|Uctio|[Il]n[iíf]tium)\s+(libri|Cantici|E[pf]\S{2,9}|Actuum|Apocal\S+|Prophet|(?:\S{0,7}[ct]i|sane\s?ti),?\s+E\s?[vyu])/i

export function parseFile(file) {
  const raw = readFileSync(file.path, 'utf8').replace(/\r/g, '')
  // 行尾“  ”（Markdown 硬换行）保留为 \n；标题行内联的“Lectio prima*summary*”拆开
  const lines = raw.split('\n').map(l => l.replace(/^(#+\s*)?(Anno [ABCI]+)(Lectio .*)$/, '$1$3'))
  const ownLen = lines.length
  // 页码相连的下一块开头 90 行接在后面（只用来读完跨块的读经；新块只从本块范围内起头，避免重复）
  if (file.nextPath) lines.push(...readFileSync(file.nextPath, 'utf8').replace(/\r/g, '').split('\n').slice(0, 90).map(l => l.replace(/^(#+\s*)?(Anno [ABCI]+)(Lectio .*)$/, '$1$3')))
  const blocks = []
  let i = 0
  const isHeader = l => /(^|\s)(\+\s*)?L[eé]ctio\s+(libri|Epist|Actuum|Apocalyp|Prophet|sancti Evang|Evang|Lectio)/i.test(l) || /^\W*\+?\s*L[eé]ctio sancti Evang/i.test(l)
  while (i < ownLen) {
    const l = clean(lines[i])
    // ---- 读经 / 福音 ----
    // 标题起首词：Léctio（OCR 常把 i 读成 f：Epfstolre）或“Initium”（书卷开头篇：Initium libri primi Samuélis、Initium Epistolæ…，OCR 常成 lnitium/Inftium）
    if (isStart(l)) {
      const head = []
      let j = i
      head.push(l.replace(/^#+\s*/, ''))
      // 标题可能折行（“ad Corinthios”在下一行）：并入后续非空、非出处、非正文开头的短行
      let ref = null
      ref = findRef(head[0])
      j = i + 1
      let guard = 0
      while (j < lines.length && guard < 8) {
        const t = clean(lines[j]).trim()
        if (!t) { j++; guard++; continue }
        // “ad Corinthios Fratres:”（书名续行末尾带着正文开头词）：书名并入标题，“Fratres:”留作正文第一行
        if (!ref && head.length < 3) {
          const mm = /^(ad\s+[^\d:]{3,30}?)\s+(Fratres|Carissim\w*|Dilectissim\w*)\s*:?\s*$/.exec(t)
          if (mm) { head.push(mm[1]); lines[j] = `${mm[2]}:`; guard++; break }
        }
        // “ad Thessalonicénses 4, 13-17 Nólumus vos ignorare…”：书名续行与出处、正文首句连在一行——标题取到出处为止，余下仍留作正文第一行
        if (!ref && head.length < 3 && /^ad\s+[A-Za-z]/.test(t)) {
          const m = REFPAT.exec(t)
          if (m) {
            const cut = m.index + m[1].length
            head.push(t.slice(0, cut).trim())
            ref = m[1].trim().replace(/\s+/g, ' ')
            const rest = t.slice(cut).trim()
            if (rest) { lines[j] = rest } else j++
            guard++
            break
          }
        }
        if (!ref && REF.test(t)) { ref = t.replace(/^[.,'·\s]+/, '').replace(/\s+/g, ' '); j++; guard++; if (/^(Fratres|Carissimi|In illo|Dixit|Dicit)/.test(clean(lines[j] || '').trim()) === false) { /* 继续找正文 */ } break }
        if (!ref && t.length < 40 && !/[.:;»«]$/.test(t) && !/^[«"“]/.test(t) && head.length < 3 && /^(ad |et |beati|apostol|Pauli|Petri|Ioannis|primæ|prim|secund|[A-Z][a-zæ]+ ?$)/i.test(t)) { head.push(t); j++; guard++; continue }
        break
      }
      const headText = head.join(' ')
      const flatHead = flat(headText)
      const isGospel = /e ?v ?a ?[np] ?g|secund\w*\s+(matth|matt|marc|luc|[il]oann)/.test(flatHead)
      let book = null
      // 书名只在“Léctio/Initium … 出处数字之前”这段里找：标题行有时连着正文（“…23, 5-8« Ecce dies… iudícium”），正文里的词会误中书名规则（iudic→Iudic）
      const starts = [...flatHead.matchAll(/(?:lectio|initium|lnitium|inftium|uctio|lectfo)\s+/g)]
      const bookText = starts.length ? (flatHead.slice(starts.at(-1).index).split(/(?<=\s)\d/)[0] || flatHead) : flatHead
      if (isGospel) {
        book = GOSPELS.find(([re]) => re.test(bookText))?.[1] ?? GOSPELS.find(([re]) => re.test(flatHead))?.[1]
        // OCR 把福音书名读坏（Mattbreum、lo::innem、Iofonem、Io:innem、Mar<sup>）：看“secundum”后的第一个词
        if (!book) { const w = /secund\S*\s*(?:<[^>]*>)*\s*([a-z:]+)/.exec(flatHead.replace(/<\/?sup>/g, ''))?.[1]; if (w) book = /^mat/.test(w) ? 'Mt' : /^mar/.test(w) ? 'Mc' : /^lu/.test(w) ? 'Lc' : /^[il]o/.test(w) ? 'Io' : undefined }
      }
      else {
        const hit = BOOKS.find(([re]) => re.test(bookText)) ?? BOOKS.find(([re]) => re.test(flatHead))
        book = hit?.[1]
        // 书序号（primæ/secundæ…）
        const ord = /\bprim|\bpr[1il]m[1il]|\bpnm/.test(bookText) ? [0, 1] : /\bsec\S{0,4}d|\bserund/.test(bookText) ? [0, 2] : /\bterti/.test(bookText) ? [0, 3] : null
        if (ord && book && ['Cor', 'Thess', 'Tim', 'Petr', 'Io', 'Sam', 'Reg', 'Chr', 'Mac'].includes(book)) book = ord[1] + book
      }
      // ref 可能在正文前的第一行（“Fratres:”之后）
      let k = j
      const body = []
      let guard2 = 0
      let end = -1
      let labelSkip = false, summary = null
      for (; k < lines.length && guard2 < 140; k++, guard2++) {
        const t = clean(lines[k])
        // 读经/福音结尾没认出“Verbum Dómini”时，会把后面的读经吞掉：遇到新的读经标题（含“Lectio prior*提要*Léctio libri…”这种前缀粘连）就收尾
        if (body.length && isStart(t)) { end = k; break }
        // 版面：“Léctio libri Exodi / In diébus illis: / # Lectio prior / ### 1 / 提要 / 14, 5-18 / 正文”——开头语之后夹着“Lectio prior/prima/secunda”标签、序号和提要，出处在后面
        if (!ref && body.filter(x => x.trim()).length <= 1 && body.join(' ').trim().length < 45 && /^#{1,6}\s*Lectio\s+(prior|prima|secunda|seconda|altera|tertia)\b/i.test(t)) { labelSkip = true; continue }
        if (labelSkip) {
          const ts0 = t.replace(/[#*\s]/g, '')
          if (!ts0 || /^\d{1,2}$/.test(ts0)) continue
          labelSkip = false
          if (!REF.test(t.replace(/\*/g, '').trim()) && t.length < 170 && !/Verbum/.test(t)) { summary = t.replace(/^[#*\s]+|[*\s]+$/g, ''); continue }
        }
        if (/^#{1,6}\s*(Psalmus|Alleluia|Evangelium|Lectio|Versus|Super oblata|Post communionem|Collecta|Feria|Ant\.)/i.test(t) && body.length) { end = k; break }
        // 没认出“Verbum Dómini”时，读经会一路吞进后面的祷词/日期标题（“Collectadeus, per quem…”“# DOMINICA XV”“Per Christum.”）：这些行不属于读经，遇到即收尾
        if (body.some(x => x.trim()) && /^[#*\s]*(?:[Ss]uper oblat[ae]|uper oblat[ae]|oper oblnta|Post communionem|Ant\. ad (?:communionem|introitum)|Collecta(?=\S)|Collecta\s*$|DOMINICA\b|DOMINI NOSTRI|Fe[rt]ia\b|Ferla\b|Sabbato\b|Memoria\b|Ad Missam\b|Per Christum\.?\s*$|Per Dominum\.?\s*$)/.test(t)) { end = k; break }
        // 无 # 的粘连标题（“Psalmus responsoriusLc 1, …”“AllelúiaCf. Act …”“EvangeliumPetite et dabitur…”）：读经已结束但没认出“Verbum Dómini”时的分界
        if (/^(Psalmus responsorius|Allel[uú]ia(?=[A-Z]|Cf)|Evangelium(?=[A-ZÀ-Ý])|Versus ante Evangelium)/.test(t.replace(/^[#*\s]+/, '')) && body.length) { end = k; break }
        if (/(—|-|–)\s*Verbum\s+D[oó]mini\.?\s*$/.test(t) || /^Verbum\s+D[oó]mini\.?\s*$/.test(t)) { body.push(t.replace(/(—|-|–)?\s*Verbum.*$/, '').trimEnd()); end = k + 1; break }
        // “…ex auditu fidei? Verbum Domini.”：结语接在句末（句末标点 + 空格 + 大写 Verbum），OCR 可能把 Dómini 拆成 Dom ini
        if (/[.?!»”"]\s+Verbum\s+D[oó]m\s?ini\.?\s*$/.test(t)) { body.push(t.replace(/\s+Verbum\s+D[oó]m\s?ini\.?\s*$/, '').trimEnd()); end = k + 1; break }
        const ts = t.replace(/\*/g, '').trim()
        if (!ref && REF.test(ts)) { ref = ts.replace(/^[.,'·\s]+/, '').replace(/\s+/g, ' '); continue }
        if (!ref && body.filter(x => x.trim()).length < 5 && refLine(ts)) {
          ref = refLine(ts)
          // 出处前若夹着“序号/提要”行（“In diébus illis: / ### 7 / Ecce virga concipiet. / 7' 10-14”），提要归 incipit，不进正文
          const pre = body.filter(x => x.trim() && !/^[#*\s\d]+$/.test(x))
          if (pre.length >= 2 && /^(In di[eé]bus|In illo|In ilio|Fratres|Carissim|Dilectissim|Ait |Dixit)/.test(pre[0].trim())) { summary = summary ?? pre.slice(1).join(' ').replace(/^\*|\*$/g, ''); body.length = 0; body.push(pre[0]) }
          continue
        }
        // “Fratres: 15, 4-9”“In illo témpore : 9, 27-31”：开头短行里夹着出处
        if (!ref && body.length < 3 && ts.length < 45 && findRef(ts)) { ref = findRef(ts); body.push(ts.replace(ref, '').trim()); continue }
        body.push(t)
      }
      if (end >= 0 && body.some(x => x.trim()) && (ref || book)) {
        // 前一非空行常是内容提要（斜体）
        let p = i - 1
        while (p >= 0 && !clean(lines[p]).trim()) p--
        const prev = p >= 0 ? clean(lines[p]).trim() : ''
        // 人工补出处（OCR 把出处读坏/丢了，已对照拉丁原文与读经集索引逐条确认）：rml-block-ref-manual.json = [{vol, chunk, head(标题含此串), ref}]
        const man = BLOCK_REF_MANUAL.find(m => m.vol === file.vol && m.chunk === file.chunk && headText.includes(m.head) && (m.line == null || m.line === i + 1) && (!ref || !book || m.force))
        if (man) { if (man.ref) ref = man.ref; if (man.book && (!book || man.force)) book = man.book }
        blocks.push({ line: i + 1, endLine: end, vol: file.vol, chunk: file.chunk, kind: isGospel ? 'gospel' : 'reading', book: book ?? null, ref: ref ?? null, head: headText, incipit: summary ?? (prev.length < 160 && !/^#/.test(prev) ? prev.replace(/^\*|\*$/g, '') : ''), paras: bodyOf(body) })
        i = end
        continue
      }
    }
    i++
  }
  return blocks
}

const HEAD_STOP_I = /^(#{1,6}\s|\+?\s*L[eé]ctio|Alleluia\b|Allelúia\b|Versus ante|Evangelium\b|Super oblata|Post communionem|Collecta\b|Ant\. ad|Feria |Dominica |DOMINICA )/i
// 标题与内容粘连（“AllelúiaCf. Act 16, 14 b”“EvangeliumPetite et dabitur”“Psalmus responsoriusLc 1,…”）：\b 不成立，且不能用 /i（[a-z] 会吃掉大写）
const HEAD_STOP_FUSED = /^[#*\s]*(Allel[uú][ij]a(?![a-zæ])|Evangelium(?![a-zæ])|Psalmus responsorius|Versus ante Evangelium)/
const HEAD_STOP = { test: t => HEAD_STOP_I.test(t) || HEAD_STOP_FUSED.test(t) }
const isPsRef = t => /^\s*(Ps|Cant|Is|Ex|Dan|Lc|1 Sam|Ier|Hab|Deut|Iudit|Sir|Tob|Bar|Ez|Os|Sap|Lam)\.?\s*\d{1,3}\s*,/.test(t.replace(/\*/g, ''))

/** 答唱咏、福音前欢呼（Alleluia / Versus ante Evangelium）块 */
export function parseExtras(file) {
  const raw = readFileSync(file.path, 'utf8').replace(/\r/g, '')
  const lines = raw.split('\n').map(clean)
  const out = []
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i].replace(/^#+\s*/, '')
    let m
    if ((m = /^Psalmus responsorius\s*(.*)$/i.exec(l))) {
      const body = []
      let refLine = m[1].trim() && isPsRef(m[1]) ? m[1].trim() : null
      let j = i + 1
      for (; j < lines.length && body.length < 80; j++) {
        const t = lines[j]
        if (body.length >= 2 && HEAD_STOP.test(t.trim())) break
        if (!t.trim()) continue
        if (!refLine && isPsRef(t)) { refLine = t.trim(); continue }
        body.push(t.replace(/<\/?sup>/g, '').trim())
      }
      if (refLine && body.length) {
        const head = refLine.replace(/\*/g, '')
        const pm = /^(.*)\(\s*\S{0,4}\s*\.\s*:\s*(.*?)\)?\s*$/.exec(head)
        out.push({ vol: file.vol, chunk: file.chunk, kind: 'psalm', ref: (pm?.[1] ?? head).trim(), rref: pm?.[2] ?? null, lines: body })
      }
      i = j - 1
    }
    else if ((m = /^(Alleluia|Allelúia|Versus ante Evangelium)\b\s*(.*)$/i.exec(l) || /^(Alleluia|Allelúia|Versus ante Evangelium)(?![a-zæ])\s*(.*)$/.exec(l)) && !/^Alleluia\.\s*[A-Z]/.test(l) || (m = /^(Alleluia)\s+(Ps|Mt|Lc|Io|Mc)\b(.*)$/.exec(l))) {
      const body = []
      let refLine = null
      const first = (m[2] || '').trim()
      // 标题与内容粘连时，出处与欢呼正文在同一行：“Cf. Act 16, 14 b♀. Allelúia. ♀. Aperi, Dómine…”——出处在叠句标记（♀ ℟ R.）之前
      const fused = /^(?:Cf\.\s*)?([1-3]?\s?[A-Za-z]{1,5}\.?\s*\d{1,3}\s*,\s*\d[\d\s.,\-–a-c]*?)\s*(♀|℟|\*{0,2}R\.|[�]|\S{1,4}[·.])\s+(.*)$/.exec(first)
      if (fused && first.length >= 30) { refLine = fused[1].trim(); body.push(`${fused[2]} ${fused[3]}`) }
      else if (first && /\d/.test(first) && first.length < 30) refLine = first
      else if (first) body.push(first)
      let j = i + 1
      for (; j < lines.length && body.length < 14; j++) {
        const t = lines[j].trim()
        if (!t) continue
        if (body.length >= 1 && HEAD_STOP.test(t)) break
        if (!refLine && !body.length && /^[1-3]?\s?[A-Z][a-z]{1,4}\.?\s*\d{1,3}\s*,\s*\d/.test(t) && t.length < 30) { refLine = t; continue }
        body.push(t)
        if (/Alleluia\.?\s*$|Allelúia\.?\s*$/i.test(t) && body.join(' ').split(/Alleluia|Allelúia/i).length > 2) { j++; break }
      }
      // 四旬期式：正文后一行是出处（“Mt 4, 17”）
      if (!refLine && body.length) { const last = body[body.length - 1]; if (/^[1-3]?\s?[A-Za-z]{1,4}\.?\s*\d{1,3}\s*,\s*\d[\d\s.,\-–a-c]*$/.test(last) && last.length < 30) refLine = body.pop() }
      if (body.length) out.push({ vol: file.vol, chunk: file.chunk, kind: m[1].toLowerCase().startsWith('versus') ? 'versus' : 'alleluia', ref: refLine, lines: body })
      i = j - 1
    }
  }
  return out
}
if (process.argv[1] && process.argv[1].endsWith('parse-rml.mjs')) {
  const all = []
  for (const f of mdFiles()) all.push(...parseFile(f), ...parseExtras(f))

// ---- 补全被页界截断的读经（rml-complete.py 产出 rml-continuations.json）：保留前 keep 段，后面接续页所在 md 的行直到“Verbum Dómini” ----
{
  let CONT = []
  try { CONT = JSON.parse(readFileSync(join(here, 'rml-continuations.json'), 'utf8')) } catch { /* 没有则跳过 */ }
  if (process.argv.includes('--nocont')) CONT = [] // 先出不含续文的原始解析（供 rml-nvcut/rml-complete 用）
  const byKey = new Map(CONT.map(c => [`${c.vol}/${c.chunk}:${c.line}`, c]))
  const STOP = /^[#*\s]*(?:Psalmus|Alleluia|Allel[uú]ia|Evangelium|Versus ante|[Ss]uper oblat[ae]|uper oblat[ae]|Post communionem|Ant\. ad (?:communionem|introitum)|Collecta|DOMINICA\b|DOMINI NOSTRI|Fe[rt]ia\b|Sabbato\b|Memoria\b|Ad Missam\b)/
  let n = 0
  for (const b of all) {
    if (b.kind !== 'reading' && b.kind !== 'gospel') continue
    const c = byKey.get(`${b.vol}/${b.chunk}:${b.line}`)
    if (!c) continue
    const [dir, num] = c.file.split('/')
    const p = join(base, dir, num, dir.slice(0, 4), `${dir.slice(0, 4)}.md`)
    if (!existsSync(p)) continue
    const L = readFileSync(p, 'utf8').replace(/\r/g, '').split('\n')
    const body = []
    let done = false
    for (let k = c.from - 1; k < Math.min(L.length, c.from - 1 + 90); k++) {
      const t = clean(L[k])
      if (body.some(x => x.trim()) && (isStart(t) || STOP.test(t))) break
      if (/(—|-|–)\s*Verbum\s+D[oó]mini\.?\s*$/.test(t) || /^Verbum\s+D[oó]mini\.?\s*$/.test(t) || /[.?!»”"]\s+Verbum\s+D[oó]m\s?ini\.?\s*$/.test(t)) { body.push(t.replace(/\s*(—|-|–)?\s*Verbum.*$/, '').trimEnd()); done = true; break }
      body.push(t)
    }
    if (!body.some(x => x.trim())) continue
    // 续文第一段若接着上一段（上一段没写完）就并进去，否则另起一段
    const add = bodyOf(body)
    b.paras = b.paras.slice(0, c.keep)
    if (c.cutChar != null && b.paras.length) b.paras[b.paras.length - 1] = b.paras[b.paras.length - 1].slice(0, c.cutChar).replace(/[\s,;:]+$/, '')
    const last = b.paras.at(-1) ?? ''
    if (add.length && !/[.»?!:”"’)]\s*$/.test(last)) b.paras[b.paras.length - 1] = `${last} ${add.shift()}`.trim()
    b.paras.push(...add)
    b.completed = { from: c.file, line: c.from, verbum: done }
    n++
  }
  console.log(`接上续页的读经 ${n} 篇`)
  // 找不到续页的：按 NV 截断点（rml-nvcut.json）截去混入的别页文字，并标 truncated（页面注明只取到前半）
  if (!process.argv.includes('--nocont')) {
    let CUT = {}
    try { CUT = JSON.parse(readFileSync(join(here, 'out', 'parsed', 'rml-nvcut.json'), 'utf8')) } catch { /* 没有则跳过 */ }
    let m = 0
    for (const b of all) {
      if ((b.kind !== 'reading' && b.kind !== 'gospel') || b.completed) continue
      const c = CUT[`${b.vol}/${b.chunk}:${b.line}`]
      if (!c) continue
      // nvcut 的截断点是按“不含续文的原始块”算的；已有续文的块跳过，其余按原位置截
      b.paras = b.paras.slice(0, c.pi + 1)
      b.paras[c.pi] = b.paras[c.pi].slice(0, c.at).replace(/[\s,;:]+$/, '')
      b.truncated = true
      m++
    }
    console.log(`无续页、只截去混入文字并标 truncated：${m} 篇`)
  }
  // 收尾清理：段首的 Markdown 标题记号（“### Fratres:”）去掉；第 2 段起若出现祷词/日期标题/“Anno …”，其后全部截去
  let cut = 0, strip = 0
  const TAILHEAD = /^(?:Lectio (?:prim[ae]|prior|secunda)|Anno (?:primo|secundo)|#{1,6}\s*(?:Anno\b|Lectio\b|Sa[bh]+ato\b|Fe[rt]ia\b|DOMINICA\b|Memoria\b|Alleluia\b|Psalmus\b|Ad Missam\b|\S{1,4}\s*$)|Collecta(?=\S)|Collecta\s*$|Super oblata|Post communionem|Ant\. ad (?:communionem|introitum))/
  for (const b of all) {
    if ((b.kind !== 'reading' && b.kind !== 'gospel') || !b.paras?.length) continue
    const i = b.paras.findIndex((p, k) => k > 0 && (TAILHEAD.test(p.trim()) || /\bPer (?:Christum|D[oó]minum)\.?\s*$/.test(p.trim())))
    if (i > 0) { b.paras = b.paras.slice(0, i); cut++ }
    const p0 = b.paras[0].replace(/^#{1,6}\s*/, '')
    if (p0 !== b.paras[0]) { b.paras[0] = p0; strip++ }
  }
  console.log(`截去混入祷词/标题 ${cut} 篇，去段首 # ${strip} 篇`)
}
  // 无出处的读经/福音：出处常被 OCR 放进标题行末或正文首句（“Carissimi: 2, 29 - 3, 6 Si scitis…”“5, 1-12 aIn illo…”）。
  // 只在标题与正文前 70 字里找，找到的标 refFrom（head|body），页面/装配时视为“待核对”。
  const RECOVER = /(\d{1,3}\s*[,']\s*\d{1,3}\s*[a-c]?(?:\s*[-–.;,]\s*(?:\d{1,3}\s*[,']\s*)?\d{1,3}\s*[a-c]?){0,6})/
  // 标题行里并进了正文开头词（“…ad Ephésios Fratres: 1, 15-23”）：Fratres:/Carissimi: 属于正文，挪回正文第一行
  for (const b of all) {
    if (b.kind !== 'reading') continue
    const m = /\s+(Fratres|Carissimi|Dilectissimi|Fratres mei)\s*:\s*(?=\d|$)/.exec(b.head)
    if (m) { b.head = b.head.replace(m[0], ' ').replace(/\s+/g, ' ').trim(); if (!/^(Fratres|Carissimi|Dilectissimi)/.test(b.paras[0] || '')) b.paras.unshift(`${m[1]}:`) }
  }
  let recovered = 0
  // 出处里的 OCR 变形：数字里的字母 O（“1 O, 11-18”＝10）、被空格拆开的数字（“1 7 . 20-25”＝17）、“I”当 1 的情形不动
  const normRef = s => s
    .replace(/(?<=\d)\s*[Oo](?=\s*[,.\-–;]|\s|$)/g, '0')
    .replace(/(?<!\d)(\d)\s+(\d)(?!\d)(?=\s*[.,\-–;]|\s*[a-c](?![a-z])|\s*$)/g, '$1$2')
  // 第一段整段就是出处（“7 . 7-12”“5, 1-12”）：逗号被识别成句点
  const SHORTREF = /^\s*(\d{1,3})\s*[.,']\s*(\d{1,3}\s*[a-c]?(?:\s*[-–.;,]\s*(?:\d{1,3}\s*[,']\s*)?\d{1,3}\s*[a-c]?){0,6})\s*$/
  for (const b of all) {
    if (b.kind !== 'reading' && b.kind !== 'gospel') continue
    if (b.ref) { const n = normRef(b.ref); if (n !== b.ref) { b.ref = n; b.refFixed = true } continue }
    const p0 = (b.paras[0] || '').replace(/<\/?sup>/g, '')
    const sr = SHORTREF.exec(p0)
    if (sr && p0.length < 30) { b.ref = `${sr[1]}, ${sr[2]}`.replace(/\s+/g, ' ').trim(); b.refFrom = 'body0'; b.paras = b.paras.slice(1); recovered++; continue }
    const cand = [['head', normRef(b.head.replace(/\*/g, ''))], ['body', normRef(p0.slice(0, 70))]]
    for (const [from, s] of cand) {
      const m = RECOVER.exec(s)
      if (m) { b.ref = m[1].replace(/'/g, ',').replace(/\s+/g, ' ').trim(); b.refFrom = from; recovered++; break }
    }
  }
  console.log(`从标题/正文首句找回出处 ${recovered} 处`)
  // 答唱咏：叠句与诗节分行（rml-psalm.mjs）；保留原 lines 作溯源
  let noRefrain = 0
  for (const b of all) {
    if (b.kind !== 'psalm') continue
    const s = structurePsalm(b.lines, b.rref)
    b.refrain = s.refrain
    b.stanzas = s.stanzas
    if (!s.refrain) noRefrain++
  }
  console.log(`答唱咏 ${all.filter(b => b.kind === 'psalm').length} 篇，其中未识别叠句 ${noRefrain} 篇`)
  // 圣咏/欢呼块末尾常带着下一段的标题/提要（“Anno secundolectio prior*…*”“Pro religiosis*…*”“27. Post quartam lectionem… Orémus.”）：遇到就截去其后全部
  {
    const CUTPS = /(Anno (?:primo|secundo)|\*{0,2}Lectio (?:prior|prima|primae|secunda)\b|### |\*\*Lectio|\d{1,2}\. Post (?:primam|secundam|tertiam|quartam|quintam|sextam|septimam)|Pro (?:religiosis|iis qui|operariis)|Evangelium\b|Léctio|Lectio libri|^\s*\d*\s*\*+\s*[A-ZÆ][^*]{12,}\*+\s*$|Per (?:D[oó]minum|Christum)\.?\s*$)/
    let cutN = 0
    const cutLine = s => { const m = CUTPS.exec(s); return m ? s.slice(0, m.index).replace(/[\s*,;:/]+$/, '') : null }
    for (const b of all) {
      if (b.kind === 'psalm' && b.stanzas) {
        for (let i = 0; i < b.stanzas.length; i++) {
          const ls = b.stanzas[i].lines
          const j = ls.findIndex(x => CUTPS.test(x))
          if (j < 0) continue
          const keep = cutLine(ls[j])
          b.stanzas[i].lines = [...ls.slice(0, j), ...(keep ? [keep] : [])]
          b.stanzas = b.stanzas.slice(0, b.stanzas[i].lines.length ? i + 1 : i)
          cutN++
          break
        }
      } else if (b.kind === 'alleluia' || b.kind === 'versus') {
        for (const f of ['verse', 'lines']) {
          const arr = b[f]
          if (!Array.isArray(arr)) continue
          const j = arr.findIndex(x => CUTPS.test(x))
          if (j < 0) continue
          const keep = cutLine(arr[j])
          b[f] = [...arr.slice(0, j), ...(keep ? [keep] : [])]
          cutN++
        }
      }
    }
    console.log(`圣咏/欢呼块截去混入的下一段 ${cutN} 处`)
  }
  // 福音前欢呼：去掉标记乱码，得 refrain（Allelúia.）与 verse（经文各行）；四旬期 versus 只有经文，保持 lines
  let accl = 0
  for (const b of all) {
    if (b.kind !== 'alleluia') continue
    const s = structureAcclamation(b.lines)
    if (s) { b.refrain = s.refrain; b.verse = s.verse; accl++ }
  }
  console.log(`福音前欢呼 ${all.filter(b => b.kind === 'alleluia').length} 篇，结构化 ${accl} 篇`)
  mkdirSync(join(here, 'out', 'parsed'), { recursive: true })
  writeFileSync(join(here, 'out', 'parsed', 'rml-blocks.json'), JSON.stringify(all))
  const st = {}
  for (const b of all) { const k = `${b.vol} ${b.kind}${b.book ? '' : ' (无书名)'}${b.ref ? '' : ' (无出处)'}`; st[k] = (st[k] || 0) + 1 }
  console.log(`文件 ${mdFiles().length}，块 ${all.length}`)
  if (process.argv.includes('--stats')) console.log(st)
  for (const b of all.slice(0, 8)) console.log(b.vol, b.kind, b.book, '|', b.ref, '|', b.head.slice(0, 60), '|', b.paras[0]?.slice(0, 60), '…', b.paras.at(-1)?.slice(-40))
}
