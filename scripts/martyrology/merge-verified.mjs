// 把对 PDF 逐词核对的结果（子任务的 out-*.json，格式见 Q:\Temp\mr-verify\BRIEF.md）合并进数据源：
//   kind=word          → manual-fixes.json 的 words（from 必须在该条现有文字里恰好出现一次）
//   kind=entry         → manual-fixes.json 的 entries（整条替换）
//   kind=footnote-text → footnotes.json 里对应脚注的 text
//   clean              → verified.json（已逐词对过 PDF、没有差异的条目/脚注）
// 用法：node scripts/martyrology/merge-verified.mjs <out-A1.json> [<out-…>] [--min high|medium] [--apply]
// 默认只试运行：报告会采纳哪些、拒绝哪些（以及原因）。--apply 才写文件；写完要重新生成数据并跑测试。
import { existsSync, readFileSync, writeFileSync } from 'node:fs'

const args = process.argv.slice(2)
const files = args.filter(a => a.endsWith('.json'))
const apply = args.includes('--apply')
const min = args.includes('--min') ? args[args.indexOf('--min') + 1] : 'high'
const RANK = { high: 3, medium: 2, low: 1 }
const FIXES = 'scripts/martyrology/manual-fixes.json'
const FOOTNOTES = 'scripts/martyrology/footnotes.json'
const VERIFIED = 'scripts/martyrology/verified.json'

const fixes = JSON.parse(readFileSync(FIXES, 'utf8'))
const footnotes = JSON.parse(readFileSync(FOOTNOTES, 'utf8'))
const verified = existsSync(VERIFIED) ? JSON.parse(readFileSync(VERIFIED, 'utf8')) : { entries: [], footnotes: [] }
fixes.words ??= []
fixes.entries ??= []

const monthData = {}
const entryText = (key, n) => {
  const mm = key.slice(0, 2)
  monthData[mm] ??= JSON.parse(readFileSync(`public/data/martyrology/bilingual/${mm}.json`, 'utf8')).days
  return monthData[mm][key]?.la?.entries.find(e => e.n === n)?.text
}

const report = { word: 0, entry: 0, footnote: 0, clean: 0, rejected: [] }
const reject = (item, why) => report.rejected.push(`${item.key ?? `${item.month}月脚注`}#${item.n ?? ''} ${item.kind}: ${why}`)
for (const file of files) {
  const out = JSON.parse(readFileSync(file, 'utf8'))
  for (const item of out.fixes ?? []) {
    if ((RANK[item.confidence] ?? 0) < RANK[min]) { reject(item, `置信度 ${item.confidence} 低于 ${min}`); continue }
    if (item.kind === 'word') {
      const text = entryText(item.key, item.n)
      if (text === undefined) { reject(item, '找不到该条'); continue }
      const count = text.split(item.from).length - 1
      if (item.from === item.to) { reject(item, 'from 与 to 相同'); continue }
      if (count !== 1) {
        // 已经改过（to 已在文字里）视为已采纳
        if (text.includes(item.to) && count === 0) { reject(item, '已经是改后的样子（跳过）'); continue }
        reject(item, `from “${item.from}” 在该条出现 ${count} 次`)
        continue
      }
      if (fixes.words.some(w => w.key === item.key && w.n === item.n && w.from === item.from)) { reject(item, '已在 words 里'); continue }
      fixes.words.push({ key: item.key, n: item.n, from: item.from, to: item.to, why: `${out.task}：${item.evidence ?? ''}（PDF 页 ${item.pdfPage ?? '?'}）` })
      report.word++
    }
    else if (item.kind === 'entry') {
      if (entryText(item.key, item.n) === undefined) { reject(item, '找不到该条'); continue }
      fixes.entries = fixes.entries.filter(e => !(e.key === item.key && e.n === item.n))
      fixes.entries.push({ key: item.key, n: item.n, pdfPage: item.pdfPage, text: item.text, why: `${out.task}：${item.evidence ?? ''}` })
      report.entry++
    }
    else if (item.kind === 'footnote-text') {
      const f = footnotes.find(x => x.month === item.month && x.n === item.n)
      if (!f) { reject(item, '找不到该脚注'); continue }
      if (!/^(Quorum|Quarum|Inter quos)\b/.test(item.text) || item.text.length < 40) { reject(item, '脚注文字格式不对'); continue }
      if (f.text !== item.text) { f.text = item.text; f.verified = out.task; report.footnote++ }
      else f.verified = out.task
    }
    else {
      reject(item, `未知 kind ${item.kind}`)
    }
  }
  for (const id of out.clean ?? []) {
    if (/^\d+-\d+$/.test(id)) { // 脚注 "9-13"
      const [month, n] = id.split('-').map(Number)
      const f = footnotes.find(x => x.month === month && x.n === n)
      if (f) f.verified = out.task
      if (!verified.footnotes.includes(id)) verified.footnotes.push(id)
    }
    else if (!verified.entries.includes(id)) {
      verified.entries.push(id)
    }
    report.clean++
  }
}
console.log(`采纳：词级 ${report.word}、整条 ${report.entry}、脚注 ${report.footnote}；记为已核对 ${report.clean}；拒绝 ${report.rejected.length}`)
for (const r of report.rejected) console.log('  拒绝', r)
if (apply) {
  writeFileSync(FIXES, `${JSON.stringify(fixes, null, 2)}\n`)
  writeFileSync(FOOTNOTES, `${JSON.stringify(footnotes, null, 1)}\n`)
  verified.entries.sort()
  writeFileSync(VERIFIED, `${JSON.stringify(verified)}\n`)
  console.log('已写入 manual-fixes.json、footnotes.json、verified.json；请重新生成数据并跑测试')
}
else {
  console.log('（试运行，没有写文件；加 --apply 写入）')
}
