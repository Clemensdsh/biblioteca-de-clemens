// 从梵蒂冈官方页面（礼仪部/圣部 decree 附件）抽取 2002 年版之后新增/改动的弥撒拉丁文：集祷经等。
// 输入：scripts/missale/out/latin-extra/*.html|txt（抓取见 progress.md）；输出：out/parsed/post2002.json（待人工核对后再入库）
// 用法：node scripts/missale/extract-post2002.mjs
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const base = join(dirname(fileURLToPath(import.meta.url)), 'out')
const dir = join(base, 'latin-extra')
const ACC = { acute: '́', grave: '̀', circ: '̂', uml: '̈', tilde: '̃', caron: '̌', ring: '̊', cedil: '̧' }
const NAMED = { nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', laquo: '«', raquo: '»', aelig: 'æ', AElig: 'Æ', oelig: 'œ', OElig: 'Œ', ndash: '–', mdash: '—', hellip: '…', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”' }
const dec = s => s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
  if (e[0] === '#') return String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : +e.slice(1))
  if (NAMED[e] !== undefined) return NAMED[e]
  const a = /^([a-zA-Z])(acute|grave|circ|uml|tilde|caron|ring|cedil)$/.exec(e)
  return a ? (a[1] + ACC[a[2]]).normalize('NFC') : m
})
function lines(f) {
  let t = readFileSync(join(dir, f), 'utf8')
  if (f.endsWith('.html')) t = dec(t.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, '').replace(/<br\s*\/?>|<\/p>|<\/div>|<\/h\d>/gi, '\n').replace(/<[^>]+>/g, ''))
  return t.split(/\r?\n/).map(l => l.replace(/\s+/g, ' ').trim()).filter(Boolean)
}
const CONCL = /^(Per (Dóminum|Christum)|Qui (tecum|vivit|vivis))\b/
const out = []
for (const f of readdirSync(dir).filter(f => /\.(html|txt)$/.test(f))) {
  const L = lines(f)
  L.forEach((l, i) => {
    if (!/^COLLECTA$|^Collecta$/i.test(l)) return
    // 向上找最近的“Die N mensis”及其后的名称、共同篇行
    let j = i - 1
    while (j >= 0 && !/^Die \d+ \w+|^Dei \d+ \w+/.test(L[j])) j--
    const head = j >= 0 ? L.slice(j, i) : []
    const body = []
    for (let k = i + 1; k < L.length; k++) { body.push(L[k]); if (CONCL.test(L[k])) { let m = k; while (!/[.]\s*$/.test(L[m]) && m < k + 3) body.push(L[++m]); break } if (body.length > 12) break }
    out.push({ file: f, head, collect: body })
  })
}
writeFileSync(join(base, 'parsed', 'post2002.json'), JSON.stringify(out, null, 1))
for (const o of out) console.log(`[${o.file}] ${o.head.join(' / ')}\n   ${o.collect.join(' ')}\n`)
