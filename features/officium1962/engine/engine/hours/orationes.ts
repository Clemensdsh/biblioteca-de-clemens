// Synced from officium-engine/src/engine/hours/orationes.ts via tools/bundle/sync-to-site.ts.
// Port of divinum-officium (commit 515a213f) web/cgi-bin/horas/specials/orationes.pl for
// Rubrics 1960, Latin, no GABC, $priest false: oratio, delconclusio, getcommemoratio,
// vigilia_commemoratio, getrefs, checksuffragium (specials.pl, needed in full by oratio).
// oratio_solemnis is GABC only; getsuffragium is never reached in 1960 (#Suffragium is not in the
// 1960 ordinarium): not ported.
import { perlNum as n, perlSplit, perlStr as s, perlTrue as t } from '../../do/perl'
import { doInclusionSubstitutions, type Sections } from '../../do/setupstring'
import { HASHREF_KEY } from '../state'
import type { PV } from '../state'
import { chompd, setfont } from './horas'
import { Specials } from './specials'

const split = (sep: RegExp, v: PV) => perlSplit(s(v), sep)
const rx = (re: RegExp, v: PV) => re.test(s(v))

/** Perl number -> string (%.15g) */
export function perlNumStr(x: number): string {
  if (Number.isInteger(x)) return String(x)
  return String(Number(x.toPrecision(15)))
}

/** `$x ||= ...` chains on hash values */
const or = (...v: PV[]): PV => { for (const x of v) if (t(s(x))) return x; return v[v.length - 1] }

export class Orationes extends Specials {
  collectcount = 0
  octavcount = 0
  ccind = 0
  /** getrefs() assigns the package globals $before / $after */
  private before: PV = undefined
  private after: PV = undefined

  /** oratio($lang, $month, $day, %params) */
  override oratio(month: number, day: number, params: { special?: number }): void {
    const st = this.st
    this.collectcount = 1
    let addconclusio: PV
    let w: Sections = st.winnerH
    const ind = st.hora === 'Vespera' ? n(st.vespera) : 2
    let o: PV

    if (params.special) this.setcomment(this.label, 'Preces', 2)
    else this.setcomment(this.label, 'Source', (rx(/Sancti/u, st.winner) ? 1 : 0) + 2)

    if (rx(/Epi1/iu, st.dayname[0]) && rx(/Infra octavam Epiphaniæ Domini/iu, st.rule)) st.rule = `${s(st.rule)}Oratio Dominica\n`

    if (rx(/Oratio Dominica/iu, st.rule)) {
      let name = `${s(st.dayname[0])}-0`
      if (/(?:Epi1|Nat)/iu.test(name)) name = 'Epi1-0a'
      w = this.ss(`Tempora/${name}.txt`)
    }

    if (n(st.dayofweek) > 0 && 'OratioW' in st.winnerH && n(st.rank) < 5) o = w.OratioW
    else o = w.Oratio

    if (st.hora === 'Matutinum' && 'Oratio Matutinum' in st.winnerH) o = w['Oratio Matutinum']
    else if (!t(s(o)) || `Oratio ${ind}` in st.winnerH) o = w[`Oratio ${ind}`]

    if (!t(s(o))) {
      const c = st.communeH
      let i = ind
      o = c[`Oratio ${i}`]
      if (!t(s(o))) { i = 4 - i; o = c[`Oratio ${i}`] }
      if (!t(s(o))) o = c.Oratio
    }
    let i = ind
    if (!t(s(o))) {
      if (i === 2) { i = 3; o = w[`Oratio ${i}`] }
      else o = w['Oratio 2']
      if (!t(s(o))) { i = 4 - i; o = w[`Oratio ${i}`] }
    }

    if (this.papalRule(w.Rule).length) throw new Error('papal_prayer: not ported')

    if (!t(s(o)) && t(s(st.commune))) {
      const com = st.communeH
      o = com.Oratio
      if (!t(s(o))) o = com[`Oratio ${ind}`]
    }

    if (rx(/Tempora/u, st.winner) && !t(s(o))) {
      w = this.officestring(`Tempora/${s(st.dayname[0])}-0.txt`)
      o = w.Oratio
      if (!t(s(o))) o = w['Oratio 2']
    }

    if (/N\./u.test(s(o))) {
      let name: PV
      if ('Name' in w) name = w.Name
      else if (this.papalRule(w.Rule).length) name = this.papalRule(w.Rule)[2]
      if (t(s(name))) o = this.replaceNdot(s(o), s(name))
      else o = s(o).replace(/N\./gu, m => setfont('', m))
    }

    const commRe = `!(${this.tt.translate('Commemoratio')}|Commemoratio)`
    let m: RegExpExecArray | null
    if (((m = new RegExp(`(?<prelude>[\\s\\S]*?)${commRe}`, 'iu').exec(s(o))) && !/(laudes|vespera)/iu.test(st.hora))
      || (st.hora === 'Laudes' && new RegExp(commRe, 'iu').test(s(o)) && (m = /(?<prelude>[\s\S]*?)(precedenti|sequenti)/iu.exec(s(o))))) {
      o = m!.groups!.prelude.replace(/\s*_\s*/u, '')
    }
    if (!t(s(o))) o = 'Oratio missing'

    const horamajor = st.hora === 'Laudes' || st.hora === 'Vespera'
    if (!rx(/Limit.*?Oratio/iu, st.rule)) {
      if (!t(s(this.precesferiales))) this.s.push('&Dominus_vobiscum')
      else {
        const text = split(/\n/u, this.tt.prayer('Dominus'))
        this.s.push(s(text[4]))
        this.precesferiales = 0
      }
      this.s.push(`v. ${this.tt.translate('Oremus')}`)
    }

    if (horamajor && rx(/Sub unica conc/iu, st.winnerH.Rule)) o = s(o).replace(/\$(Per|Qui) [^\n]*?\n/u, '')

    if (!/^\{/u.test(s(o)) && !/^[$&#/!{]/u.test(s(o))) o = s(o).replace(/^(?:v. )?/u, 'v. ')
    this.s.push(s(o))
    if (rx(/omit .*? commemoratio/iu, st.rule)) return

    // ---- commemorations
    const cc = new Map<string, string>()
    this.ccind = 0
    this.octavcount = 0
    const octavestring = `!.*?(O[ckt]t[aá]|${this.tt.translate('Octava')})`
    const sundaystring = `Dominic[aæ]|${this.tt.translate('Dominica')}`
    const octRe = new RegExp(octavestring, 'iu')
    const sunRe = new RegExp(sundaystring, 'iu')
    const discardRe = new RegExp(`${octavestring}|!.*?${sundaystring}`, 'iu')
    const key = (k: number) => perlNumStr(k)
    w = st.winnerH

    const splitIc = (c: string): string[] => {
      c = c.replace(/ N\. /gu, ` ${setfont('', 'N.')} `)
      c = c.replace(/\n!/gu, '\n!!')
      c = c.replace(/!!Oratio/giu, '!Oratio')
      c = c.replace(/\$Oremus\s*\n(v. )?/gu, '$Oremus\nv. ')
      return split(/!!/u, c)
    }

    if (horamajor && n(st.rank) < 7) {
      let c: PV
      let ch: Sections = {}
      let cvesp = [2]

      if (!((n(st.rank) >= 6 && !rx(/Pasc[07]|Pent01/u, st.dayname[0])) || rx(/nocomm1960/iu, w.Rule))) {
        if (`Commemoratio ${s(st.vespera)}` in w) c = this.getrefs(w[`Commemoratio ${s(st.vespera)}`], n(st.vespera), w.Rule)
        else if ('Commemoratio' in w && (n(st.vespera) !== 3 || rx(/Tempora|C12/iu, st.winner) || /!.*O[ckt]ta/iu.test(s(w.Commemoratio))))
          c = this.getrefs(w.Commemoratio, n(st.vespera), w.Rule)
        else c = ''
        if (t(s(c)) && t(s(st.octvespera)) && octRe.test(s(c))) throw new Error('octvespera substitution: not ported')
        if (t(s(c))) {
          for (let ic of splitIc(s(c))) {
            if (!t(ic) || /^\s*$/u.test(ic) || (discardRe.test(ic) && this.nooctnat())
              || (/!.*?Vigil/iu.test(ic) && rx(/Sancti/iu, st.winner) && !rx(/08-14|06-23|06-28|08-09/u, st.winner))) continue
            if (!/^!/u.test(ic)) ic = `!${ic}`
            this.ccind++
            const k = sunRe.test(ic) ? 3000 : octRe.test(ic) ? this.ccind + 7900 : this.ccind + 9900
            cc.set(key(k), ic)
          }
        }
        if (t(s(st.transfervigil))) throw new Error('transfervigil commemoration: not ported')
      }

      if (st.hora === 'Vespera') {
        if (t(s(st.cwinner))) {
          let k = 0
          if (!this.d.exists(`Latin/${s(st.cwinner)}`) && !rx(/txt$/iu, st.cwinner)) st.cwinner = `${s(st.cwinner)}.txt`
          c = this.getcommemoratio(s(st.cwinner), n(st.cvespera))
          ch = this.officestring(st.cwinner, n(st.cvespera) === 1 && rx(/tempora/iu, st.cwinner))
          if (t(s(c)) && t(s(st.octvespera)) && n(st.octvespera) !== n(st.cvespera) && octRe.test(s(c))) throw new Error('octvespera substitution: not ported')
          if (t(s(c))) {
            k = rx(/infra Octavam Epi/iu, ch.Rule) ? 5600 : 9000
            k = 10000 - k
            this.ccind++
            cc.set(key(k), s(c))
          }
          if (!((n(st.rank) >= 6 && !rx(/Pasc[07]|Nat0?6/u, st.dayname[0])) || rx(/no commemoratio/iu, st.rule) || rx(/nocomm1960/iu, ch.Rule))) {
            const cv = n(st.cvespera)
            if (`Commemoratio ${cv}` in ch) c = this.getrefs(ch[`Commemoratio ${cv}`], cv, ch.Rule)
            else if (t(s(st.octvespera)) && `Commemoratio ${s(st.octvespera)}` in ch) c = this.getrefs(ch[`Commemoratio ${s(st.octvespera)}`], n(st.octvespera), ch.Rule)
            else if ('Commemoratio' in ch && (cv !== 3 || rx(/Tempora/iu, st.cwinner) || /!.*O[ckt]ta/iu.test(s(ch.Commemoratio))))
              c = this.getrefs(ch.Commemoratio, cv, ch.Rule)
            else c = ''
            if (t(s(c)) && t(s(st.octvespera)) && octRe.test(s(c))) throw new Error('octvespera substitution: not ported')
            for (let ic of splitIc(s(c))) {
              if (!t(ic) || /^\s*$/u.test(ic) || (discardRe.test(ic) && this.nooctnat())
                || (/!.*?Vigil/iu.test(ic) && rx(/Sancti/iu, st.cwinner) && !rx(/08-14|06-23|06-28|08-09/u, st.cwinner))) continue
              if (!/^!/u.test(ic)) ic = `!${ic}`
              this.ccind++
              k = sunRe.test(ic) ? 3000 : this.ccind + 9900
              cc.set(key(k), ic)
            }
          }
        }
        cvesp = [1, 3]
      }

      for (const cv of cvesp) {
        const centries = [...(cv === 1 ? st.ccommemoentries : st.commemoentries)] // a copy: the alias below changes only it
        for (let commemo of centries.map(s)) {
          let k = 0
          if (!this.d.exists(`Latin/${commemo}`) && !/txt$/iu.test(commemo)) commemo += '.txt'
          ch = this.officestring(commemo, false)
          if (rx(/in.*octavam|post Octavam Asc/iu, ch.Rank) && t(s(st.octvespera))) c = this.getcommemoratio(commemo, n(st.octvespera))
          else c = this.getcommemoratio(commemo, cv)
          const c2 = cv === 2 ? this.vigiliaCommemoratio(commemo) : ''
          c = t(s(c)) ? c : c2
          if (t(s(c))) {
            const cr = split(/;;/u, ch.Rank)
            if (/Dominic[aæ]|Dominica/iu.test(s(cr[0])) || /01-05\.txt/u.test(commemo)) k = 7000
            else k = n(cr[2]) * 1000
            this.ccind++
            k = 10000 - k + this.ccind
            cc.set(key(k), s(c))
          }
          else continue

          if (!((n(st.rank) >= 6 && !rx(/Pasc[07]/u, st.dayname[0])) || rx(/no commemoratio/iu, st.rule) || rx(/nocomm1960/iu, ch.Rule))) {
            if (`Commemoratio ${cv}` in ch) c = this.getrefs(ch[`Commemoratio ${cv}`], cv, ch.Rule)
            else if ('Commemoratio' in ch && (cv !== 3 || /Tempora/iu.test(commemo) || octRe.test(s(ch.Commemoratio)))) c = this.getrefs(ch.Commemoratio, cv, ch.Rule)
            else c = ''
            if (t(s(c)) && t(s(st.octvespera)) && new RegExp(octavestring, 'u').test(s(c))) throw new Error('octvespera substitution: not ported')
            if (t(s(c))) {
              for (let ic of splitIc(s(c))) {
                if (!t(ic) || /^\s*$/u.test(ic) || (discardRe.test(ic) && this.nooctnat())
                  || (/!.*?Vigil/iu.test(ic) && /Sancti/iu.test(commemo) && !/08-14|06-23|06-28|08-09/u.test(commemo))) continue
                if (!/^!/u.test(ic)) ic = `!${ic}`
                this.ccind++
                k = sunRe.test(ic) ? 3000 : octRe.test(ic) ? this.ccind + 7900 : this.ccind + 9900
                cc.set(key(k), ic)
              }
            }
          }
          if (n(st.dayofweek) !== 0 && cv === 2 && 'Oratio Vigilia' in ch) throw new Error('Oratio Vigilia commemoration: not ported')
        }
      }

      const rank = split(/;;/u, st.winnerH.Rank)
      if ((n(rank[2]) >= 5 || (rx(/Feria/iu, st.dayname[1]) && n(rank[2]) >= 4)) && this.ccind > 1) {
        const keys = [...cc.keys()].sort() // sic: string sort
        const first = cc.get(keys[0])!
        cc.clear()
        cc.set(keys[0], first)
        this.ccind = 1
      }
    }

    for (const k of [...cc.keys()].sort()) { // sic: Perl `sort keys`: string order
      if (s(this.s.at(-1)).length > 3) this.s.push('_')
      if (n(k) >= 900) {
        let ostr: string
        ;[ostr, addconclusio] = this.delconclusio(cc.get(k)!, addconclusio)
        this.s.push(ostr)
        this.collectcount++
      }
    }
    // `!checksuffragium() || ... || $version =~ /196/`: checksuffragium() is evaluated first
    this.checksuffragium()
    if (t(s(addconclusio))) this.s.push(s(addconclusio))
  }

  /** delconclusio($ostr, $conclusio) for 1960 */
  delconclusio(ostr: string, conclusio: PV): [string, PV] {
    const re = /^(\$(?!Oremus).*?(\n|$)((_|\s*)(\n|$))*)/mu
    const m = re.exec(ostr)
    if (m) {
      conclusio = m[1]
      ostr = ostr.slice(0, m.index) + ostr.slice(m.index + m[0].length)
    }
    return [ostr, conclusio]
  }

  /** getcommemoratio($wday, $ind, $lang) */
  getcommemoratio(wdayIn: string, ind: number): PV {
    const st = this.st
    let wday = wdayIn
    const w = this.officestring(wday, ind === 1)
    let c: Sections = {}
    let m = /no\s+(\w+)?\s*commemoratio/iu.exec(s(st.rule))
    if (m && (!t(m[1]) || new RegExp(m[1], 'iu').test(wday)) && !(st.hora === 'Vespera' && n(st.vespera) === 3 && ind === 1)) return ''
    if (st.hora === 'Vespera' && ind === 3 && n(st.rank) >= 6 && !rx(/Adv|Quad|Passio|Epi|Corp|Nat|Cord|Asc|Dominica|;;6/iu, w.Rank)) return ''
    const rank = split(/;;/u, w.Rank)
    if (n(rank[2]) < 2.1 && n(rank[2]) !== 1.15
      && (/Feria/u.test(s(rank[1])) || (/Infra Octav/iu.test(s(rank[0])) && n(st.rank) >= 5 && rx(/Sancti/iu, st.winner)))) return undefined

    if ((m = /(ex|vide)\s+(.*)\s*$/iu.exec(s(rank[3])))) {
      let file = m[2]
      const cm = /Comex=(.*?);/iu.exec(s(w.Rule))
      if (cm && n(st.rank) < 5) file = cm[1]
      if (/^C[1-3](?![v\d])/u.test(file) && rx(/Pasc/iu, st.dayname[0])) file = file.replace(/p?$/u, 'p')
      file = `${file}.txt`
      if (/^C/u.test(file)) file = `Commune/${file}`
      c = { ...this.ss(file) }
      if (rx(/C10/u, st.cwinner) && /C6/u.test(file)) c['Versum 3'] = c['Versum 1']
      if (/;;(ex|vide)\s+(.*)\s*$/iu.test(s(c.Rank))) throw new Error('getcommemoratio: second-level commune not ported')
    }
    else c = { [HASHREF_KEY]: undefined as unknown as string }

    if (!t(s(st.rank))) rank[0] = s(w.Officium) // sic: tests the scalar $rank
    let o: PV = w.Oratio
    if (/N\./u.test(s(o)) && t(s(w.Name))) o = this.replaceNdot(s(o), s(w.Name))
    if (!t(s(o)) && rx(/Oratio Dominica/iu, w.Rule)) {
      wday = wday.replace(/-[0-9]/u, '-0').replace(/Epi1-0/u, 'Epi1-0a')
      const w1 = this.officestring(wday, false)
      o = w1.OratioW ?? w1.Oratio
    }
    o = or(o, w[`Oratio ${ind}`], w[`Oratio ${4 - ind}`], c.Oratio)

    const papal = this.papalRule(w.Rule)
    if (papal.length) throw new Error('papal_prayer: not ported')
    if (/N\./u.test(s(o))) {
      const name: PV = t(s(w.Name)) ? w.Name : (papal.length ? 1 : '')
      if (t(s(name))) o = this.replaceNdot(s(o), s(name))
    }
    if (!t(s(o))) return ''
    if (!/^[$&/!{#]/u.test(s(o))) o = s(o).replace(/^(?:v. )?/u, 'v. ')

    let a: PV = w[`Ant ${ind}`]
    if (!t(s(a)) || (rx(/Epi1-0a|01-12t/u, st.winner) && st.hora === 'Vespera' && n(st.vespera) === 3)) {
      if (!/Epi[2-6]-0/u.test(wday)) a = w[`Ant ${4 - ind}`]
      else a = this.ss('Psalterium/Special/Major Special.txt')['Feria Ant 3']
    }
    if (!t(s(a))) a = c[`Ant ${ind}`]
    a = this.replaceNdot(s(a), s(w.Name))
    if (/tempora/iu.test(wday)) {
      if (st.month === 12 && ((st.hora === 'Vespera' && st.day >= 17 && st.day <= 23) || (st.hora === 'Laudes' && (st.day === 21 || st.day === 23)))) {
        const v = this.ss('Psalterium/Special/Major Special.txt')
        a = st.hora === 'Vespera' ? v[`Adv Ant ${st.day}`] : v[`Adv Ant ${st.day}L`]
      }
    }
    if (!t(s(a))) return ''
    a = this.postprocessAnt(s(a))
    let v: PV = w[`Versum ${ind}`]
    if (rx(/Epi1-0a|01-12t/u, st.winner)) v = n(st.vespera) === 1 && st.day === 10 ? c['Versum 2'] : c['Versum Tertia']
    if (!t(s(v))) v = or(w[`Versum ${4 - ind}`], c[`Versum ${ind}`], c[`Versum ${4 - ind}`], this.getfrompsalterium('Versum', ind), 'versus missing')
    v = this.postprocessVr(s(v))
    a = s(a).replace(/\s*\*\s*/u, ' ')
    return `!${this.tt.translate('Commemoratio')} ${s(rank[0])}\nAnt. ${s(a)}\n_\n${s(v)}\n_\n$Oremus\n${s(o)}\n`
  }

  /** vigilia_commemoratio($fname, $lang) for 1960 */
  vigiliaCommemoratio(fnameIn: string): string {
    const st = this.st
    const dt = `${String(st.month).padStart(2, '0')}-${String(st.day).padStart(2, '0')}`
    if (!/(08-14|06-23|06-28|08-09)/u.test(dt)) return ''
    let fname = fnameIn
    if (!/\.txt$/u.test(fname)) fname += '.txt'
    if (!/(Tempora|Sancti)/iu.test(fname)) fname = `Sancti/${fname}`
    const w = this.ss(fname)
    const vigil = this.tt.translate('Vigil')
    let o: PV
    if (new RegExp(vigil, 'iu').test(s(w.Rank))) {
      o = w.Oratio
      if (!t(s(o)) && /(?:ex|vide) C1v/u.test(s(w.Rank))) throw new Error('vigilia C1v: not ported')
    }
    else if ('Oratio Vigilia' in w) o = w['Oratio Vigilia']
    if (!t(s(o))) return ''
    throw new Error('vigilia_commemoratio output: not ported')
  }

  /** getrefs($w, $lang, $ind, $rule) */
  getrefs(wIn: PV, ind: number, rule: PV): string {
    const st = this.st
    let w = s(wIn)
    let c: Sections = {}
    const RE = /([\s\S]*?)@([a-z0-9/-]+?):([a-z0-9 ]*)(?::([\s\S]*))?([\s\S]*)/iu
    let m: RegExpExecArray | null
    while ((m = RE.exec(w))) {
      this.before = m[1]
      let file = m[2]
      let item = m[3]
      this.after = m[5]
      const subs = m[4]
      item = item.replace(/\s*$/u, '')
      if (/^feria$/iu.test(file)) throw new Error('getrefs @Feria: not ported')
      if (rx(/Pasc/iu, st.dayname[0])) file = file.replace(/(C[23])/gu, '$1p')
      const sh = this.ss(`${file}.txt`)
      if (/(commemoratio|Octava)/iu.test(item)) throw new Error('getrefs commemoratio/Octava item: not ported')
      if (/oratio/iu.test(item)) {
        let rm: RegExpExecArray | null
        if ((rm = /;;(ex|vide)\s+(.*)\s*$/iu.exec(s(sh.Rank)))) {
          let f2 = rm[2]
          if (/^C[1-3]a?$/u.test(f2) && rx(/Pasc/iu, st.dayname[0])) f2 += 'p'
          f2 = `${f2}.txt`
          if (/^C/u.test(f2)) f2 = `Commune/${f2}`
          c = { ...this.ss(f2) }
          if (/;;(ex|vide)\s+(.*)\s*$/iu.test(s(c.Rank))) throw new Error('getrefs: second-level commune not ported')
        }
        else c = { [HASHREF_KEY]: undefined as unknown as string }
        let a: string = t(chompd(sh[`Ant ${ind}`])) ? chompd(sh[`Ant ${ind}`]) : chompd(c[`Ant ${ind}`])
        if (!t(a)) {
          if (/tempora/iu.test(file)) a = this.getfrompsalterium('Ant', ind)
          if (!t(a)) a = `${file} Ant ${ind} missing\n`
        }
        a = this.postprocessAnt(a)
        let v: string = t(chompd(sh[`Versum ${ind}`])) ? chompd(sh[`Versum ${ind}`]) : chompd(c[`Versum ${ind}`])
        if (!t(v)) {
          if (/tempora/iu.test(file)) v = this.getfrompsalterium('Versum', ind)
          if (!t(v)) v = `${file} Versus ${ind} missing\n`
        }
        v = this.postprocessVr(v)
        let o = ''
        if (!/proper/u.test(item)) {
          const i = item.replace(/\sgregem.*/iu, '')
          o = s(or(sh[i], c[i]))
          if (!t(o)) o = `${file}:${item} missing\n`
          else if (!/\$Oremus/iu.test(o)) o = `$Oremus\n${o}`
        }
        if (/CPapa(e)?([CMD])=(.*?);/iu.test(s(rule))) throw new Error('getrefs papal: not ported')
        if (/N\./u.test(o) && t(s(sh.Name))) o = this.replaceNdot(o, s(sh.Name))
        a = doInclusionSubstitutions(a, subs)
        v = doInclusionSubstitutions(v, subs)
        o = doInclusionSubstitutions(o, subs)
        a = a.replace(/\s*\*\s*/u, ' ')
        if (!t(s(this.before))) this.before = `!${this.tt.translate('Commemoratio')} ${s(sh.Officium)}`
        w = `${s(this.before)}\nAnt. ${a}\n_\n${v}_\n${o}_\n${s(this.after)}`
        continue
      }
      let a = s(sh[item])
      if (t(s(this.after)) && !/^\s*$/u.test(s(this.after))) this.after = `_\n${s(this.after)}`
      if (t(s(this.before)) && !/^\s*$/u.test(s(this.before))) this.before = `${s(this.before)}_\n`
      if (!t(a)) a = `${file} ${item} missing\n`
      a = doInclusionSubstitutions(a, subs)
      w = s(this.before) + a + s(this.after)
    }
    return w.replace(/_\n_/gu, '_')
  }

  /** checksuffragium (specials.pl), complete */
  override checksuffragium(): boolean {
    const st = this.st
    const d0 = s(st.dayname[0])
    if (rx(/no suffragium/iu, st.rule) || !t(d0) || /Nat05|Quad6|Pasc[067]/iu.test(d0) || /Adv|Nat|Quad5/iu.test(d0)
      || (rx(/sancti/iu, st.winner) && n(st.rank) >= 3) || (rx(/tempora/iu, st.winner) && n(st.duplex) > 2)
      || (rx(/octav/iu, st.winnerH.Rank) && !rx(/post Octavam/iu, st.winnerH.Rank))
      || (t(s(this.octavcount)) || rx(/octav/iu, st.commemoratioH.Rank)) || rx(/C12/u, st.winner)) return false
    if (t(s(st.commemoratio))) {
      const r = split(/;;/u, st.commemoratioH.Rank)
      if (n(r[2]) >= 3 || rx(/in.*Octav/iu, st.commemoratioH.Rank) || /octav/iu.test(this.checkcommemoratio(st.commemoratioH))) return false
      for (let commemo of [...st.commemoentries, ...st.ccommemoentries].map(s)) {
        if (!this.d.exists(`Latin/${commemo}`) && !/txt$/iu.test(commemo)) commemo += '.txt'
        const ch = this.officestring(commemo, false)
        const cr = split(/;;/u, ch.Rank)
        if (n(cr[2]) >= 3 || rx(/in.*Octav/iu, ch.Rank) || /octav/iu.test(this.checkcommemoratio(ch))) return false
      }
    }
    return true
  }
}
