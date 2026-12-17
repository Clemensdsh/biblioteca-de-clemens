import fs from 'node:fs'
import { describe, expect, it } from 'vitest'
import { splitZhPsalm } from '../liturgiaHorarum/align'
import { formatZh } from '../liturgiaHorarum/zhFormat'
import { pointBody } from './zhPsalm'
import { ZH_TONES } from './zhTones'

// Psalm 4 in both Chinese versions (rows of the site's data, public/data/liturgia-horarum/zh), tone VIII: the trial text
const data = JSON.parse(fs.readFileSync('features/psalmTone/fixtures/ps4.json', 'utf8')) as Record<string, Array<{ key: string, text: string, la: string }>>
const body = (version: string) => {
  const e = data[version][0]
  const formatted = formatZh(e.key, e.text, e.la)
  return splitZhPsalm(e.text, formatted.filter(l => l.cls === 'body').length).body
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
