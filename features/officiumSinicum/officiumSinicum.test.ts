import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { loadOldRiteDay } from '../dies/oldRite'
import { annualFor, easter, firstAdventSunday, isHolyDayOfObligation, mysteriesFor, type RiteDay, seasonOf, weeklyIndexFor } from './calendar'
import { type AnnualIndex, type AnnualSection, applyAnnualRules, blockOf, buildRosary, dropOutOfSeason, insertBefore, splitRosary, type Yaojing } from './data'
import { move, presetLayout, watchOf } from './modules'

const ROOT = 'public/data/officium-sinicum'
const yaojing = JSON.parse(readFileSync(`${ROOT}/yaojing.json`, 'utf8')) as Yaojing
const annualIndex = JSON.parse(readFileSync(`${ROOT}/annual/index.json`, 'utf8')) as AnnualIndex
const titleOf = (runs: [string, string][]) => runs.map(r => r[1]).join('')

describe('calendar', () => {
  it('computes Easter and Advent', () => {
    expect(easter(2026)).toBe('2026-04-05')
    expect(easter(2027)).toBe('2027-03-28')
    expect(firstAdventSunday(2026)).toBe('2026-11-29')
    expect(firstAdventSunday(2027)).toBe('2027-11-28')
  })

  it('marks Lent and Paschal time (1962)', () => {
    expect(seasonOf('2026-02-18').lent).toBe(true) // Ash Wednesday
    expect(seasonOf('2026-02-17').lent).toBe(false)
    expect(seasonOf('2026-04-05').paschal).toBe(true)
    expect(seasonOf('2026-05-30').paschal).toBe(true) // Saturday after Pentecost
    expect(seasonOf('2026-05-31').paschal).toBe(false)
    expect(seasonOf('2026-03-28').ashes).toBe(true) // eve of Palm Sunday
    expect(seasonOf('2026-03-29').palms).toBe(true)
  })

  it('assigns the weekly prayer and rosary', () => {
    expect(weeklyIndexFor('2026-12-28')).toBe(1) // Monday: 炼灵
    expect(weeklyIndexFor('2026-03-06')).toBe(6) // Friday in Lent: 苦难
    expect(weeklyIndexFor('2026-06-19')).toBe(5) // Friday: 圣心
    expect(weeklyIndexFor('2026-12-26')).toBe(7)
    // 《要经汇集》：二、七欢喜，五光明，三、六痛苦，四、主日荣福
    expect(mysteriesFor('2026-12-28')).toBe('欢喜')
    expect(mysteriesFor('2026-12-29')).toBe('痛苦')
    expect(mysteriesFor('2026-12-30')).toBe('荣福')
    expect(mysteriesFor('2026-12-31')).toBe('光明')
    expect(mysteriesFor('2027-01-01')).toBe('痛苦')
    expect(mysteriesFor('2027-01-02')).toBe('欢喜')
    expect(mysteriesFor('2027-01-03')).toBe('荣福')
  })

  it('finds the 周年瞻礼经 sections of a day', () => {
    expect(annualFor('2026-03-19').map(m => m.title)).toEqual(['大聖若瑟'])
    expect(annualFor('2026-04-05').map(m => m.title)).toEqual(['耶穌復活', '主日經'])
    expect(annualFor('2026-12-25').map(m => m.title)).toHaveLength(3)
    expect(annualFor('2026-11-01').map(m => m.title)).toEqual(['諸聖瞻禮', '主日經'])
    expect(annualFor('2026-02-18').map(m => m.title)).toEqual(['聖灰禮儀', '眞福文主教伯多祿與若瑟張大鵬等致命'])
    expect(annualFor('2026-10-25').map(m => m.title)).toEqual(['耶穌君王', '主日經'])
    expect(annualFor('2026-12-28').map(m => m.title)).toEqual(['諸聖嬰孩致命'])
    expect(annualFor('2026-12-29')).toEqual([])
  })

  it('every title it can return is a section of the data', () => {
    const titles = new Set(annualIndex.sections.map(s => s.title))
    for (let n = 0; n < 366 * 2; n++) {
      const day = new Date(Date.UTC(2026, 0, 1 + n)).toISOString().slice(0, 10)
      for (const match of annualFor(day))
        expect(titles.has(match.title), `${day} ${match.title}`).toBe(true)
    }
  })
})

describe('rules inside a 周年瞻礼经 section', () => {
  const section = (title: string) => {
    const n = annualIndex.sections.find(s => s.title === title)!.n
    return JSON.parse(readFileSync(`${ROOT}/annual/${n}.json`, 'utf8')) as AnnualSection
  }
  const headings = (items: { k: string, runs: [string, string][] }[]) => items.filter(it => it.k === 'h2').map(it => titleOf(it.runs))

  it('keeps only the day’s apostle prayer', () => {
    const match = annualFor('2026-11-30').find(m => m.title === '諸聖宗徒')!
    const h = headings(applyAnnualRules(section('諸聖宗徒').items, match) as never)
    expect(h).toContain('聖安德肋宗徒祝文')
    expect(h).not.toContain('聖多默宗徒祝文')
    expect(h).not.toContain('諸聖宗徒祝文')
    expect(h).toContain('向爲道致命聖人誦')
    expect(h.at(-1)).toBe('五謝禮')
    // leap year: St Matthias on 02-25
    expect(annualFor('2028-02-25').find(m => m.title === '諸聖宗徒')?.branch?.keep).toBe('聖瑪弟亞宗徒祝文')
    expect(annualFor('2028-02-24').some(m => m.title === '諸聖宗徒')).toBe(false)
  })

  it('drops the martyrs prayer on St John’s day', () => {
    const match = annualFor('2026-12-27').find(m => m.title === '諸聖宗徒')!
    const h = headings(applyAnnualRules(section('諸聖宗徒').items, match) as never)
    expect(h).toContain('聖史若望宗徒祝文')
    expect(h).not.toContain('向爲道致命聖人誦')
  })

  it('places Our Lady of China and St Joseph patron', () => {
    expect(annualFor('2026-05-31').map(m => m.title)).toContain('諸寵中保中華聖母')
    expect(annualFor('2026-04-22').map(m => m.title)).toEqual(['若瑟主保']) // Easter 04-05 + 17
  })

  it('Seven Sorrows on a Sunday: Sunday prayers with the Seven Sorrows inserted', () => {
    const [first] = annualFor('2030-09-15')
    expect(first.title).toBe('主日經')
    const sunday = section('主日經').items
    const extra = blockOf(section('聖母七苦').items, first.insert!.heading)
    expect(extra.length).toBeGreaterThan(5)
    const h = headings(insertBefore(sunday, first.insert!.before, extra) as never)
    expect(h.indexOf('聖母刺心七苦經')).toBe(h.indexOf('七祈求') - 1)
  })

  it('St Mark: 大祈禱 with St Mark’s prayers before 七祈求', () => {
    const [first] = annualFor('2026-04-25')
    expect(first.title).toBe('大祈禱')
    const extra = blockOf(section('聖史瑪爾谷').items, first.insert!.heading)
    const h = headings(insertBefore(section('大祈禱').items, first.insert!.before, extra) as never)
    expect(h.indexOf('聖史瑪爾谷祝文')).toBe(h.indexOf('七祈求') - 1)
    expect(h.filter(t => t === '七祈求')).toHaveLength(1)
  })

  it('建定聖體大禮 has its 欽敬聖體仁愛經 text under its heading', () => {
    const items = section('建定聖體大禮').items
    const i = items.findIndex(it => it.k === 'h2' && titleOf(it.runs as [string, string][]) === '欽敬聖體仁愛經')
    expect(items[i + 1].k).toBe('p')
  })

  it('Mother of God not on a Sunday: no 向聖母瑪利亞誦', () => {
    const match = annualFor('2026-10-11')[0] // Sunday
    expect(match.omit).toBeUndefined()
    const weekdayMatch = annualFor('2027-10-11')[0]
    const h = headings(applyAnnualRules(section('聖母爲天主之母').items, weekdayMatch) as never)
    expect(h).not.toContain('向聖母瑪利亞誦')
  })
})

describe('周年瞻礼 by the 1962 calendar (officium-engine)', () => {
  const DIR = 'public/data/officium1962/bundles/1960'
  const fetchLocal = (async (input: RequestInfo | URL) => {
    const rel = String(input).replace(/\?.*$/, '').replace(/^.*\/bundles\/1960\//, '')
    const path = `${DIR}/${rel}`
    return existsSync(path) ? new Response(readFileSync(path, 'utf8'), { status: 200 }) : new Response('nf', { status: 404 })
  }) as never
  const rite = async (date: string): Promise<RiteDay> => {
    const day = await loadOldRiteDay(date, { baseUrl: '/data/officium1962/bundles/1960', fetch: fetchLocal })
    return { title: day.title, commemorationsZh: day.commemorationsZh }
  }
  const titles = async (date: string) => annualFor(date, await rite(date)).map(m => m.title)

  it('every title it returns over a year is a section of the data', async () => {
    const known = new Set(annualIndex.sections.map(s => s.title))
    for (let n = 0; n < 365; n++) {
      const day = new Date(Date.UTC(2027, 0, 1 + n)).toISOString().slice(0, 10)
      for (const m of annualFor(day, await rite(day)))
        expect(known.has(m.title), `${day} ${m.title}`).toBe(true)
    }
  }, 120000)

  it('follows transfers', async () => {
    expect(await titles('2024-03-25')).not.toContain('聖母領報') // Holy Monday
    expect((await titles('2024-04-08'))[0]).toBe('聖母領報')
    expect((await titles('2027-04-05'))[0]).toBe('聖母領報')
  })

  it('a Sunday over a feast: Sunday prayers first, the feast as commemoration', async () => {
    const day = annualFor('2026-10-11', await rite('2026-10-11'))
    expect(day[0].title).toBe('主日經')
    expect(day.find(m => m.title === '聖母爲天主之母')?.note).toContain('纪念')
    const john = annualFor('2026-12-27', await rite('2026-12-27'))
    expect(john[0].title).toBe('主日經')
    expect(john.find(m => m.title === '諸聖宗徒')?.omit).toEqual(['向爲道致命聖人誦'])
  })

  it('Seven Sorrows commemorated on a Sunday', async () => {
    const day = annualFor('2030-09-15', await rite('2030-09-15'))
    expect(day[0].title).toBe('主日經')
    expect(day[0].insert?.heading).toBe('聖母刺心七苦經')
    expect(day.filter(m => m.title === '主日經')).toHaveLength(1)
  })

  it('keeps rule-based and local sections', async () => {
    expect(await titles('2026-03-27')).toEqual(expect.arrayContaining(['聖母痛苦']))
    expect(await titles('2026-03-27')).not.toContain('聖母七苦')
    expect(await titles('2026-04-22')).toContain('若瑟主保')
    expect(await titles('2026-05-31')).toEqual(['天主聖三', '諸寵中保中華聖母', '主日經'])
    expect(await titles('2026-12-25')).toHaveLength(3)
    expect((await titles('2026-11-30'))[0]).toBe('諸聖宗徒')
  })

  it('St Mark and the Greater Litany', async () => {
    const day = annualFor('2026-04-25', await rite('2026-04-25'))
    expect(day[0].title).toBe('大祈禱')
    expect(day[0].insert?.section).toBe('聖史瑪爾谷')
  })

  it('holy days of obligation (China 1924) bring the Way of the Cross', async () => {
    expect(isHolyDayOfObligation(await rite('2026-03-19'))).toBe(true)
    expect(isHolyDayOfObligation(await rite('2026-06-29'))).toBe(false)
    expect(presetLayout('noon', '2026-08-15', await rite('2026-08-15')).active).toContain('via')
    expect(presetLayout('morning', '2026-02-20').active).toEqual(['office', 'seasonal', 'annual'])
  })
})

describe('data', () => {
  it('has the eight weekly prayers and four mystery sets', () => {
    expect(yaojing.weekly.map(g => g.title)).toHaveLength(8)
    expect(yaojing.weekly[0].title).toContain('主日')
    expect(yaojing.weekly[6].title).toContain('四旬期')
    const { sets, after } = splitRosary(yaojing.rosary)
    expect(sets.map(g => g.title)).toEqual(['【欢喜五端】', '【光明五端】', '【痛苦五端】', '【荣福五端】'])
    expect(sets.every(g => g.items.filter(it => it.k === 'h2').length === 5)).toBe(true)
    expect(titleOf(after[0].runs as [string, string][])).toBe('奉事圣母经')
  })

  it('expands 三钟经 “万福一遍后同” with three Hail Marys', () => {
    const hail = (items: typeof yaojing.angelus) => items.filter(it => it.sup && titleOf(it.runs as [string, string][]).startsWith('万福玛利亚')).length
    expect(hail(yaojing.angelus)).toBe(3)
    expect(hail(yaojing.morning)).toBe(3)
  })

  it('builds the full rosary', () => {
    const { sets } = splitRosary(yaojing.rosary)
    const items = buildRosary(yaojing, sets[0], 'salve', false)
    const text = items.map(it => titleOf(it.runs as [string, string][]))
    const h1 = items.filter(it => it.k === 'h1').map(it => titleOf(it.runs as [string, string][]))
    expect(h1).toEqual(['起经', '欢喜五端', '结束', '附诵'])
    expect(text.filter(t => t === '天主经一遍、圣母经十遍、圣三光荣颂一遍')).toHaveLength(5)
    expect(text.filter(t => t.startsWith('吁！吾耶稣'))).toHaveLength(5)
    expect(text.some(t => t.startsWith('念玫瑰经时'))).toBe(false)
    expect(text.some(t => t.startsWith('呼吁法蒂玛'))).toBe(false)
    expect(text).toContain('奉事圣母经')
    // the decade comes after 求 of each mystery
    const firstDecade = text.indexOf('天主经一遍、圣母经十遍、圣三光荣颂一遍')
    expect(text[firstDecade - 1].startsWith('求')).toBe(true)
    expect(buildRosary(yaojing, sets[0], 'litany', true).some(it => titleOf(it.runs as [string, string][]).startsWith('呼吁法蒂玛'))).toBe(true)
  })

  it('keeps one of 三钟经 / 圣母喜乐经 in the morning prayer', () => {
    const titles = (paschal: boolean) => dropOutOfSeason(yaojing.morning, paschal).filter(it => it.k === 'h2').map(it => titleOf(it.runs.filter(r => r[0] !== 'r') as [string, string][]))
    expect(titles(false)).toContain('三钟经')
    expect(titles(false)).not.toContain('圣母喜乐经')
    expect(titles(true)).toContain('圣母喜乐经')
    expect(titles(true)).not.toContain('三钟经')
  })

  it('evening prayer ends with the book rubric and has the commandments supplied', () => {
    expect(titleOf(yaojing.evening.at(-1)!.runs as [string, string][])).toContain('不准擅加他经')
    expect(yaojing.evening.some(it => it.sup)).toBe(true)
  })
})

describe('presets', () => {
  it('chooses the watch by hour', () => {
    expect(watchOf(6)).toBe('morning')
    expect(watchOf(12)).toBe('noon')
    expect(watchOf(20)).toBe('evening')
    expect(watchOf(2)).toBe('evening')
  })

  it('lays out the public forms', () => {
    expect(presetLayout('evening', '2026-12-28').active).toEqual(['angelus', 'office'])
    expect(presetLayout('morning', '2026-12-27').active).toEqual(['office', 'annual']) // Sunday
    expect(presetLayout('morning', '2026-12-29').active).toEqual(['office'])
    expect(presetLayout('noon', '2026-12-28').active).toEqual(['angelus', 'weekly', 'rosary'])
    expect(presetLayout('noon', '2026-03-06').active).toEqual(['angelus', 'weekly', 'rosary', 'via'])
    expect(presetLayout('noon', '2026-12-28').reserve).not.toContain('seasonal')
    expect(presetLayout('noon', '2026-03-06').reserve).toContain('seasonal')
  })

  it('moves a module between rows', () => {
    const layout = presetLayout('evening', '2026-12-28')
    const next = move(layout, 'rosary', 'active', 1)
    expect(next.active).toEqual(['angelus', 'rosary', 'office'])
    expect(next.reserve).not.toContain('rosary')
    expect(move(next, 'office', 'reserve', 0).reserve[0]).toBe('office')
  })
})
