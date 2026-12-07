// 受难史（Pass|Mt/Mc/Lc/Io）的显示辅助：角色标记、可选的“式”。数据见 scripts/missale/build-passion.mjs 与 readings/passion.json。
import type { PassionForm, PassionRole } from './readings'

const MARK: Record<PassionRole, string> = { '+': '†', 'C': 'C.', 'S': 'S.', 'P': 'O.' }
const NAME: Record<PassionRole, string> = { '+': '基督', 'C': '叙述者', 'S': '个人（司祭长、比拉多等）', 'P': '群众' }
export const passionRoleMark = (r: PassionRole): string => MARK[r]
export const passionRoleName = (r: PassionRole): string => NAME[r]

/**
 * 可选的“式”：拉丁与各家中文所有式的并集，长式在前。圣周五若望受难史只有长式（标签“全文”），此时只有一个选项，页面不显示选择。
 * 标签取第一个能提供的（中文的“长式/短式/全文”）。
 */
export function passionFormOptions(la: PassionForm[] | undefined, zh: Array<PassionForm[] | undefined>): Array<{ id: 'long' | 'short', label: string }> {
  const seen = new Map<'long' | 'short', string>()
  for (const forms of [...zh, la]) {
    for (const f of forms ?? []) {
      if (!seen.has(f.id))
        seen.set(f.id, f.label)
    }
  }
  return (['long', 'short'] as const).filter(id => seen.has(id)).map(id => ({ id, label: seen.get(id)! }))
}
