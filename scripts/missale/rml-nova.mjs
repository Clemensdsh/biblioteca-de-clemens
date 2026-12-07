// 用梵蒂冈官网的新拉丁通行本（Nova Vulgata）补 1977 年读经集里缺的读经 → scripts/missale/rml-nova-readings.json
// 用法：node scripts/missale/rml-nova.mjs [--fetch]    （--fetch 先下载 8 个页面到 out/nova/；之后离线可跑）
// 键为“中文键”（书卷|章.节…，同 readings/*.json）。每条的 spec 是 [章, 起节, 止节(含), 可选：截取句号数] 的列表；Ap 12,12a 用 sentences 截前 1 句。
// 页面标“直接取自新拉丁通行本”，拼写保持原样（ae/oe 双字母，与 1977 年版的 æ/œ 不同）。
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const here = path.dirname(fileURLToPath(import.meta.url))
const dir = path.join(here, 'out', 'nova')
const BASE = 'https://www.vatican.va/archive/bible/nova_vulgata/documents/'
const PAGES = { Lc: 'nt_evang-lucam', Mc: 'nt_evang-marcum', Mt: 'nt_evang-matthaeum', Hebr: 'nt_epist-hebraeos', Eph: 'nt_epist-ephesios', Ap: 'nt_apocalypsis-ioannis', '1Sam': 'vt_i-samuelis', '2Reg': 'vt_ii-regum', Act: 'nt_actus-apostolorum', Io: 'nt_evang-ioannem', '1Io': 'nt_epist-i-ioannis', Gen: 'vt_genesis', Rom: 'nt_epist-romanos', '1Cor': 'nt_epist-i-corinthios', Tit: 'nt_epist-titum', Is: 'vt_isaiae' }

// head：仿 1977 年版标题的写法，但注明来源；title 是该书拉丁名（属格）
const SPEC = {
  '1Sam|1.20.22.24.28': { book: '1Sam', head: 'Léctio libri primi Samuélis', ref: '1, 20-22. 24-28', parts: [[1, 20, 22], [1, 24, 28]] },
  '2Reg|24.8.17': { book: '2Reg', head: 'Léctio libri secúndi Regum', ref: '24, 8-17', parts: [[24, 8, 17]] },
  'Ap|12.1.3.7.12.17': { book: 'Ap', head: 'Léctio libri Apocalýpsis beáti Ioánnis apóstoli', ref: '12, 1-3. 7-12 a. 17', parts: [[12, 1, 3], [12, 7, 11], [12, 12, 12, 1], [12, 17, 17]] },
  'Eph|4.7.16': { book: 'Eph', head: 'Léctio Epístolæ beáti Pauli apóstoli ad Ephésios', ref: '4, 7-16', parts: [[4, 7, 16]] },
  'Hebr|2.10.18': { book: 'Hebr', head: 'Léctio Epístolæ ad Hebræos', ref: '2, 10-18', parts: [[2, 10, 18]] },
  'Hebr|11.8.11.12.17.19': { book: 'Hebr', head: 'Léctio Epístolæ ad Hebræos', ref: '11, 8. 11-12. 17-19', parts: [[11, 8, 8], [11, 11, 12], [11, 17, 19]] },
  'Lc|12.22.32': { book: 'Lc', head: '+ Léctio sancti Evangélii secúndum Lucam', ref: '12, 22-32', parts: [[12, 22, 32]] },
  'Lc|2.21.24': { book: 'Lc', head: '+ Léctio sancti Evangélii secúndum Lucam', ref: '2, 21-24', parts: [[2, 21, 24]] },
  'Mc|14.22.25': { book: 'Mc', head: '+ Léctio sancti Evangélii secúndum Marcum', ref: '14, 22-25', parts: [[14, 22, 25]] },
  'Mt|26.36.42': { book: 'Mt', head: '+ Léctio sancti Evangélii secúndum Matthǽum', ref: '26, 36-42', parts: [[26, 36, 42]] },
  // ---- 12-05 审 loose/range 配对时发现拉丁（1977）配的是另一段（重合度低），已在 rml-ref-manual.json 的 _reject 里撤销配对，同样改用 NV ----
  'Act|2.14.22.33': { book: 'Act', head: 'Léctio Actuum Apostolórum', ref: '2, 14. 22-33', parts: [[2, 14, 14], [2, 22, 33]] },
  'Io|20.1.2.11.18': { book: 'Io', head: '+ Léctio sancti Evangélii secúndum Ioánnem', ref: '20, 1-2. 11-18', parts: [[20, 1, 2], [20, 11, 18]] },
  'Io|17.1.2.9.14.26': { book: 'Io', head: '+ Léctio sancti Evangélii secúndum Ioánnem', ref: '17, 1-2. 9. 14-26', parts: [[17, 1, 2], [17, 9, 9], [17, 14, 26]] },
  'Io|14.15.16.23.26': { book: 'Io', head: '+ Léctio sancti Evangélii secúndum Ioánnem', ref: '14, 15-16. 23 b-26', parts: [[14, 15, 16], [14, 23, 23, 0, 'Si quis diligit me'], [14, 24, 26]] },
  'Io|15.26.27.16.12.15': { book: 'Io', head: '+ Léctio sancti Evangélii secúndum Ioánnem', ref: '15, 26-27; 16, 12-15', parts: [[15, 26, 27], [16, 12, 15]] },
  '1Io|3.1.2.21.24': { book: '1Io', head: 'Léctio Epístolæ primæ beáti Ioánnis apóstoli', ref: '3, 1-2. 21-24', parts: [[3, 1, 2], [3, 21, 24]] },
  'Gen|15.1.6.21.1.3': { book: 'Gen', head: 'Léctio libri Génesis', ref: '15, 1-6; 21, 1-3', parts: [[15, 1, 6], [21, 1, 3]] },
  'Rom|8.1.11': { book: 'Rom', head: 'Léctio Epístolæ beáti Pauli apóstoli ad Romános', ref: '8, 1-11', parts: [[8, 1, 11]] },
  'Rom|8.8.17': { book: 'Rom', head: 'Léctio Epístolæ beáti Pauli apóstoli ad Romános', ref: '8, 8-17', parts: [[8, 8, 17]] },
  '1Cor|1.1.9': { book: '1Cor', head: 'Léctio Epístolæ primæ beáti Pauli apóstoli ad Corínthios', ref: '1, 1-9', parts: [[1, 1, 9]] },
  'Lc|24.46.53': { book: 'Lc', head: '+ Léctio sancti Evangélii secúndum Lucam', ref: '24, 46-53', parts: [[24, 46, 53]] },
  'Tit|2.11.14.3.4.7': { book: 'Tit', head: 'Léctio Epístolæ beáti Pauli apóstoli ad Titum', ref: '2, 11-14; 3, 4-7', parts: [[2, 11, 14], [3, 4, 7]] },
  'Hebr|9.24.28.10.19.23': { book: 'Hebr', head: 'Léctio Epístolæ ad Hebræos', ref: '9, 24-28; 10, 19-23', parts: [[9, 24, 28], [10, 19, 23]] },
  'Is|1.10.17': { book: 'Is', head: 'Léctio libri Isaíæ prophétæ', ref: '1, 10-17', parts: [[1, 10, 17]] },
  'Io|19.25.34': { book: 'Io', head: '+ Léctio sancti Evangélii secúndum Ioánnem', ref: '19, 25-34', parts: [[19, 25, 34]] },
  'Lc|22.14.23.56': { book: 'Lc', head: '+ Passio Dómini nostri Iesu Christi secúndum Lucam', ref: '22, 14 — 23, 56', parts: [[22, 14, 71], [23, 1, 56]] },
}

const dec = s => s.replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')

async function fetchAll() {
  fs.mkdirSync(dir, { recursive: true })
  for (const p of Object.values(PAGES)) {
    const f = path.join(dir, p + '.html')
    if (fs.existsSync(f)) continue
    const r = await fetch(`${BASE}nova-vulgata_${p}_lt.html`)
    if (!r.ok) throw new Error(`${p}: ${r.status}`)
    fs.writeFileSync(f, Buffer.from(await r.arrayBuffer()))
    console.log('下载', p)
  }
}

function parse(page) {
  const t = fs.readFileSync(path.join(dir, page + '.html'), 'utf8')
  const body = t.slice(t.indexOf('<body'))
  const txt = dec(body.replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|h\d|tr)>/gi, '\n').replace(/<[^>]+>/g, ''))
  const lines = txt.split('\n').map(l => l.replace(/\s+/g, ' ').trim()).filter(Boolean)
  const V = {}
  let ch = 0, last = 0
  for (const l of lines) {
    if (/^\d{1,3}$/.test(l)) { ch = Number(l); last = 0; V[ch] = {}; continue }
    // 一行里可能有多节（"… Christi. 8 Propter quod dicit:"）：按“下一节号 + 空格 + 大写/引号开头”切
    let rest = l.replace(/^\(\d{1,3}\)\s*/, '') // “(17) 18 Exclamavit…”：括号里的是新拉丁通行本删去的节
    while (ch && rest) {
      if (last && rest.startsWith((last + 2) + ' ') && !rest.startsWith((last + 1) + ' ')) last += 1 // 新拉丁通行本删去的异文节（如路 23,17）：节号跳一
      const n1 = last + 1
      // 行首：下一节号后接任意字；行中：须接大写字母或引号（避免把正文里的数字当节号）
      const re = rest.startsWith(n1 + ' ') ? new RegExp('^' + n1 + '\\s+(?=\\S)') : new RegExp('\\s' + n1 + '\\s+(?=[A-Z“‘"«])')
      const m = re.exec(rest)
      if (!m) break
      const before = rest.slice(0, m.index).trim()
      if (before && last) V[ch][last] += ' ' + before
      last += 1
      rest = rest.slice(m.index + m[0].length)
      V[ch][last] = ''
    }
    if (ch && last && rest && !/^(Vatican|©|Copyright)/.test(rest)) V[ch][last] = (V[ch][last] + ' ' + rest).trim()
  }
  return V
}

if (process.argv.includes('--fetch')) await fetchAll()
const cache = {}
const out = {}
for (const [key, s] of Object.entries(SPEC)) {
  const page = PAGES[s.book]
  const V = (cache[page] ??= parse(page))
  const paras = []
  for (const [c, a, b, sent, from] of s.parts) {
    const vs = []
    for (let v = a; v <= b; v++) { if (!V[c]?.[v] && s.book === 'Lc' && c === 23 && v === 17) continue /* 新拉丁通行本没有路 23,17（异文节，已删） */; if (!V[c]?.[v]) throw new Error(`${key}: 缺 ${c},${v}`); vs.push(V[c][v]) }
    let text = vs.join(' ')
    if (from) { const i = text.indexOf(from); if (i < 0) throw new Error(`${key}: 找不到起点“${from}”`); text = text.slice(i) } // “23b”：从该节后半句起
    if (sent) text = text.split(/(?<=[.?!])\s+/).slice(0, sent).join(' ')
    // 官网页面本身的两处断词错误（与全篇拼写核对过：词表外只有 appa/tens）
    text = text.replace('appa ruit', 'apparuit').replace('po tens est', 'potens est').replace('nomine mur,', 'nominemur,').replace('in cipiens a Galilaea', 'incipiens a Galilaea')
    paras.push(text.trim())
  }
  out[key] = { head: s.head, ref: s.ref, paras, source: 'nova-vulgata', url: `${BASE}nova-vulgata_${PAGES[s.book]}_lt.html` }
}
fs.writeFileSync(path.join(here, 'rml-nova-readings.json'), JSON.stringify({ _说明: '新拉丁通行本（Nova Vulgata，梵蒂冈官网）补 1977 年读经集缺的读经；每条由 rml-nova.mjs 按 SPEC 取自官网页面，Ap 12,12a 只取第 12 节首句。', ...out }, null, 1))
for (const [k, v] of Object.entries(out)) console.log(k, '|', v.ref, '|', v.paras.map(p => p.slice(0, 50) + '…' + p.slice(-30)).join(' ¶ '))
