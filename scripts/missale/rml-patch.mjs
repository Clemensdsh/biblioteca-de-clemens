// 人工补丁：给被页界截断、又没有完整副本的读经块补后半（来源：对照 1977 版 PDF 原页图目读 + Nova Vulgata 核对），在 rml-clean 的最后一步（build-readings 之前）作用于 rml-blocks-fixed.json。
// 补丁表 scripts/missale/rml-patch.json：数组，每条
//   { vol, chunk, ref, note,                       // 定位：块的 vol、chunk、ref（出处字符串须完全相等）；note 写来源（PDF 页等）
//     newRef?,                                     // 改出处（1977 版自身印错，如 Eph/Col 互换；正文不动）
//     head?,                                       // 覆盖标题（原标题被 OCR 并进正文时用）
//     paras?: [段...],                             // 整篇重写（先于 prepend/edits 执行）
//     prepend?: [段...],                           // 在最前面加段
//     edits?: [[找, 换], ...],                     // 在各段里做字符串替换，找不到就报错（防止补丁过期却无人知）
//     dropFrom?: "某串",                            // 含该串的段及其后所有段删去（在 edits 之后执行）
//     append?: [段...] }                           // 在最后加段
// 作用后去掉块的 truncated 标记，并在 fixes 里记 ['(人工补后半)', note, 'patch']。幂等：每次 rml-clean 都是从 rml-spell 重新生成的文件上再作用。
// 用法：node scripts/missale/rml-patch.mjs
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const here = path.dirname(fileURLToPath(import.meta.url))
const F = path.join(here, 'out', 'parsed', 'rml-blocks-fixed.json')
const pfile = process.argv.includes('--file') ? process.argv[process.argv.indexOf('--file') + 1] : 'rml-patch.json' // Paddle 流水线用 rml-patch-paddle.json（块名是 p<页>）
const patches = fs.existsSync(path.join(here, pfile)) ? JSON.parse(fs.readFileSync(path.join(here, pfile), 'utf8')).filter(p => p.vol) : []
const blocks = JSON.parse(fs.readFileSync(F, 'utf8'))
let n = 0, bad = 0
for (const p of patches) {
  const bs = blocks.filter(b => b.vol === p.vol && b.chunk === p.chunk && (b.ref || '') === p.ref && (!p.book || b.book === p.book) && b.paras)
  if (!bs.length) { console.error(`补丁找不到块：${p.vol}/${p.chunk} ${p.ref}`); bad++; continue }
  for (const b of bs) {
    if (p.newRef) b.ref = p.newRef // 1977 版自身印错出处（Eph/Col 互换）时改出处，正文不动
    if (p.head) b.head = p.head
    if (p.paras) b.paras = [...p.paras] // 整篇重写（块被 OCR 拼坏时）
    if (p.prepend) b.paras = [...p.prepend, ...b.paras]
    for (const [a, c] of p.edits ?? []) {
      let hit = false
      b.paras = b.paras.map(t => { if (t.includes(a)) { hit = true; return t.replace(a, c) } return t })
      if (!hit) { console.error(`补丁过期：${p.vol}/${p.chunk} ${p.ref} 找不到“${a.slice(0, 40)}”`); bad++ }
    }
    if (p.dropFrom) {
      const i = b.paras.findIndex(t => t.includes(p.dropFrom))
      if (i < 0) { console.error(`补丁过期：${p.vol}/${p.chunk} ${p.ref} dropFrom 找不到“${p.dropFrom.slice(0, 40)}”`); bad++ } else b.paras = b.paras.slice(0, i)
    }
    if (p.append) b.paras = [...b.paras, ...p.append]
    delete b.truncated
    b.fixes = [...(b.fixes ?? []), ['(人工补后半)', p.note ?? '', 'patch']]
    n++
  }
}
fs.writeFileSync(F, JSON.stringify(blocks))
console.log(`rml-patch：作用 ${n} 块，${bad} 处问题`)
if (bad) process.exitCode = 1
