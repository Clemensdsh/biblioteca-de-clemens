// 把晨祷（与诵读日课）嵌进弥撒的结构（IGLH 94）：用占位 slot（hours-*）标出时辰片段的位置，由页面填入。
import type { OrdoItem, OrdoPart, OrdoSection, OrdoSlot } from '../missale/ordo'
import type { OpeningMode } from './rules'

export interface MassHoursOptions {
  /** 前面加诵读日课 */
  ol: boolean
  opening: OpeningMode
  /** 晨祷的祷词代替信友祷词（平日） */
  preces: boolean
  /** 前面加序经（放在最前：有诵读日课时在诵读日课前，否则在晨祷开头的赞美诗前） */
  inv?: boolean
}

const slot = (id: string, la: string, zh: string): OrdoSlot => ({ type: 'slot', id, la, zh, hint: '时辰礼仪' })
const part = (id: string, la: string, zh: string, items: OrdoItem[]): OrdoPart => ({ id, la, zh, items })

export function massWithHours(sections: OrdoSection[], o: MassHoursOptions): OrdoSection[] {
  const out: OrdoSection[] = []
  if (o.inv && (o.ol || o.opening === 'hymn')) {
    out.push({
      id: 'hours-inv', la: 'Invitatorium', zh: '序经',
      parts: [part('hours-inv', '', '', [slot('hours-inv', 'Invitatorium', '序经')])],
    })
  }
  if (o.ol) {
    out.push({
      id: 'hours-ol', la: 'Officium lectionis', zh: '诵读日课',
      parts: [part('hours-ol', '', '', [slot('hours-ol', 'Officium lectionis', '诵读日课')])],
    })
  }
  for (const section of sections) {
    if (section.id === 'ritus-initiales') {
      const parts: OrdoPart[] = []
      if (o.opening === 'hymn') {
        // 前面有序经或诵读日课时，开端词（“天主，求你快来救我”）已念过，只剩赞美诗
        const hymnOnly = o.ol || o.inv
        parts.push(hymnOnly
          ? part('hours-opening', 'Laudes matutinæ · Hymnus', '晨祷：赞美诗', [slot('hours-opening', 'Hymnus', '赞美诗')])
          : part('hours-opening', 'Laudes matutinæ · Versus introductorius et Hymnus', '晨祷：开端词与赞美诗', [slot('hours-opening', 'Hymnus', '赞美诗')]))
      }
      else {
        parts.push(...section.parts.filter(p => p.id === 'ritus-initiales'))
      }
      parts.push(part('hours-psalmodia', 'Laudes matutinæ · Psalmodia', '晨祷：圣咏吟唱', [slot('hours-psalmodia', 'Psalmodia', '圣咏吟唱')]))
      // 悔罪礼省略；“求主垂怜”视情形，保留；光荣颂、集祷经照旧
      parts.push(...section.parts.filter(p => p.id !== 'ritus-initiales' && p.id !== 'actus-paenitentialis'))
      out.push({ ...section, parts })
    }
    else if (section.id === 'liturgia-verbi' && o.preces) {
      out.push({
        ...section,
        parts: section.parts.map(p => p.id === 'oratio-universalis'
          ? { ...p, items: [slot('hours-preces', 'Preces', '晨祷的祷词（代替信友祷词）')] }
          : p),
      })
    }
    else if (section.id === 'ritus-communionis') {
      out.push({
        ...section,
        parts: section.parts.map((p) => {
          const slotAt = p.items.findIndex(i => i.type === 'slot' && i.id === 'post-communionem')
          if (slotAt < 0)
            return p
          // 撒加利亚赞歌放在“请大家祈祷”之前：赞歌念完，主祭才邀请大家祈祷，再念领圣体后经
          const invite = p.items.findIndex(i => i.type === 'rubric' && i.la.join(' ').startsWith('Deinde, stans ad altare'))
          const k = invite >= 0 && invite < slotAt ? invite : slotAt
          const items = [...p.items]
          items.splice(k, 0, slot('hours-benedictus', 'Canticum Zachariæ', '撒加利亚赞歌（Benedictus）'))
          return { ...p, items }
        }),
      })
    }
    else {
      out.push(section)
    }
  }
  return out
}
