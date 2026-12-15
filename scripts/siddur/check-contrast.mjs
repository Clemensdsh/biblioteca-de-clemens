// 计算每日读经页用到的主题颜色的对比度（WCAG 2.x 公式），数值取自构建产物里的 CSS，不是手写的。
// 用法：先 pnpm run build，再 node scripts/siddur/check-contrast.mjs
// 卡片底是半透明的，实际底色取决于背后的壁纸；这里分别按壁纸为纯白和纯黑两种极端计算，得到范围。
// 只是计算，不是在浏览器里看效果。
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const dir = 'dist/assets'
const css = readdirSync(dir).filter(f => f.endsWith('.css')).map(f => readFileSync(join(dir, f), 'utf8')).join('\n')

// 合并某个选择器（:root 或 html.dark）下的所有自定义属性
function vars(selector) {
  const out = {}
  const re = new RegExp(`(?:^|[}\\s])${selector.replace('.', '\\.')}\\{([^}]*)\\}`, 'g')
  for (const m of css.matchAll(re)) {
    for (const d of m[1].split(';')) {
      const i = d.indexOf(':')
      if (d.trim().startsWith('--') && i > 0)
        out[d.slice(0, i).trim()] = d.slice(i + 1).trim()
    }
  }
  return out
}

// 展开 var(--x) 引用
function resolve(v) {
  for (const k of Object.keys(v)) {
    let x = v[k]
    for (let i = 0; i < 5 && /^var\(--[\w-]+\)$/.test(x); i++)
      x = v[x.slice(4, -1)] ?? x
    v[k] = x
  }
  return v
}
const light = resolve(vars(':root'))
const dark = resolve({ ...vars(':root'), ...vars('html.dark') })

function rgba(v) {
  const h = v.replace('#', '')
  const n = h.length <= 4 ? [...h].map(c => c + c).join('') : h
  return [0, 2, 4].map(i => Number.parseInt(n.slice(i, i + 2), 16)).concat(n.length === 8 ? Number.parseInt(n.slice(6, 8), 16) / 255 : 1)
}
const over = (fg, bg) => fg.slice(0, 3).map((c, i) => c * fg[3] + bg[i] * (1 - fg[3]))
function lum(rgb) {
  const [r, g, b] = rgb.map((c) => {
    const s = c / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
function ratio(a, b) {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p)
  return (x + 0.05) / (y + 0.05)
}

const WHITE = [255, 255, 255]
const BLACK = [0, 0, 0]
const rows = []
for (const [mode, v, card] of [['浅色', light, '--clemens-card-bg'], ['暗色', dark, '--clemens-card-bg-dark']]) {
  const bg = rgba(v[card])
  const backs = [over(bg, WHITE), over(bg, BLACK)]
  const check = (what, name) => {
    const fg = rgba(v[name]).slice(0, 3)
    const [a, b] = backs.map(x => ratio(fg, x))
    rows.push([mode, what, `${name} ${v[name]}`, `${card} ${v[card]}`, `${Math.min(a, b).toFixed(2)}–${Math.max(a, b).toFixed(2)}`])
  }
  check('正文、标题、链接文字', '--va-c-text')
  check('（对照）站点默认链接色', '--va-c-link')
  check('（对照）站点橙色标题', '--va-c-primary')
  // 日期输入框底是不透明的 --va-c-bg
  rows.push([mode, '日期输入框', `--va-c-text ${v['--va-c-text']}`, `--va-c-bg ${v['--va-c-bg']}`, ratio(rgba(v['--va-c-text']), rgba(v['--va-c-bg'])).toFixed(2)])
}

for (const [k, v] of [['浅色', light], ['暗色', dark]]) {
  for (const name of ['--va-c-text', '--va-c-link', '--va-c-primary', '--va-c-bg', k === '浅色' ? '--clemens-card-bg' : '--clemens-card-bg-dark']) {
    if (!v[name] || !v[name].startsWith('#'))
      throw new Error(`${k}：构建产物里没找到 ${name} 的颜色值（${v[name]}）`)
  }
}

console.log('模式\t用途\t前景\t底\t对比度（壁纸纯白–纯黑）')
for (const r of rows)
  console.log(r.join('\t'))
console.log('参考：WCAG AA 正文 ≥ 4.5，大字 ≥ 3')
