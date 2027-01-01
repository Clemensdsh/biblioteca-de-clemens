// Divinum Officium 弥撒经文（web/www/missa/Latin，缺的共通部分取 horas/Latin）：按旧礼（1570/1910/Divino Afflatu）取某日 [Oratio] 的拉丁，
// 展开 @引用、(条件)、N. 代换。DO 仓库路径取环境变量 DO_ROOT，默认 Q:\GithubSRC\divinum-officium。
import fs from 'node:fs'
import path from 'node:path'
const DO_ROOT = (process.env.DO_ROOT || 'Q:/GithubSRC/divinum-officium').replace(/\\/g, '/')
const ROOT = DO_ROOT + '/web/www/missa/Latin/'
const cache = new Map()
function parse(file) {
  if (cache.has(file)) return cache.get(file)
  let p = path.join(ROOT, file + '.txt')
  if (!fs.existsSync(p)) p = path.join(DO_ROOT, 'web/www/horas/Latin/', file + '.txt')
  if (!fs.existsSync(p)) { cache.set(file, null); return null }
  const secs = {}
  let cur = null
  for (const line of fs.readFileSync(p, 'utf8').split(/\r?\n/)) {
    const m = /^\[([^\]]+)\]/.exec(line)
    if (m) { cur = m[1]; secs[cur] = []; continue }
    if (cur) secs[cur].push(line)
  }
  cache.set(file, secs)
  return secs
}
// Tridentine-era (1570/1910/Divino Afflatu) truth of a DO condition string
function truth(cond) {
  const c = cond.toLowerCase()
  const neg = /^sed\b/.test(c)
  const body = c.replace(/^(sed|vero|atque)\s+/, '')
  // find rubrica tokens
  const tri = /rubrica\s+(1570|1910|divino|tridentina|1888|1906)|tridentina|divino afflatu|1570|1910/.test(body)
  const mod = /rubrica\s+(1955|196|1960|cisterciensis|monastica|ordo)|196|1955|cisterc/.test(body)
  if (/rubrica/.test(body) || /tridentina|divino/.test(body)) {
    if (tri && !mod) return true
    if (mod && !tri) return false
    if (tri && mod) return true
  }
  return true
}
function resolve(file, sec, depth = 0) {
  const secs = parse(file)
  if (!secs) return `<<no file ${file}>>`
  const lines = secs[sec]
  if (!lines) return `<<no ${sec} in ${file}>>`
  const out = []
  let on = true
  for (let raw of lines) {
    let line = raw
    const cm = /^\(([^)]*)\)\s*(.*)$/.exec(line.trim())
    if (cm) {
      const t = truth(cm[1])
      if (cm[2]) { if (t) out.push(cm[2]); continue }
      on = t; continue
    }
    if (!line.trim()) { on = true; out.push(''); continue }
    if (!on) continue
    const ref = /^@([^:\s]+)(?::([^:]*))?(?::(.*))?$/.exec(line.trim())
    if (ref && depth < 5) {
      let t = resolve(ref[1], ref[2] || sec, depth + 1)
      if (ref[3]) { const sm = /^s\/(.*)\/(.*)\/(\w*)$/.exec(ref[3]); if (sm) t = t.replace(new RegExp(sm[1], sm[3]), sm[2]) }
      out.push(t); continue
    }
    out.push(line)
  }
  return out.join('\n')
}
const norm = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/æ/g, 'ae').replace(/œ/g, 'oe').replace(/Æ/g, 'Ae').replace(/[ǽ]/g, 'ae')
export function oratio(file, sec = 'Oratio') {
  let t = resolve(file, sec)
  const nm = parse(file)?.Name
  if (nm) { const name = nm.filter(l => l.trim() && !l.startsWith('(') && !/^\w+=/.test(l))[0]?.trim(); if (name) t = t.replace(/\bN\.(?![A-Za-z])/g, name) }
  return norm(t).replace(/\n{2,}/g, '\n').trim()
}

