import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { seasonDay } from './calendar'
import { sequenceFor, type SequenceData } from './sequentia'

const cel = (title_la: string, rank: string) => ({ title_la, rank })
const seq = (date: string, title: string, rank: string) => sequenceFor(seasonDay(date), cel(title, rank))

describe('继抒咏', () => {
  it('按礼仪日：复活节、五旬节必须，八日庆期、圣体圣血节、圣母忧苦随意，其余没有', () => {
    expect(seq('2026-04-05', 'DOMINICA PASCHÆ in Resurrectione Domini sollemnitas', 'solemnity')).toEqual({ id: 'victimae', required: true })
    expect(seq('2026-04-07', 'Feria tertia infra octavam Paschæ', 'solemnity')).toEqual({ id: 'victimae', required: false })
    expect(seq('2026-05-24', 'DOMINICA PENTECOSTES sollemnitas', 'solemnity')).toEqual({ id: 'veni', required: true })
    expect(seq('2026-06-04', 'SANCTISSIMI CORPORIS ET SANGUINIS CHRISTI sollemnitas', 'solemnity')).toEqual({ id: 'lauda', required: false })
    expect(seq('2026-09-15', 'Beatæ Mariæ Virginis Perdolentis memoria', 'memorial')).toEqual({ id: 'stabat', required: false })
    expect(seq('2026-07-12', 'Dominica XV per annum', 'sunday')).toBeUndefined()
    expect(seq('2026-04-04', 'Sabbato sancto', 'weekday')).toBeUndefined() // 复活前夕守夜礼没有继抒咏
    expect(seq('2026-04-02', 'Feria quinta', 'weekday')).toBeUndefined()
  })

  it('数据：四篇拉丁节数、万有真原中文齐全', () => {
    const { seqs } = JSON.parse(readFileSync('public/data/missale/proper/sequences.json', 'utf8')) as { seqs: Record<string, SequenceData> }
    expect(Object.keys(seqs).sort()).toEqual(['lauda', 'stabat', 'veni', 'victimae'])
    expect(Object.fromEntries(Object.entries(seqs).map(([k, v]) => [k, v.la.lines.length]))).toEqual({ victimae: 8, veni: 10, lauda: 24, stabat: 20 })
    for (const s of Object.values(seqs))
      expect(s.zh.wanyou?.lines.length).toBeGreaterThan(0)
    // 复活节、五旬节、圣体圣血节：中文与拉丁逐节同数（页面逐节对齐）
    expect(seqs.victimae.zh.wanyou!.lines.length).toBe(8)
    expect(seqs.veni.zh.wanyou!.lines.length).toBe(10)
    expect(seqs.lauda.zh.wanyou!.lines.length).toBe(24)
  })
})
