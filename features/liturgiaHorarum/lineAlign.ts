// Line-by-line pairing of two fixed texts that are not psalms, for the parallel view:
//   FIX:PATER   the Lord's Prayer: the Latin has one line per petition, the Chinese runs on;
//   FIX:TE_DEUM the Te Deum: the Latin is a run of verses (with a rubric before the last part),
//               the Chinese a run of lines whose length differs from version to version.
// The pairing is a fixed table of "how many Chinese lines go with how many Latin lines"; it is
// used only when the Chinese has exactly the number of lines the table expects, so a changed
// text falls back to the whole-block display instead of a shifted pairing.
//
// Plain TypeScript with erasable syntax only, so Node can run it directly for corpus checks.

import type { AlignedGroup } from './align'

export const LINE_KEY = /^FIX:(?:PATER|TE_DEUM)$/

/** The Chinese line the Te Deum has where the Latin prints "Hæc ultima pars hymni ad libitum omitti potest." */
export const OMIT_ZH = /^[（(]\s*以下[数數]节?節?\s*可以省略\s*[）)]$/

const TE_DEUM_TITLE = /^(?:赞主诗|讚主詩)$/

/** The Lord's Prayer's Chinese as nine lines, one for each line of the Latin; null if it does not fit */
export function splitPaterZh(text: string): string[] | null {
  const flat = text.trim()
  if (flat.includes('\n')) {
    const lines = flat.split('\n').map(l => l.trim()).filter(Boolean)
    return lines.length === 9 ? lines : null
  }
  const clauses = flat.match(/[^；。]+[；。]/g)
  if (!clauses || clauses.join('') !== flat || clauses.length !== 6)
    return null
  // "我们的天父，愿你的名受显扬；" "求你宽恕我们的罪过，如同我们宽恕别人一样；" "不要让我们陷于诱惑，但救我们免于凶恶。"
  // each carry two of the Latin's lines
  const out: string[] = []
  for (let i = 0; i < clauses.length; i++) {
    const c = clauses[i]
    if (i === 0 || i === 4 || i === 5) {
      const k = c.indexOf('，')
      if (k < 0 || k === c.length - 2)
        return null
      out.push(c.slice(0, k + 1), c.slice(k + 1))
    }
    else {
      out.push(c)
    }
  }
  return out.length === 9 ? out : null
}

function alignPater(la: string, zh: string): AlignedGroup[] | null {
  const inner = /<span class="bold">([\s\S]*?)<\/span>/.exec(la)
  if (!inner)
    return null
  const laLines = inner[1].split(/\s*<br\s*\/?>\s*/).map(l => l.trim()).filter(Boolean)
  const zhLines = splitPaterZh(zh)
  if (laLines.length !== 9 || !zhLines)
    return null
  return laLines.map((line, i) => ({ kind: 'verse', la: `<p><span class="bold">${line}</span></p>`, zh: [zhLines[i]] }))
}

// Te Deum: [Latin verses, Chinese lines] per pair. Latin: 21 verses, the rubric, then 8 verses.
const TE_DEUM_FIRST: Array<[number, number]> = [
  [1, 2], // Te Deum laudámus / te Dóminum confitémur
  ...Array.from({ length: 14 }, (): [number, number] => [1, 1]), // verses 2-15
  [1, 2], // Tu, ad liberándum
  [1, 2], // Tu, devícto mortis acúleo
  [1, 1], // Tu ad déxteram
  [1, 1], // Iudex créderis
  [1, 2], // Te ergo quǽsumus
  [1, 2], // Ætérna fac
]
// the last part: 万有真原 (12 lines) and 香港本 (11 lines, whose third and fourth lines run two verses together)
const TE_DEUM_LAST: Array<Array<[number, number]>> = [
  [[1, 2], [1, 2], [1, 1], [1, 1], [1, 1], [1, 1], [1, 2], [1, 2]],
  [[2, 3], [1, 1], [1, 1], [1, 1], [1, 1], [1, 2], [1, 2]],
]
const sum = (spec: Array<[number, number]>, at: 0 | 1) => spec.reduce((n, p) => n + p[at], 0)

function alignTeDeum(la: string, zh: string): AlignedGroup[] | null {
  const items = [...la.matchAll(/<p class="(verse[^"]*|redsmall)">[\s\S]*?<\/p>/g)]
  const verses: string[] = []
  let rubric: { html: string, after: number } | null = null
  for (const m of items) {
    if (m[1] === 'redsmall') {
      if (rubric)
        return null
      rubric = { html: m[0], after: verses.length }
    }
    else if (/(^|\s)start(\s|$)/.test(m[1]) || verses.length === 0) {
      verses.push(m[0])
    }
    else {
      verses[verses.length - 1] += m[0]
    }
  }
  const firstLatin = sum(TE_DEUM_FIRST, 0)
  if (!rubric || rubric.after !== firstLatin)
    return null

  const lines = zh.split('\n').map(l => l.trim()).filter(Boolean)
  if (lines.length && TE_DEUM_TITLE.test(lines[0]))
    lines.shift()
  const omitAt = lines.findIndex(l => OMIT_ZH.test(l))
  if (omitAt < 0)
    return null
  const zhFirst = lines.slice(0, omitAt)
  const zhLast = lines.slice(omitAt + 1)
  if (zhFirst.length !== sum(TE_DEUM_FIRST, 1))
    return null
  const last = TE_DEUM_LAST.find(spec => sum(spec, 1) === zhLast.length && sum(spec, 0) === verses.length - firstLatin)
  if (!last)
    return null

  const groups: AlignedGroup[] = []
  let v = 0
  let z = 0
  const take = (spec: Array<[number, number]>, source: string[]) => {
    for (const [nv, nz] of spec) {
      groups.push({ kind: 'verse', la: verses.slice(v, v + nv).join(''), zh: source.slice(z, z + nz) })
      v += nv
      z += nz
    }
  }
  take(TE_DEUM_FIRST, zhFirst)
  groups.push({ kind: 'rubric', la: rubric.html, zh: [lines[omitAt]] })
  z = 0
  take(last, zhLast)
  return groups
}

export function alignLines(key: string, la: string, zh: string): AlignedGroup[] | null {
  if (key === 'FIX:PATER')
    return alignPater(la, zh)
  if (key === 'FIX:TE_DEUM')
    return alignTeDeum(la, zh)
  return null
}
