// 台湾主教团礼仪及圣事委员会“每日弥撒经文”抓取。
//   node scripts/missale/taiwan-scrape.mjs index [起 YYYY-MM-DD] [止 YYYY-MM-DD]   # 用无头 Edge 调 Apps Script getDataByDate，写 out/taiwan/index.json（可续跑）
//   node scripts/missale/taiwan-scrape.mjs pdf                                      # 按 index.json 下载 Google Drive PDF 到 out/taiwan/pdf/<id>.pdf（可续跑）
// 页面：https://sliturgy.catholic.org.tw/禮儀及聖事/禮儀經文/每日彌撒（Google Sites 内嵌 Apps Script，日期 → [{link,text}]）。
// 输出目录 scripts/missale/out/ 不入库（见 .gitignore 说明在 docs/missale/MISSALE.md）。
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const out = join(here, 'out', 'taiwan')
const indexFile = join(out, 'index.json')
mkdirSync(join(out, 'pdf'), { recursive: true })
const sleep = ms => new Promise(r => setTimeout(r, ms))
const EXEC = 'https://script.google.com/macros/s/AKfycbzI_GhQxCC6WB-cGEoczxr2IHaTvpn6UIAgeWEWRr_7TuEWjt7EmJJnrW7TZT0FYhvPvQ/exec'
const [cmd, argFrom = '2024-12-01', argTo = '2026-12-31'] = process.argv.slice(2)
const load = () => (existsSync(indexFile) ? JSON.parse(readFileSync(indexFile, 'utf8')) : {})

function* dateRange(a, b) {
  for (let d = new Date(a + 'T00:00:00Z'); d <= new Date(b + 'T00:00:00Z'); d = new Date(d.getTime() + 86400000)) yield d.toISOString().slice(0, 10)
}

async function runIndex() {
  const index = load()
  const todo = [...dateRange(argFrom, argTo)].filter(d => !(d in index))
  console.log(`待查 ${todo.length} 天`)
  if (!todo.length) return
  const edge = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
  const port = 9338
  const profile = mkdtempSync(join(tmpdir(), 'edge-tw-'))
  const proc = spawn(edge, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, '--no-first-run', 'about:blank'], { stdio: 'ignore' })
  try {
    let version
    for (let i = 0; i < 40 && !version; i++) { try { version = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json() } catch { await sleep(250) } }
    const ws = new WebSocket(version.webSocketDebuggerUrl)
    await new Promise(r => ws.addEventListener('open', r))
    let id = 0
    const pending = new Map()
    const ctxs = []
    ws.addEventListener('message', (e) => {
      const m = JSON.parse(e.data)
      if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id) }
      if (m.method === 'Runtime.executionContextCreated') ctxs.push(m.params.context)
    })
    const send = (method, params = {}, sessionId) => new Promise((resolve) => {
      const i = ++id; pending.set(i, resolve)
      ws.send(JSON.stringify({ id: i, method, params, ...(sessionId ? { sessionId } : {}) }))
    })
    await send('Target.createTarget', { url: EXEC })
    await sleep(7000)
    const { result: { targetInfos } } = await send('Target.getTargets')
    const frame = targetInfos.find(t => t.type === 'iframe' && /googleusercontent/.test(t.url))
    if (!frame) throw new Error('没找到 Apps Script 内层 iframe')
    const { result: { sessionId } } = await send('Target.attachToTarget', { targetId: frame.targetId, flatten: true })
    await send('Page.enable', {}, sessionId)
    await sleep(2000)
    const child = (await send('Page.getFrameTree', {}, sessionId)).result.frameTree.childFrames?.[0]?.frame
    if (!child) throw new Error('没找到 userHtml 子框架')
    await send('Runtime.disable', {}, sessionId)
    await send('Runtime.enable', {}, sessionId)
    await sleep(1000)
    const ctx = ctxs.find(c => c.auxData?.frameId === child.id && c.auxData?.isDefault)
    if (!ctx) throw new Error('没找到主执行上下文')
    const ev = async expression => (await send('Runtime.evaluate', { expression, contextId: ctx.id, returnByValue: true, awaitPromise: true }, sessionId)).result?.result?.value
    // 页内一次并发 BATCH 个日期（Apps Script 单次约 5 秒，串行太慢）
    const BATCH = 8
    await ev(`window.__batch=(ds)=>Promise.all(ds.map(d=>new Promise(res=>{const t=setTimeout(()=>res([d,'TIMEOUT']),60000);google.script.run.withSuccessHandler(x=>{clearTimeout(t);res([d,x])}).withFailureHandler(e=>{clearTimeout(t);res([d,'FAIL '+(e&&e.message)])}).getDataByDate(d)})))`)
    let n = 0
    for (let k = 0; k < todo.length; k += BATCH) {
      const ds = todo.slice(k, k + BATCH)
      const res = await ev(`window.__batch(${JSON.stringify(ds)})`)
      for (const [d, x] of res) {
        if (!Array.isArray(x)) { console.log(d, '失败/超时', x); continue }
        index[d] = x.filter(i => i.link).map(i => ({ id: /\/d\/([\w-]+)/.exec(i.link)?.[1], link: i.link, name: i.text }))
        n++
      }
      writeFileSync(indexFile, JSON.stringify(index, null, 1))
      if ((k / BATCH) % 5 === 0) console.log(ds[0], `已查 ${n}/${todo.length}`)
    }
    writeFileSync(indexFile, JSON.stringify(index, null, 1))
  } finally { proc.kill() }
}

async function runPdf() {
  const index = load()
  const ids = new Map()
  for (const [d, items] of Object.entries(index)) for (const it of items) if (it.id && !ids.has(it.id)) ids.set(it.id, d)
  console.log(`共 ${ids.size} 个文件`)
  let done = 0, fail = 0
  for (const [fid, d] of ids) {
    const f = join(out, 'pdf', fid + '.pdf')
    if (existsSync(f)) continue
    try {
      const r = await fetch(`https://drive.google.com/uc?export=download&id=${fid}`, { headers: { 'User-Agent': 'Mozilla/5.0' } })
      const buf = Buffer.from(await r.arrayBuffer())
      if (buf.subarray(0, 4).toString() !== '%PDF') throw new Error(`非 PDF（${r.status} ${r.headers.get('content-type')}）`)
      writeFileSync(f, buf)
      done++
      if (done % 25 === 0) console.log(`已下载 ${done}（${d}）`)
    } catch (e) { fail++; console.log(fid, d, '失败', e.message) }
    await sleep(500)
  }
  console.log(`完成：新下载 ${done}，失败 ${fail}`)
}

if (cmd === 'index') await runIndex()
else if (cmd === 'pdf') await runPdf()
else console.log('用法：index [起 止] | pdf')
process.exit(0)
