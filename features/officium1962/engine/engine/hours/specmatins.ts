// Synced from officium-engine/src/engine/hours/specmatins.ts via tools/bundle/sync-to-site.ts.
// Port of divinum-officium (commit 515a213f) web/cgi-bin/horas/specmatins.pl for
// Rubrics 1960, Latin, no GABC, $nonumbers false, $votive 'Hodie'.
import { B_START, perlNum as n, perlSplit, perlStr as s, perlTrue as t } from '../../do/perl'
import type { Sections } from '../../do/setupstring'
import { HASHREF_KEY, type PV } from '../state'
import { chompd, setfont } from './horas'
import { Specprima } from './specprima'
import { replaceFirstAtEnd } from './texttools'

const split = (sep: RegExp, v: PV) => perlSplit(s(v), sep)
const rx = (re: RegExp, v: PV) => re.test(s(v))

const LT1960_DEFAULT = 0
const LT1960_FERIAL = 1
const LT1960_SUNDAY = 2
const LT1960_SANCTORAL = 3
const LT1960_OCTAVEII = 4

/** Perl `split("\n", $str, 2)`: keeps trailing newline/empty second field; empty string -> [undef, undef] */
function split2nl(v: PV): [PV, PV] {
  const str = s(v)
  if (!str) return [undefined, undefined]
  const idx = str.indexOf('\n')
  return idx < 0 ? [str, undefined] : [str.slice(0, idx), str.slice(idx + 1)]
}

export class Specmatins extends Specprima {
  /** package global `$ltype1960` set in lectio() and read in contract_scripture() */
  ltype1960 = LT1960_DEFAULT

  /** invitatorium($lang) */
  override invitatorium(): void {
    const st = this.st
    const invitH = this.ss('Psalterium/Special/Matutinum Special.txt')
    let name = this.gettempora('Invitatorium')
    if (t(name)) {
      name = `Invit ${name}`
      this.comment = 1
    }
    else {
      name = 'Invit'
      this.comment = 0
    }
    let i = /^Invit$/iu.test(name) ? n(st.dayofweek) : 0
    if (i === 0 && /^Invit$/iu.test(name) && (st.month < 4 || (t(s(st.monthday)) && rx(/^1[0-9][0-9]-/u, st.monthday)))) {
      i = 7
    }
    const invit = split(/\n/u, invitH[name])
    let ant = chompd(invit[i])
    const [w, c] = this.getproprium('Invit', 1)
    if (t(w)) {
      ant = chompd(w)
      this.comment = c
    }
    this.setcomment(this.label, 'Source', this.comment, this.tt.translate('Antiphona'))

    ant = ant.replace(/^[^\n]*?=\s*/u, '')
    ant = chompd(ant)
    ant = `Ant. ${ant}`
    ant = this.postprocessAnt(ant)
    const antParts = split(/\*/u, ant)
    const ant2 = `Ant. ${s(antParts[1])}`

    const fname = this.checkfile('Psalterium/Invitatorium.txt')
    const a = this.doRead(fname)
    if (a.length) {
      let txt = a.join('\n')
      if (rx(/Invit2/iu, st.rule)) {
        txt = txt.replace(/ \*[^\n]*?(\(::\)\})?$/mu, (_m, g1?: string) => ` ${g1 ?? ''}`)
      }
      else if (rx(/Quad[56]/iu, st.dayname[0]) && rx(/tempora/iu, st.winner) && !rx(/Gloria responsory|Invit6/iu, st.rule)) {
        txt = txt.replace(/&Gloria/u, '&Gloria2')
        txt = txt.replace(/^(v\.|\{\([cf][1-4]b?\))\s*[^\n]* \^ ([^\n])/mu, (_m, g1: string, g2: string) => `${g1} ${g2.toUpperCase()}`)
        txt = txt.replace(/\$ant2\s*(?=\$)/u, '')
      }
      else if (!t(w) && n(st.dayofweek) === 1 && !(t(s(st.winnerH.Invit)) || t(s(st.communeH.Invit))) && rx(/(Epi|Pent|Quadp)/iu, st.dayname[0])) {
        txt = txt.replace(/^(v\.|\{\([cf][1-4]b?\))\s*[^\n]* \+ ([^\n])/mu, (_m, g1: string, g2: string) => `${g1} ${g2.toUpperCase()}`)
      }
      else if (rx(/Invit5/iu, st.rule)) {
        txt = txt.replace(/^(v\.|\{\([cf][1-4]b?\))\s*[^\n]* = ([^\n])/mu, (_m, g1: string, g2: string) => `${g1} ${g2.toUpperCase()}`)
      }
      else if (rx(/Invit6/iu, st.rule)) {
        txt = txt.replace(/&Gloria/u, '&Gloria2')
        txt = txt.replace(/\$ant\s*(?=&)/u, '')
        txt = txt.replace(/\$ant2\s*(?=\$)/u, '')
        txt = txt.replace(/_([^\n]*)(.) _ [^\n]*/mu, '$1.\nAnt. $1')
      }
      txt = txt.replace(/[+*^=_] /gu, '')
      txt = txt.replace(/\$ant2/gu, () => ant2)
      txt = txt.replace(/\$ant/gu, () => ant)
      this.s.push(txt)
    }
    else {
      st.error += `${fname} cannot open`
    }
  }

  /** hymnusmatutinum($lang) */
  override hymnusmatutinum(): [PV, string] {
    const st = this.st
    let hymn: PV = ''
    let name = 'Hymnus'
    if (!('Hymnus Matutinum' in st.winnerH)) name += this.checkmtv()
    let [h, c]: [string, number] = this.getproprium(`${name} Matutinum`, 1)
    if (t(h)) {
      if (this.hymnFlag('2') || this.hymnFlag('3')) {
        const [h1] = this.getproprium(`${name} Vespera`, 1)
        h = h1
      }
      else if (this.hymnFlag('1')) {
        const [h1] = this.getproprium(`${name} Vespera`, 1)
        h = h.replace(/^(v. )/u, '')
        h = h1.replace(/_(?![\s\S]*_)[\s\S]*/u, () => `_\n${h}`)
      }
      hymn = h
      this.comment = c
    }
    else {
      this.ss('Psalterium/Special/Matutinum Special.txt')
      name = this.gettempora('Hymnus matutinum')
      name = t(name) ? `Hymnus ${name}` : `Day${n(st.dayofweek)} Hymnus`
      this.comment = t(name) ? 1 : 5 // sic: $name is always non-empty here
      if (/^Day0 Hymnus$/iu.test(name) && (st.month < 4 || (t(s(st.monthday)) && rx(/^1[0-9][0-9]-/u, st.monthday)))) {
        name += '1'
      }
    }
    this.setcomment(this.label, 'Source', this.comment)
    return [hymn, name]
  }

  /** nocturn($num, $lang, \@psalmi, @select) */
  nocturn(num: number, psalmi: PV[], select: PV[]): void {
    if (num) {
      this.s.push(`!${this.tt.translate('Nocturn')} ${'I'.repeat(num)}`)
    }
    else {
      this.s.push(`!${this.tt.translate('Ad Nocturnum')}`)
    }
    const psalmiN: string[] = []
    for (let i = 0; i <= select.length - 3; i++) psalmiN.push(s(psalmi[n(select[i])]))
    this.antetpsalm(psalmiN, true)

    const lastSel = s(select.at(-1))
    const vs: [string, string] = /^\d+$/u.test(lastSel)
      ? [s(psalmi[n(select.at(-2))]), s(psalmi[n(select.at(-1))])]
      : [s(select.at(-2)), lastSel]
    if (this.alleluiaRequired()) {
      vs[0] = s(this.tt.ensureSingleAlleluia(vs[0]))
      vs[1] = s(this.tt.ensureSingleAlleluia(vs[1]))
    }
    this.s.push('\n', vs[0], vs[1], '\n')
  }

  /** psalmi_matutinum($lang) */
  override psalmiMatutinum(): void {
    const st = this.st
    const dow = n(st.dayofweek)
    const psalmiH = this.ss('Psalterium/Psalmi/Psalmi matutinum.txt')
    let psalmi: PV[] = split(/\n/u, psalmiH[`Day${dow}`])
    this.comment = 1
    let prefix = this.tt.translate('Antiphonae')

    if (dow === 0 && rx(/Adv/iu, st.dayname[0])) {
      psalmi = split(/\n/u, psalmiH['Adv 0 Ant Matutinum'])
    }
    if (n(st.laudes) === 2 && dow === 3 && !rx(/12-24/iu, st.winner)) {
      psalmi = split(/\n/u, psalmiH.Day31)
    }

    const name = this.gettempora('Psalmi Matutinum')
    if (t(name) && (rx(/tempora/iu, st.winner) || name === 'Nat' || name === 'Epi')) {
      if (dow === 0) {
        for (const i of [1, 2, 3]) {
          const [v0, v1] = split2nl(psalmiH[`${name} ${i} Versum`])
          psalmi[(i - 1) * 5 + 3] = v0
          psalmi[(i - 1) * 5 + 4] = v1
        }
        psalmi[13] = psalmi[3]
        psalmi[14] = psalmi[4]
      }
      else {
        let i = dow
        if (i > 3) i -= 3
        const [v0, v1] = split2nl(psalmiH[`${name} ${i} Versum`])
        psalmi[13] = v0
        psalmi[14] = v1
      }
    }

    const [w, c] = this.getantmatutinum()
    if (t(s(w))) {
      psalmi = split(/\n/u, w)
      this.comment = c
      prefix += ` ${this.tt.translate('et Psalmi')}`
    }

    if (rx(/Pasc[1-6]/iu, st.dayname[0]) && !/C9|C12/u.test(st.votive)) {
      psalmi = this.antMatutinumPaschal(psalmi, [...s(w)].length)
    }

    const am = /Ant Matutinum ([0-9]+) special/iu.exec(s(st.rule))
    if (am) {
      const ind = n(am[1])
      const wa = s(st.winnerH[`Ant Matutinum ${am[1]}`]).replace(/\s*$/u, '')
      if (t(wa)) {
        const targetIdx = (ind === 12 && rx(/Pasc/iu, st.dayname[0])) ? 10 : ind
        psalmi[targetIdx] = s(psalmi[targetIdx]).replace(/^[^\n]*?;;/u, () => `${wa};;`)
      }
    }

    this.setcomment(this.label, 'Source', this.comment, prefix)

    if (rx(/9 lectio/iu, st.rule) && !this.gettype1960() && n(st.rank) >= 2) {
      if (!('Ant Matutinum' in st.winnerH)) {
        if ((name === 'Pasch' || name === 'Asc') && n(st.rank) < 5 && !rx(/(?:in|post).*octava.*Ascensio/iu, st.winnerH.Rank)) {
          const dname = rx(/Dominica/iu, st.winnerH.Rank) ? 'Dominica' : 'Feria'
          const spec = split(/\n/u, psalmiH[`Pasch Ant ${dname}`])
          for (const i of [3, 4, 8, 9, 13, 14]) psalmi[i] = spec[i]
        }
        else if (rx(/tempora/iu, st.winner) && /^(?:Adv|Quad|Pasch)$/iu.test(name)) {
          for (const i of [1, 2, 3]) {
            const [v0, v1] = split2nl(psalmiH[`${name} ${i} Versum`])
            psalmi[(i - 1) * 5 + 3] = v0
            psalmi[(i - 1) * 5 + 4] = v1
          }
        }
      }
      for (const noc of [1, 2, 3]) {
        const sel: number[] = []
        for (let k = (noc - 1) * 5; k <= noc * 5 - 1; k++) sel.push(k)
        this.nocturn(noc, psalmi, sel)
        this.lectiones(noc)
      }
      this.s.push('\n')
      return
    }

    let vers: PV
    const vn = this.dayofweek2i()
    if (rx(/Pasc[1-6]/iu, st.dayname[0]) && !/C9|C12/u.test(st.votive)) {
      if (name === 'Asc') {
        const r = this.ss('Tempora/Pasc5-4.txt')
        vers = r[`Nocturn ${vn} Versum`]
      }
      else {
        vers = psalmiH[`Pasch ${vn} Versum`]
      }
    }

    let psalmIndices: PV[] = [0, 1, 2]
    if (!t(s(vers))) {
      vers = `${s(psalmi[13])}\n${s(psalmi[14])}`
      this.comment = 5
    }
    if (psalmi.length > 9) {
      psalmIndices.push(5, 6, 7, 10, 11, 12)
    }
    if (st.month === 12 && st.day === 24) {
      vers = psalmiH['Nat24 Versum']
      this.comment = 1
    }
    if (rx(/Pasc[07]/iu, st.dayname[0])) {
      vers = `${s(psalmi[3])}\n${s(psalmi[4])}`
      this.comment = 2
    }
    if (rx(/votive nocturn/iu, st.rule)) {
      const idx = (this.dayofweek2i() - 1) * 5
      psalmIndices = [idx, idx + 1, idx + 2]
    }
    psalmIndices.push(...split(/\n/u, vers))
    this.nocturn(0, psalmi, psalmIndices)
    this.lectiones(0)
  }

  /** dayofweek2i */
  dayofweek2i(): number {
    let i = n(this.st.dayofweek) || 1
    if (i > 3) i -= 3
    return i
  }

  /** cujus_q($rank) */
  cujusQ(rankStr: string): number {
    const st = this.st
    if (rx(/Quorum Festum/u, st.rule)) return 1
    if (rx(/C11|08-15|09-08|12-08/u, st.commune)) return 4
    if (/basilic/iu.test(rankStr)) return -2
    if (/S. P. N. Benedicti Abbatis/u.test(rankStr)) return 5
    let j = 0
    if (/(virgin|vidu[aæ]|poenitentis|pœnitentis|C6|C7)/iu.test(rankStr) && !/C[2-5]/u.test(rankStr)) j += 2
    if (/(?:ss\.|bb\.|sanctorum|sociorum)/iu.test(rankStr)) j++
    return j
  }

  /** get_absolutio_et_benedictiones($num, $lang) */
  getAbsolutioEtBenedictiones(num: number): string[] {
    const st = this.st
    const benH = this.ss('Psalterium/Benedictions.txt')
    const abs = split(/\n/u, benH.Absolutiones)
    const eva = split(/\n/u, benH.Evangelica)
    let ben: string[] = []
    let m: RegExpExecArray | null

    if (num && (rx(/9 lectiones/iu, st.rule) || rx(/12 lectiones/u, st.rule))) {
      const rpn = rx(/12 lectio/u, st.rule) ? 3 : 2
      ben = split(/\n/u, benH[`Nocturn ${num}`])
      if (num === 3 && rx(/Sancti|Quad5-5/u, st.winner)) {
        if (rx(/12-25/u, st.winner)) {
          ben = split(/\n/u, benH['Nocturn 3 12-25'])
        }
        else if (new RegExp(`(?:${B_START}ss?\\.|${B_START}bb?\\.|sanctorum)`, 'iu').test(s(st.winnerH.Rank))
          || rx(/C11|08-15|09-08|12-08/u, st.commune)) {
          ben[1] = ben[3 + this.cujusQ(s(st.winnerH.Rank))]
        }
      }
      if (num === 3 && !rx(/12-25/u, st.winner)) {
        ben[0] = eva[0]
      }
      if (num === 3 && !rx(/12-25/u, st.winner)) {
        const w = this.lectio([9, 'Latin'])
        if (/!(?:Matt|Marc|Luc|Joannes)/u.test(w)) {
          const ev9 = split(/\n/u, benH.Evangelica9)
          ben[rpn] = ev9[0]
        }
      }
      ben.unshift(abs[num - 1])
    }
    else if ((m = /(C1[02])/u.exec(s(st.winner)))) {
      const mariae = this.ss(`Commune/${m[1]}.txt`)
      ben = split(/\n/u, mariae.Benedictio)
    }
    else {
      ben = split(/\n/u, benH['Nocturn 3'])
      if (rx(/vigil|quatt|ciner/iu, st.winnerH.Rank) || rx(/Quad[1-5]-[^0]|Quad6-1|Pasc5-1|Pasc[07]/u, st.winner)) {
        ben[0] = eva[0]
      }
      else if (rx(/dominica/iu, st.winnerH.Rank)) {
        const ev9 = split(/\n/u, benH.Evangelica9)
        ben[2] = ev9[0]
      }
      else if ((rx(/Sancti/u, st.winner) && new RegExp(`${B_START}ss?\\.|b\\.`, 'iu').test(s(st.winnerH.Rank)))
        || rx(/C11/u, st.commune)) {
        ben[1] = ben[3 + this.cujusQ(s(st.winnerH.Rank))]
      }
      else {
        const i = this.dayofweek2i()
        ben = split(/\n/u, benH[`Nocturn ${i}`])
      }
      ben.unshift(abs[this.dayofweek2i() - 1])
    }
    return ben
  }

  /** lectiones($num, $lang) */
  lectiones(numIn: number): void {
    const st = this.st
    const a = this.getAbsolutioEtBenedictiones(numIn)
    if (!rx(/Limit.*?Benedictio/iu, st.rule)) {
      if (!rx(/sine absolutio/iu, st.rule)) this.s.push('$rubrica Pater secreto')
      if (!rx(/sine absolutio/iu, st.rule)) this.s.push('$Pater noster Et')
      if (!rx(/sine absolutio/iu, st.rule)) this.s.push(`Absolutio. ${s(a[0])}`, '$Amen')
    }
    else {
      this.s.push('$Pater totum secreto')
    }
    this.s.push('\n')

    const rpn = (numIn && rx(/12 lectio/u, st.rule)) ? 4 : (!rx(/Lectio brevis/u, st.rule)) ? 3 : 1
    const num = numIn || 1
    for (let iter = 1; iter <= rpn; iter++) {
      let i = iter
      const l = (num - 1) * rpn + i
      if (rx(/Lectio brevis sine absolutio/u, st.rule)) i = 0
      if (!rx(/Limit.*?Benedictio/iu, st.rule)) {
        this.s.push(this.tt.prayer('Jube domne'))
        this.s.push(`Benedictio. ${s(a[i])}`, '$Amen')
      }
      this.s.push(`&lectio(${l})`, '\n')
    }
  }

  /** matins_lectio_responsory_alleluia(\$r, $lang) */
  matinsLectioResponsoryAlleluia(rIn: string): string {
    const r = rIn.replace(/\s*~\s*/gu, ' ')
    const resp = split(/\n/u, r)
    while (resp.length < 4) resp.push(undefined as unknown as string)
    resp[1] = s(this.tt.ensureSingleAlleluia(resp[1]))
    resp[3] = s(this.tt.ensureSingleAlleluia(resp[3]))
    resp[resp.length - 1] = s(this.tt.ensureSingleAlleluia(resp.at(-1)))
    return resp.map(s).join('\n')
  }

  /** getC10readingname */
  getC10readingname(): string {
    return `Lectio M${String(this.st.month).padStart(2, '0')}`
  }

  /** lectio($num, $lang): ScriptFunc */
  override lectio(args: PV[]): string {
    const st = this.st
    let num = n(args[0])
    this.ltype1960 = this.gettype1960()
    if (rx(/C12/iu, st.winner)) this.ltype1960 = LT1960_DEFAULT

    if (this.ltype1960 === LT1960_SUNDAY && num === 3) {
      num = 7
    }
    else if (num === 3 && this.ltype1960 === LT1960_SANCTORAL && !/(C9|Defunctorum)/iu.test(st.votive)) {
      num = 4
    }
    let wH: Sections = { ...st.winnerH }
    const nocturn = Math.trunc((num - 1) / (rx(/12 lectiones/iu, st.rule) ? 4 : 3)) + 1
    let homilyflag = ('Lectio1' in st.commemoratioH
      && /!(Matt|Mark|Marc|Luke|Luc|Joannes|John)\s+[0-9]+:[0-9]+-[0-9]+/iu.test(s(st.commemoratioH.Lectio1))) ? 1 : 0

    if (nocturn === 1 && rx(/Lectio1 (Oct|Temp)Nat/iu, st.rule)) {
      let temp: Sections
      if (st.month === 12 && st.day < 29) {
        temp = { ...this.officestring('Sancti/12-25.txt') }
      }
      else {
        let tfile = `Tempora/Nat${String(st.day).padStart(2, '0')}.txt`
        const tr = this.d.directorium.get('tempora', tfile)
        tfile = t(tr) ? tr : tfile
        temp = { ...this.officestring(tfile) }
      }
      if (this.contractScripture(2)) temp.Lectio2 = s(temp.Lectio2) + s(temp.Lectio3)
      wH[`Lectio${num}`] = temp[`Lectio${num}`]
      wH[`Responsory${num}`] = temp[`Responsory${num}`]
    }

    if (nocturn === 1 && rx(/Lectio1 tempora/iu, st.rule) && 'Lectio1' in st.scripturaH) {
      wH[`Lectio${num}`] = st.scripturaH[`Lectio${num}`]
      wH[`Responsory${num}`] = st.scripturaH[`Responsory${num}`]
    }

    if (num < 3 && rx(/scriptura1960/iu, st.rule) && `Lectio${num}` in st.scripturaH) {
      const c = st.scripturaH
      wH[`Lectio${num}`] = c[`Lectio${num}`]
      if (num === 2 && !/(C9|Defunctorum)/iu.test(st.votive) && (!rx(/feria/iu, st.dayname[1]) || t(s(st.commemoratio)))) {
        const cm = /^([\s\S]*?)_/u.exec(s(wH.Lectio2))
        if (cm) wH.Lectio2 = cm[1]
        wH.Lectio2 = s(wH.Lectio2) + s(c.Lectio3)
      }
    }

    if (nocturn === 1 && !rx(/C12/u, st.winner)) {
      const file = this.initiarule(st.month, st.day, st.year)
      if (t(file)) wH = this.resolveitable(wH, file)
    }

    let m: RegExpExecArray | null
    if (num < 4 && (m = /StJamesRule=((?:1 )?[a-z,|á]+)\s/iu.exec(s(st.rule)))) {
      wH = this.stJamesRule(wH, num, m[1])
    }

    if (rx(/C12/iu, st.winner)) {
      if (num === 4) num = 3
      num = num % 3
      if (num === 0) num = 3
    }
    let w: PV = wH[`Lectio${num}`]

    if (nocturn === 1 && rx(/Lectio1 Quad/iu, st.rule) && !rx(/Quad(\d|p3-[3456])/iu, st.dayname[0])) {
      w = ''
      st.rule = s(st.rule).replace(/in 1 Nocturno L[^\n]*loco/u, '')
    }

    if (rx(/12 lectiones/iu, st.rule) && !rx(/Lectio1 (Oct|Temp)(Nat|ora)/iu, st.rule)
      && ((num === 4 && !('Lectio1' in wH)) || (num === 9 && !('Lectio10' in wH)))) {
      w = ''
    }

    if (homilyflag && rx(/vigilia/iu, st.commemoratioH.Rank)) {
      homilyflag = 9
    }

    if (!t(s(w))
      && ((rx(/^ex/iu, st.communetype) && rx(/Tempora/iu, st.commune) && n(st.rank) > 3)
        || (nocturn === 1 && homilyflag === 1 && `Lectio${num}` in st.communeH && !rx(/in 1 Nocturno/iu, st.rule)))) {
      wH = { ...st.communeH }
      w = wH[`Lectio${num}`]
    }

    if (!t(s(w)) && rx(/sancti/iu, st.winner) && rx(/^C/u, st.commune)
      && ((rx(/^ex/iu, st.communetype) && n(st.rank) > 3)
        || new RegExp(`in ${nocturn} Nocturno Lectiones ex`, 'iu').test(s(st.rule)))) {
      let com = st.communeH
      let lecnum = `Lectio${num}`
      const lm = new RegExp(`in ${nocturn} Nocturno Lectiones ex (Commune|C\\d+[a-z]*) in (\\d+) loco`, 'iu').exec(s(st.rule))
      if (lm) {
        const loco = lm[2]
        if (lm[1] !== 'Commune') com = this.ss(`Commune/${lm[1]}.txt`)
        if (n(loco) > 1) lecnum += ` in ${loco} loco`
        w = com[lecnum]
      }
      else if (lecnum in com) {
        w = com[lecnum]
      }
      if (t(s(w)) && this.contractScripture(num)) {
        lecnum = lecnum.replace(/Lectio2/u, 'Lectio3')
        w = s(w) + s(com[lecnum])
      }
    }

    if (!t(s(w))
      && ((num < 4 && `Lectio${num}` in st.scripturaH) || (num === 4 && rx(/12 lect/iu, st.rule) && 'Lectio3' in st.scripturaH))) {
      wH = { ...st.scripturaH }
      const infile = this.initiarule(st.month, st.day, st.year)
      if (t(infile) && !rx(/C12/u, st.winner)) wH = this.resolveitable(wH, infile)
      w = wH[`Lectio${num}`]
    }
    else if (!t(s(w)) && num === 4 && `Lectio${num}` in st.commemoratioH) {
      wH = { ...st.commemoratioH }
      w = wH[`Lectio${num}`]
    }

    if (this.contractScripture(num)) {
      const cm = /^([\s\S]*?)_/u.exec(s(w))
      if (cm) w = cm[1]
      w = s(w) + s(wH.Lectio3)
    }

    if (!t(s(w)) && `Lectio${num}` in st.communeH) {
      const c = st.communeH
      w = c[`Lectio${num}`]
      if (this.contractScripture(num)) {
        w = s(w) + s(c.Lectio3)
      }
    }

    if (new RegExp(`Special Lectio ${num}`, 'u').test(s(st.communeH.Rule))) {
      const mariae = this.ss('Commune/C10.txt')
      const name = this.getC10readingname()
      w = mariae[name]
    }

    const wo = w

    // commemoratio 9 / diverged 3rd lesson on Sancti
    if ((this.ltype1960 === LT1960_SANCTORAL || n(st.rank) < 2) && rx(/Sancti/iu, st.winner) && num === 4) {
      wH = { ...st.winnerH }
      let l9winnerflag = false
      if (rx(/Simplex/iu, wH.Rank) && 'Lectio94' in wH) {
        w = wH.Lectio94
        l9winnerflag = true
      }
      else if ('Lectio93' in wH) {
        w = wH.Lectio93
        l9winnerflag = true
      }

      let j0 = homilyflag ? 1 : ((num as number) === 12) ? 9 : 7
      if (((rx(/tempora/iu, st.commemoratio) && !rx(/Nat(29|30|31)/iu, st.commemoratio)) || rx(/01-05\./u, st.commemoratio))
        && (homilyflag === 1 || `Lectio${j0}` in st.commemoratioH)
        && n(st.comrank) > 1
        && (n(st.rank) > 4 || homilyflag === 1)) {
        wH = { ...st.commemoratioH }
        let wc: PV = wH[`Lectio${j0}`]
        if (!t(s(wc))) {
          j0 = 1
          wc = wH.Lectio1
        }
        if (t(s(wc))) {
          const commH = this.ss('Psalterium/Comment.txt')
          const commArr = split(/\n/u, commH.Lectio)
          this.comment = rx(/Feria/u, st.commemoratioH.Rank) ? commArr[0] : rx(/01-05\./u, st.commemoratio) ? commArr[3] : commArr[1]
          w = `${setfont('', s(this.comment))}\n${s(wc)}`
        }
      }

      if (t(s(st.transfervigil))) {
        if (!this.d.exists(`Latin/${s(st.transfervigil)}`)) st.transfervigil = s(st.transfervigil).replace(/v\.txt/u, '.txt')
        const tro = this.ss(s(st.transfervigil))
        if ('Lectio Vigilia' in tro) w = tro['Lectio Vigilia']
      }
      else if (homilyflag === 9) {
        const tro = st.commemoratioH
        if ('Lectio1' in tro) {
          const trorank = s(tro.Rank).replace(/;;[^\n]*/u, '')
          w = `!${this.tt.translate('Commemoratio')}: ${trorank}\n${s(tro.Lectio1)}`
        }
      }

      if (!l9winnerflag
        && ((rx(/sancti/iu, st.commemoratio) && rx(/S\. /iu, st.commemoratioH.Rank)) || rx(/infra octavam/iu, st.commemoratioH.Rank))
        && (!rx(/tempora/iu, st.winner) || n(st.winnerH.Rank) < 5)) { // sic: numeric comparison on $winner{Rank}
        wH = { ...st.commemoratioH }
        let wc: PV = wH.Lectio94
        if (!t(s(wc)) && !rx(/infra octav/iu, st.commemoratioH.Rank)) {
          let acc = ''
          for (let ji = 4; ji < 7; ji++) {
            const w1 = wH[`Lectio${ji}`]
            if (!t(s(w1)) || (ji > 4 && /!/u.test(s(w1)))) break
            const cm = /^([\s\S]*?)_/u.exec(acc)
            if (cm) acc = cm[1]
            acc += s(w1)
          }
          wc = acc
        }
        if (!t(s(wc))) wc = wH.Lectio93
        if (!t(s(wc)) && rx(/infra octav/iu, st.commemoratioH.Rank)) {
          const commemo1 = st.commemoentries[1]
          if (t(s(commemo1))) {
            wH = { ...this.ss(`${s(commemo1)}.txt`) }
            wc = t(s(wH.Lectio94)) ? wH.Lectio94 : t(s(wH.Lectio4) + s(wH.Lectio5) + s(wH.Lectio6)) ? (s(wH.Lectio4) + s(wH.Lectio5) + s(wH.Lectio6)) : wH.Lectio93
          }
        }
        if (t(s(wc))) {
          if (!/^!/u.test(s(wc))) {
            if ('Rank' in wH) {
              const wcr = split(/;;/u, wH.Rank)
              w = `!${this.tt.translate('Commemoratio')}: ${s(wcr[0])}\n${s(wc)}`
            }
            else {
              const commH = this.ss('Psalterium/Comment.txt')
              const commArr = split(/\n/u, commH.Lectio)
              this.comment = commArr[2]
              w = `${setfont('', s(this.comment))}\n${s(wc)}`
            }
          }
          else {
            w = wc
          }
        }
      }
      if (rx(/Octav.*(Epi|Corp)/iu, st.winnerH.Rank) && !/!.*Vigil/iu.test(s(w))) w = wo
      if ('Lectio Vigilia' in wH) w = wH['Lectio Vigilia']
    }

    if (this.ltype1960 === LT1960_SANCTORAL && num === 4) {
      if ('Lectio94' in st.winnerH) {
        wH = { ...st.winnerH }
        w = wH.Lectio94
      }
      else {
        let i = 5
        while (i < 7) {
          const w1 = wH[`Lectio${i}`]
          if (!t(s(w1)) || /!/u.test(s(w1))) break
          const cm = /^([\s\S]*?)_/u.exec(s(w))
          if (cm) w = cm[1]
          w = s(w) + s(w1)
          i++
        }
        wH = {} // sic: `my $w1 = %w; ... %w = %w1` copies undeclared empty package hash %w1
      }
    }
    if ((this.ltype1960 || (rx(/Sancti/iu, st.winner) && n(st.rank) < 2)) && num > 2) num = 3

    let text = s(w).replace(/¶/u, '').replace(/&teDeum\n*/gu, '')
    if (!rx(/Limit.*?Benedictio/iu, st.rule) && !('In Finem Lectio' in st.winnerH)) {
      text = replaceFirstAtEnd(text, /~?\s*$/u, '\n$Tu autem')
    }

    if (!this.tedeumRequired(num)) {
      let rs: PV
      let na = num
      if (rx(/tempora/iu, st.winner) && n(st.dayofweek) === 0 && rx(/(Adv|Quad)/iu, st.dayname[0]) && na === 3) {
        na = 9
      }
      if (this.contractScripture(num, true)) {
        na = 3
      }
      if (`Responsory${na} 1960` in wH) {
        rs = wH[`Responsory${na} 1960`]
      }
      else if (rx(/Responsory Feria/iu, st.rule) || (rx(/scriptura1960/iu, st.rule) && !(`Responsory${na}` in st.winnerH))) {
        if (`Responsory${na}` in st.scripturaH) {
          rs = st.scripturaH[`Responsory${na}`]
        }
        else {
          rs = st.scripturaH[`Lectio${na}`]
          const rm = /\n_([\s\S]*?)/u.exec(s(rs))
          rs = rm ? `_${rm[1]}` : ''
        }
        if (!t(s(rs)) && `Responsory${na} 1960` in st.scripturaH) {
          rs = st.scripturaH[`Responsory${na} 1960`]
        }
      }
      else {
        if (`Responsory${na}` in wH) rs = wH[`Responsory${na}`]
        else if (`Responsory${na}` in st.communeH) rs = st.communeH[`Responsory${na}`]
        if (`Responsory${na}` in st.winnerH) rs = ''
      }

      if (!t(s(rs))) {
        let w2 = st.winnerH
        if (rx(/C9/u, st.winner) && na === 9) na = 91
        if (`Responsory${na}` in w2) rs = w2[`Responsory${na}`]
        if (!t(s(rs))) {
          w2 = st.communeH
          if (`Responsory${na}` in w2) rs = w2[`Responsory${na}`]
        }
      }
      let rsStr = s(rs)
      if (this.alleluiaRequired()) rsStr = this.matinsLectioResponsoryAlleluia(rsStr)
      rsStr = this.responsoryGloria(rsStr, num)
      text = replaceFirstAtEnd(text, /\s*$/u, `\n_\n${rsStr}`)
    }

    text = text.replace(/^_/u, '')
    if (!/^!/mu.test(text)) {
      text = text.replace(/^(?=\p{Letter})/u, 'v. ')
    }
    else if (!/^\d/mu.test(text)) {
      text = text.replace(/^![^\n]*?\n(?=\p{Letter})/gmu, '$&v. ')
    }

    let item = this.tt.translate('Lectio')
    if (!/%s/u.test(item)) item += ' %s'
    if (!rx(/Lectio brevis sine absolutio/u, st.rule)) {
      const heading = item.replace(/%s/u, String(num))
      text = `${!rx(/Limit.*?Benedictio/iu, st.rule) ? '_\n' : ''}${setfont('', heading)}\n${text}`
    }

    const lines = split(/\n+/u, text)
    text = ''
    for (let line of lines) {
      const vm = /^([0-9]+)\s+([\s\S]*)/u.exec(line)
      if (vm) {
        let rest = vm[2]
        const numStr = `\n${setfont('', vm[1])}`
        const chars = [...rest]
        if (chars.length && chars[0] !== '\n') rest = chars[0].toUpperCase() + chars.slice(1).join('')
        line = `${numStr} ${rest}`
      }
      else {
        line = `\n${line}`
      }
      text += line
    }

    text = this.replaceNdot(text)
    if (this.tedeumRequired(num)) text += '\n_\n&teDeum\n'
    return text
  }

  /** tedeum_required($num) */
  tedeumRequired(num: number): boolean {
    const st = this.st
    return ((num === 9 && rx(/9 lectiones/iu, st.rule))
      || (num === 3 && (!rx(/9 lectiones/iu, st.rule) || n(st.duplex) === 1 || this.gettype1960() !== LT1960_DEFAULT)))
      && !rx(/no Te Deum/u, st.rule)
      && !rx(/C9/u, st.commune)
      && !rx(/^Tempora.*(?:Adv|Quad)/u, st.winner)
      && ((!n(st.dayofweek) && !rx(/(Vigilia)/u, st.dayname[1]))
        || (rx(/Sancti|Commune/iu, st.winner) && !rx(/(Vigilia)/u, st.dayname[1]))
        || rx(/Feria Te Deum/iu, st.rule)
        || rx(/Pasc|Nat|C10/u, st.winner)
        || (rx(/^Tempora/u, st.winner) && n(st.rank) > 5 && Boolean(n(st.dayofweek))))
  }

  /** gettype1960 */
  gettype1960(): number {
    const st = this.st
    let type = LT1960_DEFAULT
    if (!/(C9|Defunctorum)/iu.test(st.votive)) {
      if (rx(/post Nativitatem/iu, st.dayname[1])) type = LT1960_OCTAVEII
      else if (n(st.rank) < 2 || rx(/(feria|vigilia|die)/iu, st.dayname[1])) type = LT1960_FERIAL
      else if (rx(/dominica.*?semiduplex/iu, st.dayname[1]) || rx(/Pasc1-0/iu, st.winner)) type = LT1960_SUNDAY
      else if (n(st.rank) < 5) type = LT1960_SANCTORAL
    }
    if (rx(/9 lectiones 1960|12 lectiones/iu, st.rule)) type = LT1960_DEFAULT
    return type
  }

  /** responsory_gloria($w, $num, $lang) */
  responsoryGloria(wIn: string, num: number): string {
    const st = this.st
    let w = wIn.replace(/&Gloria1?/gu, '&Gloria1')
    if ((num === 1 && rx(/(?:Adv1|Pasc0)-0/iu, st.winner)) || rx(/requiem Gloria/iu, st.rule)) return w
    const rpn = rx(/12 lectio/u, st.rule) ? 4 : 3
    if ((num % rpn === 0) || (num % rpn === (rpn - 1) && this.tedeumRequired(num + 1))) {
      if (!/&Gloria/iu.test(w)) {
        w = w.replace(/[\s_]+$/u, '')
        w = w.replace(/(R\.[^\n]*?)$/u, '$1\n&Gloria1\n$1')
      }
    }
    else {
      w = w.replace(/[\s\S]&Gloria[\s\S]*/u, '')
    }
    return w
  }

  /** ant_matutinum_paschal(\@psalmi, $lang, $proper) */
  antMatutinumPaschal(psalmiIn: PV[], proper: number): PV[] {
    const st = this.st
    let psalmi: PV[] = [...psalmiIn]
    const dow = n(st.dayofweek)
    if (dow || rx(/Pasc6/u, st.dayname[0])) {
      if (!proper || rx(/\/C10/u, st.winner)) {
        psalmi = psalmi.map(x => s(x).replace(/[^\n]*?(?=;;)/u, ''))
        psalmi[0] = this.tt.alleluiaAnt() + s(psalmi[0])
        if (dow && rx(/9 lectio/iu, st.rule) && n(st.rank) > 3 && n(st.rank) >= 2) {
          psalmi[5] = this.tt.alleluiaAnt() + s(psalmi[5])
          psalmi[10] = this.tt.alleluiaAnt() + s(psalmi[10])
        }
      }
      else if (!rx(/tempora/iu, st.winner)) {
        const perNoct = 5
        for (const i of [0, 1, 2, 3]) {
          psalmi[i * perNoct + 1] = s(psalmi[i * perNoct + 1]).replace(/[^\n]*;;/u, ';;')
          psalmi[i * perNoct + 2] = s(psalmi[i * perNoct + 2]).replace(/[^\n]*;;/u, ';;')
        }
      }
    }
    else if (rx(/Pasc[1-5]/iu, st.dayname[0]) && rx(/Dominica/u, st.dayname[1])) {
      const psalmiH = this.ss('Psalterium/Psalmi/Psalmi matutinum.txt')
      const a = split(/\n/u, psalmiH.Pasch0)
      for (let i = 0; i < psalmi.length; i++) {
        psalmi[i] = s(psalmi[i]).replace(/[^\n]*;;/u, () => s(a[i]))
      }
      for (let i = 1; i < psalmi.length; i++) {
        psalmi[i] = s(psalmi[i]).replace(/[^\n]*;;/u, ';;')
      }
    }
    return psalmi
  }

  /** resolveitable(\%w, $file, $lang) */
  resolveitable(wIn: Sections, fileIn: string): Sections {
    const st = this.st
    let w: Sections = { ...wIn }
    let file = fileIn
    let winit: Sections = {}
    if (!/~B$/u.test(file) || !t(s(st.initia))) {
      const replace = /~R$/u.test(file) ? 1 : 0
      file = file.replace(/~[ABR]$/u, '')
      const files = split(/~/u, file)
      let lim = rx(/12 lect/u, st.rule) ? 4 : 3
      let start = 1
      if (t(s(st.initia)) && !replace) {
        start = files.length < 2 ? (rx(/12 lect/u, st.rule) ? 4 : 3) : 2
        if (!rx(/(9|12) lectiones/iu, st.rule) && rx(/Sancti/iu, st.winner)) {
          lim = 1
          start = 1
        }
      }
      let i = 1
      while (files.length && i <= lim) {
        const f = files.shift()!
        winit = this.ss(`Tempora/${f}.txt`)
        w = this.tferifile(w, winit, start, 1)
        i++
        start++
      }
      i = 2
      while (start <= (rx(/12 lect/u, st.rule) ? 4 : 3)) {
        w = this.tferifile(w, winit, start, i)
        i++
        start++
      }
    }
    else {
      file = file.replace(/~[ABR]$/u, '')
      const files = split(/~/u, file)
      let lim = 1
      let start = 2
      if (files.length > 1 && !(!rx(/(9|12) lectiones/iu, st.rule) && rx(/Sancti/iu, st.winner))) {
        lim = 2
        start = 3
      }
      if ('Lectio2' in w) winit = { ...w }
      else winit = { ...st.scripturaH }
      let i = 1
      while (start < 4) {
        w = this.tferifile(w, winit, start, i)
        i++
        start++
      }
      i = 1
      start = 1
      while (files.length && i <= lim) {
        const f = files.shift()!
        winit = this.ss(`Tempora/${f}.txt`)
        w = this.tferifile(w, winit, start, 1)
        i++
        start++
      }
    }
    return w
  }

  /** tferifile(\%w, \%winit, $start, $i, $lang) */
  tferifile(wIn: Sections, winit: Sections, start: number, i: number): Sections {
    const w: Sections = { ...wIn }
    w[`Lectio${start}`] = winit[`Lectio${i}`]
    if (`Responsory${i}` in winit
      && (rx(/Initia cum Responsory/iu, winit.Rule) || rx(/Dominica/iu, winit.Rank) || rx(/Dominica/iu, winit.Scriptura))) {
      w[`Responsory${start}`] = winit[`Responsory${i}`]
    }
    else if (!(`Responsory${start}` in w)) {
      w[`Responsory${start}`] = this.st.scripturaH[`Responsory${i}`]
    }
    return w
  }

  /** StJamesRule(\%w, $lang, $num, $book) */
  stJamesRule(wIn: Sections, num: number, book: string): Sections {
    const st = this.st
    const w: Sections = { ...wIn }
    let w1: Sections = { [HASHREF_KEY]: undefined as unknown as string }
    if (rx(/Dominica/iu, w.Rank) && this.prevdayl1(book)) {
      const kd = `${s(st.dayname[0])}-1`
      w1 = this.ss(`Tempora/${kd}.txt`)
    }
    if (rx(/Jacobi|Joannis/u, w.Rank) && new RegExp(`!.*?(${book}) `, 'iu').test(s(st.scripturaH.Lectio1))) {
      w1 = st.scripturaH
    }
    if (!(`Lectio${num}` in w1)) return w
    w[`Lectio${num}`] = w1[`Lectio${num}`]
    return w
  }

  /** prevdayl1($s) */
  prevdayl1(bookIn: string): boolean {
    const st = this.st
    const parts = split(/,/u, bookIn)
    const book = s(parts[0])
    const d = st.day - 1
    const m = st.month
    // sic: upstream writes `if ($day = 0) { ... }`, clobbering global $day to 0 and never entering the branch
    st.day = 0
    const kd = `${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
    const w1 = this.ss(`Sancti/${kd}.txt`)
    return new RegExp(`!.*?${book} 1:`, 'iu').test(s(w1.Lectio1))
  }

  /** contract_scripture($num, $respFlag) */
  contractScripture(num: number, respFlag = false): boolean {
    const st = this.st
    if (num !== 2 || /(C9|Defunctorum)/iu.test(st.votive)) return false
    if (rx(/C10/iu, st.commune)) return true
    if ((this.ltype1960 === LT1960_SANCTORAL || this.ltype1960 === LT1960_SUNDAY)
      && (!rx(/scriptura1960/iu, st.rule) || respFlag)
      && (!rx(/feria/iu, st.dayname[1]) || t(s(st.commemoratio)))) {
      return true
    }
    return false
  }

  /** getantmatutinum($lang) */
  getantmatutinum(): [string, number] | [] {
    const nocturns = [1, 2, 3]
    let ppN = 3
    const target = 15
    const [wprop, cprop] = this.getproprium('Ant Matutinum', 0)
    if (!t(wprop)) return []
    let w = wprop
    const wpropArr = split(/\n/u, wprop)
    const out: string[] = []
    if (wpropArr.length < target) {
      for (const noc of nocturns) {
        if (wpropArr.length < ppN) ppN = wpropArr.length
        for (let k = 1; k <= ppN; k++) out.push(s(wpropArr.shift()))
        if (!noc) break
        const [vers] = this.getproprium(`Nocturn ${noc} Versum`, 1)
        out.push(...split(/\n/u, vers))
      }
      w = out.join('\n')
    }
    return [w, cprop]
  }
}
