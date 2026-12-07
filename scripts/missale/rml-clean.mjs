// 读经拉丁文清洗一条龙。两条流水线：
//
// 【Paddle（2026-12-08 起的主线）】node scripts/missale/rml-clean.mjs --paddle
//   rml-paddle-parse（整卷 PaddleOCR 版面结果 out/paddle/vol<N>.jsonl → rml-blocks-paddle.json；读经跨页无缝，不再需要截断/续页步骤）
//   → rml-paddle-fix（词表外词的词级修补，写 rml-blocks-fixed.json）→ rml-patch（rml-patch-paddle.json 人工补丁）→ build-readings → build-passion
//   OCR 本身（本机 4060，须先问用户）：python -I scripts/missale/rml-paddle-vol.py 1,2,3,4（可续跑，约 1 小时）。
//   受难史拉丁另有：node scripts/missale/rml-passion-la.mjs（读 out/paddle/vol2-passio-*.json，产出 rml-passion-la.json，build-passion 并入）。
//
// 【Marker（旧，已被 Paddle 取代，留作回退；需要先把 rml-blocks-fixed.marker.json 还原成 rml-blocks-fixed.json）】node scripts/missale/rml-clean.mjs
//   parse-rml --nocont（Marker md → 原始块）→ rml-nvcut（NV 找混入别页文字的截断点）→ rml-complete.py（续页）→ parse-rml → rml-spell（含 rml-spell-manual.json）
//   → rml-nvfix → rml-nvcut --check --apply-final → rml-patch → build-readings → build-passion
//   想看新来的可疑词：加 --suspects。需要 python（PyMuPDF）与 out/nova/ 里的 NV 全书（node scripts/missale/rml-nova-all.mjs）。
import { spawnSync } from 'node:child_process'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const suspects = process.argv.includes('--suspects')
const paddle = process.argv.includes('--paddle')
const BR = ['--experimental-transform-types', '--no-warnings']
const steps = paddle
  ? [
      ['rml-paddle-parse.mjs', []],
      ['rml-paddle-fix.mjs', []],
      ['rml-patch.mjs', ['--file', 'rml-patch-paddle.json']],
      ['build-readings.mjs', BR],
      ['build-passion.mjs', []],
      ['build-sequences.mjs', []], // 继抒咏：拉丁 rml-sequences.json + 两家中文
    ]
  : [
      ['parse-rml.mjs', ['--nocont']],
      ['rml-nvcut.mjs', []],
      ['PY:rml-complete.py', []],
      ['parse-rml.mjs', []],
      ['rml-spell.mjs', suspects ? ['--suspects'] : []],
      ['rml-nvfix.mjs', []],
      ['rml-nvcut.mjs', ['--check', '--apply-final']], // 对最终文本再核一遍，截去仍混入的别篇尾部（输出到 rml-nvcut-check.json，不动 rml-nvcut.json）
      ['rml-patch.mjs', []], // 人工补丁（rml-patch.json）：给截断且无完整副本的读经补后半
      ['build-readings.mjs', BR],
      ['build-sequences.mjs', []], // 继抒咏
      ['build-passion.mjs', []], // 受难史（圣枝主日、圣周五）：中文取自万有真原/台湾的无出处条目，拉丁取自 rml-passion-la.json；改日程与 index
    ]
for (const [script, extra] of steps) {
  if (script.startsWith('PY:')) {
    console.log(`\n== python ${script.slice(3)} ==`)
    const r = spawnSync('python', ['-I', join(here, script.slice(3))], { stdio: 'inherit', env: { ...process.env, PYTHONUTF8: '1' } })
    if (r.status !== 0) { console.error(`${script} 失败（退出码 ${r.status}）`); process.exit(r.status ?? 1) }
    continue
  }
  const isBuild = script === 'build-readings.mjs'
  const args = [...(isBuild ? extra : []), join(here, script), ...(isBuild ? [] : extra)]
  console.log(`\n== node ${script} ==`)
  const r = spawnSync(process.execPath, args, { stdio: 'inherit' })
  if (r.status !== 0) { console.error(`${script} 失败（退出码 ${r.status}）`); process.exit(r.status ?? 1) }
}
