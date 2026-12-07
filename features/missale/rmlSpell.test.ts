import { describe, expect, it } from 'vitest'
// @ts-expect-error 离线脚本（.mjs），无类型声明
import { correctToken, fold } from '../../scripts/missale/rml-spell.mjs'

const lex = new Map<string, number>(['quæ', 'terræ', 'Iesus', 'Israel', 'discipulis', 'dóminus', 'ubi', 'iustitiæ', 'mille', 'mari', 'arcam', 'cumque', 'lætitiæ', 'sæculum', 'cæli', 'verbum'].map(w => [fold(w), 5]).concat([[fold('Filius'), 10]]) as Array<[string, number]>)
const fix = (t: string, count = Infinity) => correctToken(t, lex, count)?.fixed

describe('rml-spell 错字纠正', () => {
  it('系统性误识：æ→re、I→l、ci→d、ó→6', () => {
    expect(fix('qure')).toBe('quæ')
    expect(fix('terrre')).toBe('terræ')
    expect(fix('lesus')).toBe('Iesus')
    expect(fix('lsrael')).toBe('Israel')
    expect(fix('disdpulis')).toBe('discipulis')
    expect(fix('d6minus')).toBe('dóminus')
    expect(fix('uhi')).toBe('ubi')
    expect(fix('iustitire')).toBe('iustitiæ')
  })
  it('词表里没有的真词不被改成别的词（mille、mari、arcam 不动；词表已有的词不动）', () => {
    expect(fix('mille')).toBeUndefined()
    expect(fix('mari')).toBeUndefined()
    expect(fix('cumque')).toBeUndefined()
    expect(fix('Iesus')).toBeUndefined()
  })
  it('无歧义转换不查词表：词首 prre-、lret-、crel-', () => {
    expect(fix('prredicans')).toBe('prædicans')
    expect(fix('crelorum')).toBe('cælorum')
  })
  it('宽松规则只对全书仅出现 1 次的词：Fllius→Filius，出现 2 次不改', () => {
    expect(fix('Fllius', 1)).toBe('Filius')
    expect(fix('Fllius', 2)).toBeUndefined()
  })
  it('OCR 标记碎片（带撇号）不动', () => {
    expect(fix("Il'")).toBeUndefined()
  })
})
