import fs from 'node:fs'
import { describe, expect, it } from 'vitest'
import { formatZh } from '../liturgiaHorarum/zhFormat'
import fsx from 'node:fs'
import { applyZhOverrides, makeZhEntry } from './overrides'
import type { OverrideFile } from './overrides'
import { pointBody } from './zhPsalm'
import { ZH_TONES } from './zhTones'

// Psalm 4 in both Chinese versions (rows of the site's data, public/data/liturgia-horarum/zh), tone VIII: the trial text
const data = JSON.parse(fs.readFileSync('features/psalmTone/fixtures/ps4.json', 'utf8')) as Record<string, Array<{ key: string, text: string, la: string }>>
const body = (version: string) => {
  const e = data[version][0]
  const formatted = formatZh(e.key, e.text, e.la)
  return formatted.filter(l => l.cls === 'body').map(l => l.text)
}

describe('Psalm 4, tone VIII (the trial)', () => {
  it.each([['hkdlc', '香港本'], ['wanyou', '万有真原']])('%s: where each part falls, verse by verse', (version) => {
    const r = pointBody(body(version), ZH_TONES[7], { startEveryVerse: false })
    const parts = r.rows.map(row => (row.parts ? `${row.parts.start}|${row.parts.flex}|${row.parts.mediant}|${row.parts.term}` : `✗ ${row.issues.join(';')}`))
    expect(parts).toEqual([
      version === 'hkdlc' ? '公義||了我|安慰了我' : '公义||了我|安慰了我',
      version === 'hkdlc' ? '||憫我|我的祈禱' : '||悯我|我的祈祷',
      ...(version === 'hkdlc'
        ? ['||何時|何時停止', '||僕人|他就俯允', '||作惡|捫心思過', '||祭物|信靠上主', '||幸福|顯示慈顔', '||歡喜|美酒滿溢', '||入睡|平安順遂', '||聖神|永遠亞孟']
        : ['||何时|何时停止', '||仆人|他就俯允', '||作恶|扪心思过', '||祭物|信靠上主', '||幸福|显示慈颜', '||欢喜|美酒满溢', '✗ 没有中止（* ※）', '||圣神|永远阿们']),
    ])
  })

  it('only the 万有真原 text has a verse without a mediant (verse 9); neither has a verse with two, a short half or a flex', () => {
    const hk = pointBody(body('hkdlc'), ZH_TONES[7], { startEveryVerse: false })
    const wy = pointBody(body('wanyou'), ZH_TONES[7], { startEveryVerse: false })
    expect(hk.notes.filter(n => n.kind === 'issue')).toEqual([])
    expect(wy.notes.filter(n => n.kind === 'issue')).toEqual([{ verse: 9, kind: 'issue', text: '没有中止（* ※）' }])
    for (const r of [hk, wy])
      expect(r.rows.every(row => !row.parts || row.parts.flex === '')).toBe(true)
  })

  it('warns once, on verse 1: 了 is on the last two characters of its termination', () => {
    for (const v of ['hkdlc', 'wanyou'])
      expect(pointBody(body(v), ZH_TONES[7], { startEveryVerse: false }).notes.filter(n => n.kind === 'warning')).toEqual([{ verse: 1, kind: 'warning', text: '「了」落在终止式末两字' }])
  })

  it('"every verse" puts the start on all of them', () => {
    const r = pointBody(body('hkdlc'), ZH_TONES[7], { startEveryVerse: true })
    expect(r.rows.filter(row => row.parts).map(row => row.parts!.start)).toEqual(['公義', '上主', '世人', '要知', '你們', '要奉', '許多', '你曾', '上主', '願光'])
  })
})

describe('manual edit data for the Chinese text (public/data/psalm-tones/overrides.json)', () => {
  const file = JSON.parse(fsx.readFileSync('public/data/psalm-tones/overrides.json', 'utf8')) as OverrideFile
  const opts = { startEveryVerse: false }

  it('万有真原 Psalm 4 verse 9 gets the mediant the 香港本 has, at the same place, without changing the text', () => {
    const wy = body('wanyou')
    const applied = applyZhOverrides('wanyou', 'ZALM4', wy, file.zh)
    expect(applied.applied).toHaveLength(1)
    expect(applied.applied[0].basis).toMatch(/香港本/)
    expect(applied.lines[17]).toBe('上主，我一躺下，就安然入睡，※')
    expect(wy[17]).toBe('上主，我一躺下，就安然入睡，') // the source text is as it was
    const r = pointBody(wy, ZH_TONES[7], opts, applied)
    expect(r.notes.filter(n => n.kind === 'issue')).toEqual([])
    expect(r.rows[8].parts).toMatchObject({ mediant: '入睡', term: '平安顺遂' })
    // and the same two parts as the 香港本 gives to its verse 9
    expect(pointBody(body('hkdlc'), ZH_TONES[7], opts).rows[8].parts).toMatchObject({ mediant: '入睡', term: '平安順遂' })
  })

  it('every Chinese entry fits the text of the data now (same version, psalm, lines, hash)', () => {
    for (const entry of file.zh) {
      const text = body(entry.version)
      expect(applyZhOverrides(entry.version, entry.psalm, text, [entry]).applied, `${entry.version} ${entry.psalm} lines ${entry.from}-${entry.to}`).toHaveLength(1)
      expect(entry.basis, 'an entry says why').toBeTruthy()
    }
  })

  it('does not apply an entry to a changed text, and reports it as stale', () => {
    const wy = body('wanyou').map(l => l.replace('安然入睡', '安然入眠'))
    const applied = applyZhOverrides('wanyou', 'ZALM4', wy, file.zh)
    expect(applied.applied).toEqual([])
    expect(applied.stale).toHaveLength(1)
    expect(pointBody(wy, ZH_TONES[7], opts, applied).notes.filter(n => n.kind === 'issue')).toHaveLength(1) // verse 9 stays unpointed
  })

  it('does not apply it to the other version or another psalm', () => {
    expect(applyZhOverrides('hkdlc', 'ZALM4', body('hkdlc'), file.zh).applied).toEqual([])
    expect(applyZhOverrides('wanyou', 'ZALM5', body('wanyou'), file.zh).applied).toEqual([])
  })

  it('a part placed by hand wins over the rules: the termination moved two characters back, the start by hand', () => {
    const wy = body('wanyou')
    const entry = makeZhEntry('wanyou', 'ZALM4', wy, 3, 3, { place: { term: { line: 3, char: 2 }, start: { line: 3, char: 0 } }, basis: 'test' })
    const applied = applyZhOverrides('wanyou', 'ZALM4', wy, [entry])
    const row = pointBody(wy, ZH_TONES[7], opts, applied).rows[0]
    expect(row.manual).toBe(true)
    expect(row.parts).toMatchObject({ start: '我在', term: '困苦中你' })
  })

  it('a place that falls outside its verse is reported, not guessed', () => {
    const wy = body('wanyou')
    const entry = makeZhEntry('wanyou', 'ZALM4', wy, 3, 3, { place: { term: { line: 3, char: 9 } }, basis: 'test' })
    const r = pointBody(wy, ZH_TONES[7], opts, applyZhOverrides('wanyou', 'ZALM4', wy, [entry]))
    expect(r.notes.some(n => n.kind === 'issue' && /手动位置/.test(n.text))).toBe(true)
  })
})