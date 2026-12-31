import { describe, expect, it } from 'vitest'
import { carrySource } from './carrySource'
import type { Part } from './data'

const opt = (label: string, src?: string) => ({ label, block: label, ...(src ? { src } : {}) })
const choice = (name: string, srcs: Array<string | undefined>): Part => ({ choice: name, default: 0, options: srcs.map((s, i) => opt(`${name}${i}`, s)) })
// Fabianus' Lauds: hymn, reading, responsory (one pair), gospel antiphon (martyr, pope, pope-Vel), preces
const parts: Part[] = [
  { title: null, block: 'bio' },
  choice('赞美诗', ['martyr', 'pope']),
  choice('简短读经与短对答咏', ['martyr', 'pope']),
  choice('福音颂对经', ['martyr', 'pope', 'pope']),
  { title: 'x', block: 'x' },
  choice('祈求', ['martyr', 'pope']),
]

describe('carrySource', () => {
  it('a source picked in the first choice is taken by every choice below it', () => {
    expect(carrySource(parts, { 赞美诗: 1 }, 'pope', 1)).toEqual({ 赞美诗: 1, 简短读经与短对答咏: 1, 福音颂对经: 1, 祈求: 1 })
  })
  it('picking the first option of a source (not its Vel) in a choice that has two', () => {
    expect(carrySource(parts, {}, 'pope', 1).福音颂对经).toBe(1)
  })
  it('what is picked further down never changes the choices above it', () => {
    const next = carrySource(parts, { 赞美诗: 0, 简短读经与短对答咏: 0 }, 'pope', 3)
    expect(next).toEqual({ 赞美诗: 0, 简短读经与短对答咏: 0, 祈求: 1 })
  })
  it('a later pick of another source replaces the earlier carry only below it', () => {
    const afterPope = carrySource(parts, { 赞美诗: 1 }, 'pope', 1)
    expect(carrySource(parts, afterPope, 'martyr', 3)).toEqual({ 赞美诗: 1, 简短读经与短对答咏: 1, 福音颂对经: 1, 祈求: 0 })
  })
  it('choices without that source are left alone', () => {
    const mixed: Part[] = [choice('A', ['martyr', 'pope']), choice('B', [undefined, undefined]), choice('C', ['martyr'])]
    expect(carrySource(mixed, { B: 1 }, 'pope', 0)).toEqual({ B: 1 })
  })
})
