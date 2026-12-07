import { describe, expect, it } from 'vitest'
import { evangelistaOf, keysOf, massesFor, parseLongShort, ReadingLoader, resolveReadings, type DayReadings, type ReadingEntry } from './readings'

describe('parseLongShort（中文福音首行）', () => {
  it('短式另有出处', () => {
    expect(parseLongShort('长式（短式：玛1:18-25)')).toMatchObject({ form: 'long', shortRef: '玛1:18-25' })
    expect(parseLongShort('長式（短式：廿一1-14）')).toMatchObject({ shortRef: '廿一1-14' })
    expect(parseLongShort('長式（短式1-10）')).toMatchObject({ shortRef: '1-10' })
    expect(parseLongShort('长式（短式:1-10)')).toMatchObject({ shortRef: '1-10' })
  })
  it('短式＝念【】里的内容', () => {
    expect(parseLongShort('长式（短式：念【】里的内容。）')).toMatchObject({ bracket: 'inside' })
    expect(parseLongShort('長式（短式：35-40 念【 】內經文）')).toMatchObject({ bracket: 'inside' })
  })
  it('只写“长式”', () => {
    expect(parseLongShort('长式')).toEqual({ form: 'long', note: '长式' })
  })
  it('非长短式行不识别', () => {
    expect(parseLongShort('恭读圣路加福音 12:32-48')).toBeUndefined()
    expect(parseLongShort('（短式由此开始）')).toBeUndefined()
  })
})

const entry = (head: string): ReadingEntry => ({ la: { head }, zh: {} })
const day: DayReadings = {
  wanyou: [{ s: [{ slot: 'lectio-1', key: 'Is|2.1-5' }, { slot: 'evangelium', key: 'Mt|24.37-44', alt: ['Mt|24.42-44'] }] }],
  taiwan: [{ s: [{ slot: 'lectio-1', key: 'Is|2.1-5' }] }],
}

describe('读经选取', () => {
  it('massesFor：按所选中文版本取出处列表，缺则用另一家', () => {
    expect(massesFor(day, 'taiwan')?.from).toBe('taiwan')
    expect(massesFor(day, 'both')?.from).toBe('wanyou')
    expect(massesFor({ taiwan: day.taiwan }, 'wanyou')?.from).toBe('taiwan')
    expect(massesFor(undefined, 'both')).toBeUndefined()
  })
  it('keysOf 含备选；resolveReadings 取不到的位置不返回', () => {
    const masses = day.wanyou!
    expect(keysOf(masses)).toEqual(['Is|2.1-5', 'Mt|24.37-44', 'Mt|24.42-44'])
    const got = resolveReadings(masses[0], new Map([['Is|2.1-5', entry('Léctio libri Isaíæ')], ['Mt|24.42-44', entry('x')]]))
    expect(Object.keys(got)).toEqual(['lectio-1'])
    const got2 = resolveReadings(masses[0], new Map([['Mt|24.37-44', entry('y')], ['Mt|24.42-44', entry('x')]]))
    expect(got2.evangelium?.[0].alts.map(a => a.key)).toEqual(['Mt|24.42-44'])
  })
  it('同一位置多篇按顺序；福音书名映射', () => {
    const mass = { s: [{ slot: 'lectio-2' as const, key: 'a' }, { slot: 'lectio-2' as const, key: 'b' }] }
    const got = resolveReadings(mass, new Map([['a', entry('1')], ['b', entry('2')]]))
    expect(got['lectio-2']?.map(r => r.key)).toEqual(['a', 'b'])
    expect(evangelistaOf('Lc|21.25.28')).toBe('evangelista-3')
    expect(evangelistaOf('Io|1.1.18')).toBe('evangelista-4')
    expect(evangelistaOf(undefined)).toBeUndefined()
  })
})

describe('ReadingLoader', () => {
  const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } })
  it('day：按年读取；文件不存在时返回 undefined（页面保持空位）', async () => {
    const calls: string[] = []
    const f = (async (url: string) => {
      calls.push(url)
      return url.endsWith('days/2025.json') ? json({ '2025-12-01': day }) : new Response('', { status: 404 })
    }) as unknown as typeof fetch
    const loader = new ReadingLoader(f)
    expect((await loader.day('2025-12-01'))?.wanyou?.length).toBe(1)
    expect(await loader.day('2019-01-01')).toBeUndefined()
  })
  it('entries：按 index 找文件组并只取要的键', async () => {
    const f = (async (url: string) => {
      if (url.endsWith('index.json')) return json({ 'Is|2.1-5': 'Is', 'Mt|24.37-44': 'Mt' })
      if (url.endsWith('/Is.json')) return json({ 'Is|2.1-5': entry('A'), 'Is|9.1': entry('B') })
      return new Response('', { status: 404 })
    }) as unknown as typeof fetch
    const got = await new ReadingLoader(f).entries(['Is|2.1-5'])
    expect([...got.keys()]).toEqual(['Is|2.1-5'])
  })
})
