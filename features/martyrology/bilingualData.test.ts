import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

// 拉中按日期配对的数据（scripts/martyrology/build-bilingual.mjs 生成）
type Entry = { n: number, text: string, src?: string, ocr?: string, esOnly?: boolean, notes?: Array<{ n: number, at: number, la: string }> }
type Day = {
  la?: { roman: string, entries: Entry[], absent?: { n: number }[] }
  zh?: { heading: string, entries: Entry[], notes?: string }
}

const DAYS = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
const pad = (n: number) => String(n).padStart(2, '0')
const dir = resolve(process.cwd(), 'public/data/martyrology/bilingual')
const months = DAYS.map((_, i) => JSON.parse(readFileSync(resolve(dir, `${pad(i + 1)}.json`), 'utf8')) as { month: number, days: Record<string, Day> })
const all = months.flatMap(month => Object.entries(month.days))

describe('martyrology bilingual data', () => {
  it('has every one of the 366 days, with Latin for all of them', () => {
    expect(all).toHaveLength(366)
    months.forEach((month, i) => expect(Object.keys(month.days)).toHaveLength(DAYS[i]))
    expect(all.filter(([, day]) => !day.la)).toEqual([])
  })

  it('has Chinese for January to February and July to December only (until March to June are translated)', () => {
    const withChinese = all.filter(([, day]) => day.zh).map(([key]) => key)
    expect(withChinese).toHaveLength(244)
    expect(withChinese.every(key => Number(key.slice(0, 2)) <= 2 || Number(key.slice(0, 2)) >= 7)).toBe(true)
  })

  it('numbers Latin entries consecutively from 1, except entries the 2004 Latin edition lacks', () => {
    for (const [key, day] of all) {
      const absent = new Set((day.la?.absent ?? []).map(item => item.n))
      let expected = 1
      for (const entry of day.la!.entries) {
        while (absent.has(expected))
          expected++
        expect(entry.n, `${key} entry numbering`).toBe(expected)
        expected++
      }
    }
  })

  it('has the same number of Latin and Chinese entries on every translated day, counting Spanish-only ones', () => {
    for (const [key, day] of all.filter(([, d]) => d.zh)) {
      const absent = day.la!.absent?.length ?? 0
      expect(day.la!.entries.length + absent, key).toBe(day.zh!.entries.length)
    }
  })

  it('records 7/12 entry 1 as Spanish-only: Latin edition starts at 2, Chinese entry 1 is flagged', () => {
    const day = months[6].days['07-12']
    expect(day.la?.entries[0].n).toBe(2)
    expect(day.la?.absent?.map(item => item.n)).toEqual([1])
    expect(day.zh?.entries[0].esOnly).toBe(true)
  })

  it('has no entry that starts with an OCR fragment and no leftover hyphen breaks', () => {
    for (const [key, day] of all) {
      for (const entry of day.la!.entries) {
        expect(entry.text.length, `${key} #${entry.n} empty`).toBeGreaterThan(10)
        // 首条缺首字母时以小写字母开头；其余条目以地名/专名开头（大写）。例外：个别条目以小写词开头的在此列出
        expect(entry.text, `${key} #${entry.n} hyphen+space break`).not.toMatch(/\p{L}- \p{Ll}/u)
      }
      expect(day.la!.entries[0].text, `${key} first entry starts with a capital`).toMatch(/^[A-ZÆŒÁÉÍÓÚ]/)
    }
  })

  // 下面这些是 scripts/martyrology/latin-cleanup.mjs 处理过的已知 OCR 坏法（对 PDF 页图确认过）：不能再出现
  it('has none of the known OCR damage: drop-cap residue, lost "S", LaTeX numbers, footnote digits, garbled line order', () => {
    for (const [key, day] of all) {
      day.la!.entries.forEach((entry, i) => {
        const id = `${key} #${entry.n}`
        expect(entry.text, `${id} starts lowercase (lost drop cap)`).not.toMatch(/^\p{Ll}/u)
        expect(entry.text, `${id} LaTeX leftover`).not.toMatch(/[$\\]|\{ /)
        expect(entry.text, `${id} footnote number glued to a word`).not.toMatch(/(?<=\p{L}),?\d{1,2}(?=\s)/u)
        expect(entry.text, `${id} "T Đúc" (should be Tự Đức)`).not.toMatch(/\bT Đúc\b/u)
        expect(entry.text, `${id} next page's "##" month heading glued to the end`).not.toContain('##')
        if (i === 0 || entry.ocr?.startsWith('initial') || entry.ocr === 'manual') {
          // 装饰首字母的下半截被认成孤立大写字母；首条前 330 字符里不该有
          expect(entry.text.slice(0, 330), `${id} stray capital from the drop cap`).not.toMatch(/(?<=[\p{L},;.)-]) [CDHO] (?=\p{Ll})/u)
          expect(entry.text, `${id} starts with a bare capital + space (garbled first line)`).not.toMatch(/^[A-ZÆŒ]\s+\S/u)
          expect(entry.text, `${id} luna letter row leaked into the text`).not.toMatch(/^A B C/)
        }
      })
    }
  })

  it('has the known repaired entries right (PDF: Jan 20 #2, Feb 14 #1, Mar 7 #1, Jun 3 #1, Sep 23 #1, Dec 11 #1)', () => {
    const text = (month: number, key: string, n: number) => months[month - 1].days[key].la!.entries.find(entry => entry.n === n)!.text
    expect(text(1, '01-20', 2)).toMatch(/^Sancti Sebastiáni, mártyris, qui, ex Medioláno oriúndus, ut refert sanctus Ambrósius/)
    expect(text(2, '02-14', 1)).toMatch(/^Memória sanctórum Cyrílli, mónachi, et Methódii, epíscopi\. Hi fratres Thessalonicénses a Phótio epíscopo Constantinopolitáno missi/)
    expect(text(3, '03-07', 1)).toMatch(/^Memória sanctárum mártyrum Perpétuæ et Felicitátis, sub Septímio Sevéro imperatóre apud Cartháginem apprehensárum/)
    expect(text(6, '06-03', 1)).toMatch(/^Memória sanctórum Cároli Lwanga et duódecim sociórum, qui inter quattuórdecim/)
    expect(text(9, '09-23', 1)).toMatch(/^Sancti Pii de Pietrelcína \(Francísci\) Forgione, presbýteri ex Ordine Fratrum Minórum Capuccinórum, qui in convéntu oppíduli/)
    expect(text(12, '12-11', 1)).toMatch(/^Sancti Dámasi papæ Primi/)
    // 带星号的条目编号曾被识别成公式，下一条被粘在上一条后面：各自独立、不重复
    expect(text(1, '01-30', 16)).not.toContain('In vico Torrent')
    expect(text(1, '01-30', 17)).toMatch(/^In vico Torrent in Hispánia/)
  })

  it('has the word-level corrections of manual-fixes.json (two OCRs agree on the right form; split words in first entries)', () => {
    const joined = months.flatMap(month => Object.values(month.days)).flatMap(day => day.la!.entries.map(entry => entry.text)).join('\n')
    for (const bad of ['Londíni in', 'Gállix', 'mionásticam', 'cu redíret', 'Vincénti Rubiols', 'Evangéli scholas', 'Anastási,', ' primm ', 'Apostoló rum', 'pror,', 'insti tutiónem', 'so ror', 'secú tus', 'Hie rónymus', 'do nec', 'pre sbýteri', 'ingrés sus', 'ini tiátus', 'epí scopi', 'Ecclé siæ'])
      expect(joined, bad).not.toContain(bad)
    const nov18 = months[10].days['11-18'].la!.entries[0].text
    expect(nov18).toContain('Apostolórum, quarum prior, a Constantíno imperatóre in colle Vaticáno')
  })

  // 页脚脚注（“Quorum nomina: …”同伴名单）：scripts/martyrology/footnotes.json（PaddleOCR 提取），按顺序挂到条目的脚注号上
  it('attaches every page footnote of the book (70) to the entry that cites it, numbered 1..k within each month', () => {
    const perMonth: number[][] = DAYS.map(() => [])
    for (const [key, day] of all) {
      const month = Number(key.slice(0, 2))
      for (const entry of day.la!.entries) {
        expect(entry.text, `${key} #${entry.n} footnote digits / sentinels left in the text`).not.toMatch(/[⁰¹²³⁴⁵⁶⁷⁸⁹º\uE000-\uE003]/u)
        for (const note of entry.notes ?? []) {
          perMonth[month - 1].push(note.n)
          expect(note.at, `${key} #${entry.n} note ${note.n} position`).toBeGreaterThan(10)
          expect(note.at, `${key} #${entry.n} note ${note.n} position`).toBeLessThanOrEqual(entry.text.length)
          expect(note.la, `${key} #${entry.n} note ${note.n}`).toMatch(/^(Quorum|Quarum|Inter quos)\b/)
          expect(note.la.length, `${key} #${entry.n} note ${note.n} too short`).toBeGreaterThan(40)
        }
      }
    }
    perMonth.forEach((numbers, i) => expect(numbers, `month ${i + 1}`).toEqual(numbers.map((_, k) => k + 1)))
    expect(perMonth.flat()).toHaveLength(70)
    // 已知的几处：09-28 第 2 条（马尼拉的老楞佐·鲁伊斯）脚注 13、11-24 第 1 条脚注 4
    const sep28 = months[8].days['09-28'].la!.entries.find(entry => entry.n === 2)!
    expect(sep28.notes).toHaveLength(1)
    expect(sep28.text.slice(sep28.notes![0].at - 10, sep28.notes![0].at)).toContain('sociórum,')
    expect(sep28.notes![0].n).toBe(13)
    expect(sep28.notes![0].la).toMatch(/^Quorum nomina: sancti Dominicus Ibáñez de Erquicia/)
    const nov24 = months[10].days['11-24'].la!.entries[0]
    expect(nov24.text).toMatch(/^Memória sanctórum Andréæ Dũng Lạc, presbýteri, et sociórum, mártyrum\./)
    expect(nov24.text.length).toBeLessThan(600) // 117 位名单是脚注 4，不在正文里
    expect(nov24.notes![0].n).toBe(4)
  })

  it('has the Vietnamese names with their diacritics (OCR had eaten them: Nguyn, Trn, Minh Mng …)', () => {
    const joined = months.flatMap(month => Object.values(month.days)).flatMap(day => day.la!.entries.flatMap(entry => [entry.text, ...(entry.notes ?? []).map(note => note.la)])).join('\n')
    for (const bad of ['Nguyn', 'Minh Mng', 'Ngh An', 'Trnh Sâm', 'T Đúc', 'Xuong Điên', 'Nam Đinh'])
      expect(joined, bad).not.toContain(bad)
    for (const good of ['Nguyễn Khắc Tự', 'Vũ Văn Truật', 'Minh Mạng', 'Nam Định', 'Chợ Quán', 'Tự Đức', 'Nghệ An', 'Trịnh Sâm'])
      expect(joined, good).toContain(good)
  })

  it('restores known first entries', () => {
    const jan1 = months[0].days['01-01'].la!.entries[0].text
    expect(jan1.startsWith('In octáva Nativitátis Dómini')).toBe(true)
    const feb2 = months[1].days['02-02'].la!.entries[0].text
    expect(feb2.startsWith('Festum Præsentatiónis Dómini')).toBe(true)
    const jul24 = months[6].days['07-24'].la!.entries.find(entry => entry.n === 6)
    expect(jul24?.text.startsWith('Ardmóriæ in Momónia')).toBe(true)
  })
})
