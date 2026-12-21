// Synced from officium-engine/src/engine/hours/specprima.ts via tools/bundle/sync-to-site.ts.
// Port of divinum-officium (commit 515a213f) web/cgi-bin/horas/specials/specprima.pl for
// Rubrics 1960, Latin, no GABC: lectio_brevis_prima, capitulum_prima, get_prima_responsory,
// martyrologium, gregor, luna.
import { dateToDays, daysToDate, getweek, leapyear, nextday } from '../../do/date'
import { perlNum as n, perlSplit, perlStr as s, perlTrue as t } from '../../do/perl'
import type { PV } from '../state'
import { Orationes } from './orationes'

const split = (sep: RegExp, v: PV) => perlSplit(s(v), sep)
const rx = (re: RegExp, v: PV) => re.test(s(v))

const ORDINALS = [
  'prima', 'secúnda', 'tértia', 'quarta',
  'quinta', 'sexta', 'séptima', 'octáva',
  'nona', 'décima', 'undécima', 'duodécima',
  'tértia décima', 'quarta décima', 'quinta décima', 'sexta décima',
  'décima séptima', 'duodevicésima', 'undevicésima', 'vicésima',
  'vicésima prima', 'vicésima secúnda', 'vicésima tértia', 'vicésima quarta',
  'vicésima quinta', 'vicésima sexta', 'vicésima séptima', 'vicésima octáva',
  'vicésima nona', 'tricésima',
]

export class Specprima extends Orationes {
  /** lectio_brevis_prima($lang) */
  override lectioBrevisPrima(): [string, PV] {
    const brevisH = this.ss('Psalterium/Special/Prima Special.txt')
    const name = this.gettempora('Lectio brevis Prima')
    let brevis = s(brevisH[name])
    const comment = /per annum/iu.test(name) ? 5 : 1
    brevis = `$benedictio Prima\n${brevis}\n$Tu autem`
    return [brevis, comment]
  }

  /** capitulum_prima($lang, $withresponsory): returns [text] so `push(...capitulumPrima)` pushes 1 item */
  override capitulumPrima(withresponsory: boolean): string[] {
    const st = this.st
    const brevis = this.ss('Psalterium/Special/Prima Special.txt')
    const key = 'Dominica' // $version !~ /196[03]/ is false in 1960
    const capit = `${s(brevis[key])}\n$Deo gratias\n_\n`
    this.setcomment(this.label, 'Source', 0)

    const resp: string[] = []
    if (withresponsory) {
      resp.push(...split(/\n/u, brevis.Responsory))
      let primaresponsory: PV = this.getPrimaResponsory()
      const wpr = st.winnerH
      if ('Versum Prima' in wpr) primaresponsory = wpr['Versum Prima']
      if (t(s(primaresponsory))) {
        resp[2] = `V. ${s(primaresponsory)}`
      }
      resp.push('_')
    }
    resp.push(...split(/\n/u, brevis.Versum))
    this.postprocessShortResp(resp)
    return [capit + resp.join('\n')]
  }

  /** get_prima_responsory($lang) */
  getPrimaResponsory(): string {
    const st = this.st
    let key = this.gettempora('Prima responsory')
    const m = /Doxology=(Nat|Epi|Pasch|Asc|Corp|Heart)/iu.exec(s(st.rule))
      ?? /Doxology=(Nat|Epi|Pasch|Asc|Corp|Heart)/iu.exec(s(st.commemoratioH.Rule))
    if (m) key = m[1]
    if (st.month === 12 && st.day > 8 && st.day < 16 && !/12/u.test(String(st.day))) {
      key = 'Adv'
    }
    if (/Corp|Heart/u.test(key)) key = ''
    if (!t(key)) return ''
    const th = this.ss('Psalterium/Special/Prima Special.txt')
    return s(th[`Responsory ${key}`])
  }

  /** martyrologium($lang): returns [text] so `push(...martyrologium)` pushes 1 item */
  override martyrologium(): string[] {
    const st = this.st
    let out = ''
    const aKey = `${getweek(st.day, st.month, st.year, true)}-${(n(st.dayofweek) + 1) % 7}`
    this.ss('Martyrologium/Mobile.txt') // loaded (and cached) before overwritten by Martyrologium1960
    const aH = this.ss('Martyrologium1960/Mobile.txt')

    let mobile: PV = ''
    let hd = 0
    if (aKey in aH) mobile = `${s(aH[aKey])}\n`
    // sic: upstream writes `$mobile = $m{'10-DU'}` where `%m` is an undeclared empty global hash -> undef
    if (st.month === 10 && n(st.dayofweek) === 6 && st.day > 23 && st.day < 31 && '10-DU' in aH) mobile = undefined
    if (/Pasc0-1/iu.test(aKey)) hd = 1
    if (rx(/ex C9/iu, st.winnerH.Rank) && 'Defuncti' in aH) { mobile = aH.Defuncti; hd = 1 }

    if (hd === 1) {
      out = `v. ${s(mobile)}_\n${out}`
      mobile = ''
    }

    const next = nextday(st.month, st.day, st.year)
    const [mStr, dStr] = split(/-/u, next)
    const m = n(mStr)
    const d = n(dStr)
    const y = (m === 1 && d === 1) ? st.year + 1 : st.year
    const fname = this.d.exists(`Latin/Martyrologium1960/${next}.txt`)
      ? this.checkfile(`Martyrologium1960/${next}.txt`)
      : this.checkfile(`Martyrologium/${next}.txt`)

    const lines = this.doRead(fname)
    if (lines.length) {
      const [luna] = (st.year >= 1900 && st.year < 2200)
        ? this.gregor(m, d, y)
        : this.luna(m, d, y)
      lines[0] = `${s(lines[0])} ${luna}`
      let prefix = 'v. '
      for (const line of lines) {
        if ([...line].length > 3 && !/^\/:/u.test(line) && !/\([,;:]+[zZ]?\)/u.test(line)) {
          out += `${prefix}${line}\n`
        }
        else {
          out += `${line}\n`
        }
        prefix = 'r. '
        if (t(s(mobile)) && /_/u.test(line)) {
          out += `${prefix}${s(mobile)}`
          mobile = ''
        }
      }
    }
    out += this.tt.prayer('Conclmart')
    return [out]
  }

  /** luna($month, $day, $year, 'Latin') */
  luna(month: number, day: number, year: number): [string, string] {
    const epact2008 = 23
    const edays = dateToDays(1, 0, 2008)
    const lunarmonth = 29.53059
    const diff = dateToDays(day, month - 1, year) - edays + epact2008
    const mult = Math.floor(diff / lunarmonth)
    let dist = Math.floor(diff - mult * lunarmonth - 0.25)
    if (dist <= 0) dist = 30 + dist
    return [`Luna ${ORDINALS[dist - 1]}. Anno ${year}\n`, ' ']
  }

  /** gregor($month, $day, $year, 'Latin') */
  gregor(month: number, dayIn: number, year: number): [string, string] {
    let day = dayIn
    const golden = year % 19
    const epact = [29, 10, 21, 2, 13, 24, 5, 16, 27, 8, 19, 30, 11, 22, 3, 14, 25, 6, 17]
    const om = [30, 29, 30, 29, 30, 29, 30, 29, 30, 29, 30, 29, 30, 100]

    if (golden === 18) om[12] = 29
    else om[12] = 30
    if (leapyear(year) && month > 2) om[1] = 30
    if (golden === 0) om.unshift(30)
    if (golden === 8 || golden === 11) om.unshift(30)

    if (leapyear(year) && month === 2 && day >= 24) {
      if (day === 29) day = 24
    }

    const tVal = dateToDays(day, month - 1, year)
    const dArr = daysToDate(tVal)
    const yday = dArr[7]
    let num = -epact[golden] - 1
    let i = 0
    while (num < yday) {
      num += om[i]
      i++
    }
    num -= om[i - 1]
    const gday = yday - num
    return [`Luna ${ORDINALS[gday - 1]} Anno Dómini ${year}\n`, ' ']
  }
}
