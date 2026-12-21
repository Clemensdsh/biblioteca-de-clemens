// Synced from officium-engine/src/engine/hours/specials.ts via tools/bundle/sync-to-site.ts.
// Port of divinum-officium (commit 515a213f) web/cgi-bin/horas/specials.pl and
// specials/{psalmi,capitulis,hymni,preces}.pl for Rubrics 1960, Latin, Office, $column 1,
// $votive 'Hodie', no GABC. %winner2/%commune2 are never read: columnsel() is true for Latin.
// setbuild*() only write $buildscript, which is not part of the output: left out.
import { perlNum as n, perlSplit, perlStr as s, perlTrue as t } from '../../do/perl'
import type { Sections } from '../../do/setupstring'
import type { PV } from '../state'
import { chompd, Horas } from './horas'

const split = (sep: RegExp, v: PV) => perlSplit(s(v), sep)
const rx = (re: RegExp, v: PV) => re.test(s(v))
const VERSION_1960 = true // $version =~ /196/, /1960/, /1955|1960/, /19(?:55|60|62)/ ...

export class Specials extends Horas {
  /** `state $precdomfer` of getpreces() */
  private precdomfer: number | undefined

  // ---- specials.pl -------------------------------------------------------------------------

  /** specials(\@s, $lang, $special) */
  specials(script: string[], special = false): string[] {
    const st = this.st
    this.octavam = ''
    const w = st.winnerH
    const i = st.hora === 'Laudes' ? ' 2' : st.hora === 'Vespera' ? ` ${s(st.vespera)}` : ''
    if (!special && `Special ${st.hora}${i}` in w) return this.loadspecial(w[`Special ${st.hora}${i}`])

    this.s = []
    const tt = [...script]
    let specialflag = false
    let skipflag = false
    let tind = 0

    while (tind < tt.length) {
      let item = s(tt[tind++]).replace(/\s*$/u, '')
      if (!/^\s*#/u.test(item)) {
        if (!skipflag) this.s.push(item)
        continue
      }
      if (skipflag) this.s.push('\n')
      this.label = item
      skipflag = false

      let m: RegExpExecArray | null
      if (/Capitulum/u.test(item) && (m = /Capitulum Versum 2(.*);?$/imu.exec(s(st.rule)))) {
        const cv2hora = m[1]
        if (/nisi ad Laudes/iu.test(cv2hora) && st.hora === 'Laudes') continue
        if (!((/ad Laudes tantum/iu.test(cv2hora) && st.hora !== 'Laudes')
          || (/ad Laudes et Vesperas/iu.test(cv2hora) && !/^(?:Laudes|Vespera)$/u.test(st.hora)))) {
          if (st.hora !== 'Completorium') {
            const c = st.communeH
            this.s.push(`#${this.tt.translate('Versus in loco')}`, w['Versum 2'] ?? c['Versum 2'], '')
          }
          skipflag = true
          continue
        }
      }

      const ite = /#(.+?)(\s|$)/u.exec(item)?.[1] ?? ''
      // Perl interpolates $ite into the pattern
      const omitRe = new RegExp(`Omit.*? ${ite}`, 'iu')
      if (omitRe.test(s(st.rule))
        && !(/Capitulum/u.test(item) && (m = /Capitulum Versum 2( etiam ad Vesperas)?/iu.exec(s(st.rule))) && ((t(m[1]) && st.hora === 'Vespera') || st.hora === 'Laudes'))
        && (!/Omit ad Matutinum/u.test(s(st.rule)) || st.hora === 'Matutinum')) {
        skipflag = true
        this.comment = 1
        if (!new RegExp(`Omit.*? ${ite} mute`, 'iu').test(s(st.rule))) this.setcomment(this.label, 'Preces', this.comment)
        continue
      }

      if (/Prelude/u.test(item)) {
        if (`Prelude ${st.hora}` in w) this.s.push(w[`Prelude ${st.hora}`])
        continue
      }

      if (/Ave only/iu.test(s(st.rule)) && /incipit/iu.test(item)) {
        this.setcomment(this.label, 'Preces', 2)
        while (!/^\s*#/u.test(s(tt[tind]))) {
          if (!/(Pater|Credo)/u.test(s(tt[tind]))) this.s.push(s(tt[tind]))
          else if (/Ave/u.test(s(tt[tind]))) this.s.push('$Ave Maria')
          tind++
        }
        continue
      }

      if (/Commemoratio officii parvi/u.test(item)) throw new Error('Commemoratio officii parvi: not ported')

      if (/preces/iu.test(item)) {
        skipflag = !this.preces(item)
        this.setcomment(this.label, 'Preces', skipflag ? 1 : 0)
        if (t(s(this.precesferiales)) && /Dominicales/iu.test(item)) {
          if (!skipflag) this.s.push('$rubrica Preces flexis genibus')
        }
        if (!skipflag) this.s.push(this.getpreces(st.hora, /Dominicales/u.test(item)))
        continue
      }

      if (/invitatorium/iu.test(item)) {
        this.invitatorium()
        continue
      }

      if (/psalm/iu.test(item)) {
        this.psalmi()
        continue
      }

      if (/Capitulum/iu.test(item) && st.hora === 'Prima') {
        this.s.push(...this.capitulumPrima(/Responsorium/iu.test(item)))
        continue
      }

      if (/Lectio brevis/iu.test(item) && st.hora === 'Completorium') {
        const lectio = this.ss('Psalterium/Special/Minor Special.txt')
        this.s.push(item, lectio['Lectio Completorium'])
        continue
      }

      if (/Capitulum/iu.test(item) && /^(?:Tertia|Sexta|Nona|Completorium)$/iu.test(st.hora)) {
        if (st.hora === 'Completorium') this.s.push(this.tt.translate(item))
        this.s.push(this.capitulumMinor())
        continue
      }

      if (/Capitulum/iu.test(item) && /^(?:Laudes|Vespera)$/u.test(st.hora)) {
        this.s.push(this.capitulumMajor())
      }

      if (/Regula/iu.test(item)) throw new Error('Regula: not ported')

      if (/Lectio brevis/iu.test(item) && st.hora === 'Prima') {
        const [b, c] = this.lectioBrevisPrima()
        if (/regula/iu.test(s(this.label))) this.label = ''
        this.setcomment(this.label, 'Source', c)
        if (!t(s(this.label))) {
          const comment = s(this.s.pop())
          let regula = s(this.s.pop())
          regula = regula.replace(/\.?:\/\s*$/u, ` ${comment}:/`)
          this.s.push(regula)
        }
        this.s.push(b)
        continue
      }

      if (/Hymnus/u.test(item)) {
        this.s.push(this.gethymn())
        continue
      }

      if (/Canticum/u.test(item)) {
        this.canticum(item)
        continue
      }

      if (/Oratio/u.test(item)) {
        const primeOrCompline = /^(?:Prima|Completorium)$/iu.test(st.hora)
        const triduum = /Limit.*?Oratio/u.test(s(st.rule))
        const params: { special?: number } = {}
        if (primeOrCompline && triduum) {
          skipflag = true
          params.special = 1
        }
        if (!primeOrCompline || triduum) {
          this.oratio(st.month, st.day, params)
          continue
        }
      }

      if (/Suffragium/iu.test(item) && /^(?:Laudes|Vespera)$/u.test(st.hora)) {
        if (!this.checksuffragium() || rx(/Quad5/iu, st.dayname[0]) || rx(/Quad6/iu, st.dayname[0])) {
          this.setcomment(this.label, 'Suffragium', 0)
          this.s.push('\n')
          continue
        }
        throw new Error('getsuffragium: not ported (never reached in 1960?)')
      }

      if (/Martyrologium/u.test(item)) {
        this.setcomment(this.label, 'Martyrologium', 0)
        this.s.push(...this.martyrologium())
        if (!/ex C9/u.test(s(st.rule))) this.s.push('', '$Pretiosa')
        continue
      }

      if (item === '#Commemoratio defunctorum') {
        item = item.slice(1)
        this.s.push(this.tt.translate(s(this.label)))
        const ps = this.ss('Psalterium/Special/Prima Special.txt')
        this.s.push(ps[item])
        continue
      }

      if (/Antiphona finalis/u.test(item)) {
        if (t(s(this.litaniaflag)) || specialflag) continue
        this.s.push(`#${this.tt.translate('Antiphona finalis BMV')}`)
        const d0 = s(st.dayname[0])
        if (/Adv|Nat/iu.test(d0) || st.month === 1 || (st.month === 2 && st.day < 2) || (st.month === 2 && st.day === 2 && !/Completorium/iu.test(st.hora)))
          this.s.push('$ant Alma Redemptoris Mater')
        else if ((st.month === 2 || st.month === 3 || /Quad/iu.test(d0)) && !/Pasc/iu.test(d0))
          this.s.push('$ant Ave Regina caelorum')
        else if (/Pasc/u.test(d0)) this.s.push('$ant Regina caeli')
        else this.s.push('$ant Salve Regina')
        this.s.push('&Divinum_auxilium')
        continue
      }

      let flag = false
      if (st.votive === 'Hodie') {
        const d0 = s(st.dayname[0])
        const dow = n(st.dayofweek)
        if (st.month === 4 && st.day === 25 && (!/Pasc0/u.test(d0) || dow > 1)) flag = true
        if (st.month === 4 && st.day === 27 && /Pasc0/u.test(d0) && dow === 2) flag = true
        if (st.month === 4 && st.day === 26 && /Pasc0/u.test(d0) && dow === 2) flag = true
        if (/Laudes Litania/iu.test(s(st.rule)) && rx(/Sancti/u, st.winner) && st.day !== 25) st.rule = s(st.rule).replace(/Laudes Litania/giu, '')
      }

      this.s.push(this.tt.translate(s(this.label)))

      if (/Conclusio/iu.test(item) && st.hora === 'Laudes' && st.month === 4
        && (/Laudes Litania/iu.test(s(st.rule)) || rx(/Laudes Litania/iu, st.commemoratioH.Rule) || rx(/Laudes Litania/iu, st.scripturaH.Rule) || flag)) {
        const pw = this.ss('Psalterium/Special/Preces.txt')
        this.s.push('$Domine exaudi', '&Benedicamus_Domino', '')
        const lit = split(/\n\n/u, pw.Litania)
        lit.push('', '')
        this.s.push(...[lit[0], lit.at(-1)!, lit[1], lit.at(-2)!, lit[2]].map(x => x as string))
        skipflag = true
        this.litaniaflag = 1
      }

      if (/Conclusio/u.test(item) && /Special Conclusio/iu.test(s(st.rule))) {
        this.s.push(w.Conclusio)
        skipflag = true
        specialflag = true
      }

      if (/Conclusio/u.test(item) && !rx(/C9/iu, st.commune) && !/C9/iu.test(st.votive)) {
        const dirge = this.dirge()
        if ((dirge || (rx(/Vesperae Defunctorum/u, w.Rule) && n(st.vespera) === 3)) && st.hora === 'Vespera') {
          this.s.push(this.tt.prayer('DefunctV'))
          skipflag = true
          specialflag = true
        }
        else if ((dirge || rx(/Matutinum et Laudes Defunctorum/u, w.Rule)) && st.hora === 'Laudes') {
          this.s.push(this.tt.prayer('DefunctM'))
          skipflag = true
          specialflag = true
        }
      }
    }
    return this.s
  }

  /** setcomment($label, $comment, $ind, $lang, $prefix): pushes onto @s */
  setcomment(labelIn: PV, comment: string, ind: PV, prefix?: string) {
    let label = s(labelIn)
    if (n(ind) > -1) {
      label = this.tt.translate(label)
      const comm = this.ss('Psalterium/Comment.txt')
      let c = s(split(/\n/u, comm[comment])[n(ind)])
      if (t(prefix)) c = `${prefix} ${c}`
      if (/\}\s*/u.test(label)) label = label.replace(/\}\s*$/u, ` ${c}}`)
      else label += `{${c}}`
    }
    this.s.push(label)
  }

  /** getproprium($name, $lang, $flag) */
  getproprium(nameIn: string, flag: PV): [string, number] {
    const st = this.st
    let name = nameIn
    let w = ''
    let c = 0
    const wh = st.winnerH
    if (name in wh) {
      w = s(wh[name])
      c = rx(/Sancti/u, st.winner) ? 3 : 2
    }
    if (t(w)) return [w, c]

    if (!t(w) && t(s(st.communetype)) && (rx(/^ex/iu, st.communetype) || t(s(flag)))) {
      let com: Sections = st.communeH
      let cn = s(st.commune)
      const substitute = name === 'Nocturn 1 Versum' ? 'Versum 1'
        : name === 'Responsory TertiaM' ? 'Nocturn 1 Versum'
          : (name === 'Versum Tertia' || name === 'Responsory SextaM') ? 'Nocturn 2 Versum'
              : (name === 'Versum Sexta' || name === 'Responsory NonaM') ? 'Nocturn 3 Versum'
                  : name === 'Versum Nona' ? 'Versum 2'
                    : ''
      let loop = 0
      while (!t(w) && loop < 5) {
        loop++
        let m: RegExpExecArray | null
        if (name in com) {
          w = s(com[name])
          c = 4
          break
        }
        else if (/^C/iu.test(cn) && substitute && substitute in com) {
          w = s(com[substitute])
          c = 4
          name += ` ex ${substitute}`
          break
        }
        else if (!/^C/iu.test(cn) && ((m = /;;(ex|vide)\s*(C[0-9a-z]+)/iu.exec(s(com.Rank))) || (m = /;;(ex|vide)\s*(SanctiM?\/.*?)\s/iu.exec(s(com.Rank))))) {
          const ctype = m[1]
          if (ctype === 'vide' && !t(s(flag))) break
          const fn = m[2]
          cn = /^Sancti/iu.test(fn) ? fn : `Commune/${fn}`
          com = this.ss(`${cn}.txt`)
          continue
        }
        else break
      }
      if (t(w)) w = this.replaceNdot(w)
    }
    return [w, c]
  }

  /** checkmtv($version, \%winner) */
  checkmtv(): string {
    return rx(/C[45]/u, this.st.winnerH.Rule) ? '1' : ''
  }

  /** getanthoras($lang) */
  getanthoras(): [PV, number] | [] {
    const st = this.st
    if (!rx(/Antiphonas horas/iu, st.rule) && !rx(/Antiphonas horas/iu, st.communerule)) return []
    // $version =~ /(1960|Newcal)/ sets $1 = '1960'
    if (n(st.rank) < 6) return []
    let w: PV = st.winnerH['Ant Laudes']
    let c = rx(/Sancti/u, st.winner) ? 3 : 2
    if (!t(s(w)) && rx(/ex\s*/iu, st.communetype)) {
      w = st.communeH['Ant Laudes']
      c = 4
    }
    const ant = split(/\n/u, w)
    const ind = st.hora === 'Prima' ? 0 : st.hora === 'Tertia' ? 1 : st.hora === 'Sexta' ? 2 : 4
    let a: PV = ''
    if (ant.length > 3) a = ant[ind]
    return [a, c]
  }

  /** getantvers($item, $ind, $lang) */
  getantvers(item: string, ind: number): [string, number] {
    const st = this.st
    let [w, c] = this.getproprium(`${item} ${ind}`, 1)
    if (!t(w) && ind > 1) [w, c] = this.getproprium(`${item} ${4 - ind}`, 1)
    if (!t(w) && st.hora === 'Vespera' && /Ant/iu.test(item) && rx(/Tempora\/Quadp[12]/iu, st.winner)) {
      w = this.getseant()
      if (t(w)) c = 0
    }
    if (!t(w)) {
      w = this.getfrompsalterium(item, ind)
      c = 0
    }
    if (t(w)) w = /Versum/iu.test(item) ? this.postprocessVr(w) : this.postprocessAnt(w)
    else w = `${item} ${ind} missing`
    return [w, c]
  }

  /** getseant($lang) */
  getseant(): string {
    const st = this.st
    const key = `seant${String(st.month).padStart(2, '0')}-${String(st.day).padStart(2, '0')}`
    const d = this.d.directorium.get('stransfer', key, st.year)
    if (t(d)) return s(this.ss(`Tempora/${d}.txt`)['Ant 3'])
    return ''
  }

  /** getfrompsalterium($item, $ind, $lang) */
  getfrompsalterium(item: string, ind: number): string {
    const c = this.ss('Psalterium/Special/Major Special.txt')
    const name = `${this.gettempora('getfrompsalterium major')} ${item}`
    let w = c[`${name} ${ind}`]
    if (!t(w)) w = c[`${name} 1`]
    if (!t(w)) w = c[`${name} 3`]
    if (!t(w)) w = c[`${name} 2`]
    return s(w)
  }

  /** checksuffragium */
  checksuffragium(): boolean {
    // with 1960 every branch below returns 0 before the commemoratio checks matter:
    // $dayname[0] =~ /Adv|Nat|Quad5/ ... ; ported in full when first reached
    const st = this.st
    const d0 = s(st.dayname[0])
    if (rx(/no suffragium/iu, st.rule) || !t(d0) || /Nat05|Quad6|Pasc[067]/iu.test(d0) || /Adv|Nat|Quad5/iu.test(d0)
      || (rx(/sancti/iu, st.winner) && n(st.rank) >= 3) || (rx(/tempora/iu, st.winner) && n(st.duplex) > 2)
      || (rx(/octav/iu, st.winnerH.Rank) && !rx(/post Octavam/iu, st.winnerH.Rank))
      || rx(/octav/iu, st.commemoratioH.Rank) || rx(/C12/u, st.winner)) return false
    throw new Error('checksuffragium: commemoratio branch not ported')
  }

  /** loadspecial($str) */
  loadspecial(str: PV): string[] {
    return split(/\n/u, str)
  }

  /** replaceNdot($s, $lang, $name) */
  replaceNdot(str: string, nameIn?: string): string {
    if (!/N\./u.test(str)) return str
    const st = this.st
    let name = s(nameIn)
    if (!t(name)) name = s(st.winnerH.Name)
    if (!t(name)) name = s(st.commemoratioH.Name)
    let names = split(/\n/u, name)
    if (/^[OÓ],?\s|O Doctor optime/u.test(str) && /Ant=/u.test(name)) names = names.filter(x => /Ant=/u.test(x))
    else if (/Oratio=/u.test(name)) names = names.filter(x => /Oratio=/u.test(x))
    let n0 = s(names[0]).replace(/^.*?=/u, '')
    if (t(n0)) {
      n0 = n0.replace(/[\r\n]/gu, '')
      str = str.replace(/N\. .*? N\./u, () => n0)
      str = str.replace(/N\./gu, () => n0)
    }
    return str
  }

  // ---- psalmi.pl ---------------------------------------------------------------------------

  /** psalmi($lang) */
  psalmi() {
    this.psalmnum1 = 0
    this.psalmnum2 = 0
    if (this.st.hora === 'Matutinum') { this.psalmiMatutinum(); return }
    const duplexf = VERSION_1960
    const psalmi = /^(?:Laudes|Vespera)$/iu.test(this.st.hora) ? this.psalmiMajor() : this.psalmiMinor()
    this.antetpsalm(psalmi, duplexf)
  }

  /** psalmi_minor($lang) */
  psalmiMinor(): string[] {
    const st = this.st
    const hora = st.hora
    const dow = n(st.dayofweek)
    const psalmiH = this.ss('Psalterium/Psalmi/Psalmi minor.txt')
    let ant: PV
    let psalms: PV
    let prefix: PV
    const psalmi = split(/\n/u, psalmiH[hora])
    let i = 2 * dow
    if (hora === 'Completorium' && dow === 6 && rx(/Dominica/iu, st.winnerH.Rank) && !rx(/Nat/u, st.dayname[0])) i = 12
    if (rx(/Psalmi\s*(minores)*\s*Dominica/iu, st.rule)
      || (rx(/Psalmi\s*(minores)*\s*Dominica/iu, st.communerule) && !rx(/Psalmi\s*(?:minores)*\s*ex Psalterio/iu, st.rule))) i = 0
    if (rx(/horas1960 feria/iu, st.rule) || (rx(/Sancti/iu, st.winner) && n(st.rank) < 5)
      || ((rx(/sancti/iu, st.winner) || rx(/Nat[23]/iu, st.winner)) && n(st.rank) < 6 && hora !== 'Completorium')) i = 2 * dow
    if (hora === 'Completorium' && dow === 6 && rx(/Dominica/iu, st.winnerH.Rank) && !rx(/Nat/u, st.dayname[0])) i = 12
    ant = chompd(psalmi[i])
    psalms = chompd(psalmi[i + 1])
    if ((/117/u.test(s(psalms)) && n(st.laudes) === 2) || rx(/Prima=53/iu, st.rule)) psalms = s(psalms).replace(/117/u, '53')

    let comment = 0
    if (hora === 'Completorium') {
      if (rx(/tempora/iu, st.winner) && dow > 0 && rx(/Dominica/iu, st.winnerH.Rank) && n(st.rank) < 6) {
        // nothing
      }
      else if ((rx(/Psalmi\s*(minores)*\s*Dominica/iu, st.rule) || rx(/Psalmi\s*(minores)*\s*Dominica/iu, st.communerule)) && n(st.rank) >= 6) {
        ant = chompd(psalmi[0])
        psalms = chompd(psalmi[1])
        prefix = ''
        comment = 6
      }
      const w = st.winnerH
      ant = t(s(w[`Ant Completorium${s(st.vespera)}`])) ? w[`Ant Completorium${s(st.vespera)}`] : t(s(w['Ant Completorium'])) ? w['Ant Completorium'] : ant
    }

    if (rx(/tempora/iu, st.winner) || rx(/pasc/iu, st.dayname[0])) {
      let ind = hora === 'Prima' ? 0 : hora === 'Tertia' ? 1 : hora === 'Sexta' ? 2 : hora === 'Nona' ? 4 : -1
      let name = this.gettempora('Psalmi minor')
      if (name === 'Adv') {
        name = s(st.dayname[0])
        if (st.day > 16 && st.day < 24 && dow) name = `Adv4${dow + 1}`
      }
      if (name === 'Pasch' && (!rx(/Pasc7/iu, st.dayname[0]) || /Completorium/iu.test(hora))) ind = 0
      if (t(name) && ind >= 0) {
        const a = split(/\n/u, psalmiH[name])
        ant = chompd(a[ind])
        comment = 1
      }
    }

    ant = s(ant).replace(/^.*?=\s*/u, '')
    let feastflag = 0
    if (hora !== 'Completorium') {
      let [w, c]: [PV, number] = this.getproprium(`Ant ${hora}`, 0)
      if (!t(s(w)) && !rx(/Psalmi\s*(?:minores)*\s*ex Psalterio/iu, st.rule) && !(n(st.rank) < 6 && dow > 0)) {
        const r = this.getanthoras()
        w = r[0]
        c = r[1] ?? 0
      }
      if (t(s(w))) {
        ant = chompd(w)
        comment = c
      }
      if ((rx(/Psalmi\s*(?:minores)*\s*Dominica/iu, st.rule) || rx(/Psalmi\s*(?:minores)*\s*Dominica/iu, st.communerule))
        && !rx(/Psalmi\s*(?:minores)*\s*ex Psalterio/iu, st.rule) && !(n(st.rank) < 6 && dow > 0)) feastflag = 1
      if (n(st.rank) < 6) feastflag = 0
      if (rx(/Dominica/iu, st.winnerH.Rank) && !rx(/Nat|Pasc6/iu, st.dayname[0])) feastflag = 0
      if (feastflag === 1) prefix = `${this.tt.translate('Psalmi Dominica, antiphonae')} `
    }

    this.setcomment(this.label, 'Source', comment, s(prefix))

    if (rx(/Minores sine Antiphona/iu, st.winnerH.Rule)) ant = ''
    let m = /([\s\S]*?);;/u.exec(s(ant))
    if (m) ant = m[1]

    if (hora === 'Prima') psalms = s(psalms).replace(/,?\[\d+\]/gu, '')
    const psalm = split(/,/u, psalms)
    if (hora === 'Prima' && feastflag) psalm[0] = '53'
    // quicumque: ($version !~ /1955|196/ || $dayname[0] =~ /Pent01/i) && ...
    if (rx(/Pent01/iu, st.dayname[0]) && hora === 'Prima' && rx(/(Epi|Pent)/iu, st.dayname[0]) && dow === 0
      && !rx(/Non dicitur Quicumque/iu, st.rule)
      && (rx(/(Adv|Pent01|Pasc1)/iu, st.dayname[0]) || this.checksuffragium())) {
      psalm.push('234')
    }
    m = null
    return [`${s(ant)};;${psalm.join(';')}`]
  }

  /** antetpsalm(\@psalmi, $duplexf, $lang): output to @s */
  antetpsalm(psalmi: string[], duplexf: boolean) {
    let lastant = ''
    for (let i = 0; i < psalmi.length; i++) {
      const idx = psalmi[i].indexOf(';;')
      let ant = idx < 0 ? psalmi[i] : psalmi[i].slice(0, idx)
      const psalms = idx < 0 ? '' : psalmi[i].slice(idx + 2)
      if (t(ant)) {
        if (t(lastant)) { this.s.pop(); this.s.push(`Ant. ${lastant}`, '\n') }
        ant = ant.replace(/~?\n/gu, ' ')
        ant = this.postprocessAnt(ant)
        let antp = ant
        if (!duplexf) {
          antp = antp.replace(/\s+\*.*/u, '').replace(/,$/u, '.')
        }
        this.s.push(`Ant. ${antp}`)
        lastant = ant.replace(/\* /u, '')
      }
      const p = split(/;/u, psalms)
      for (let j = 0; j < p.length; j++) {
        let q = p[j]
        q = q.replace(/(\(.*?-.*?\))(.*')$/u, '$2$1')
        q = q.replace(/[(-]/gu, ',')
        q = q.replace(/\)/u, '')
        if (j < p.length - 1) q = `-${q}`
        q = q.replace(/-'/u, "'-")
        this.s.push(`&psalm(${q})`, '\n')
      }
    }
    if (t(lastant)) this.s[this.s.length - 1] = `Ant. ${lastant}`
  }

  // ---- capitulis.pl ------------------------------------------------------------------------

  /** _format_capitulum(\$text) */
  formatCapitulum(text: string): string {
    const lines = split(/\n/u, text)
    lines[1] = s(lines[1]).replace(/^(?:[vV]\.\s*)?/u, 'v. ')
    if (s(lines.at(-1)).indexOf('$Deo gratias') !== 0) lines.push('$Deo gratias')
    return lines.join('\n')
  }

  /** minor_reponsory($lang) */
  minorResponsory(): string {
    const st = this.st
    const capit = this.ss('Psalterium/Special/Minor Special.txt')
    let name = `${this.gettempora('Capitulum minor')} ${st.hora}`
    if (st.hora === 'Completorium') name = 'Completorium'
    let resp: PV
    let vers: PV
    if (t(s(resp = capit[`Responsory ${name}`]))) {
      resp = s(resp).replace(/\s*$/u, '')
    }
    else if (t(s(resp = capit[`Responsory breve ${name}`])) && t(s(vers = capit[`Versum ${name}`]))) {
      vers = s(vers).replace(/\s*$/u, '')
      resp = replaceFirstWs(s(resp), `\n_\n${vers}`)
    }
    if (st.hora === 'Completorium') {
      if (t(s(resp))) resp = `${s(resp)}\n_\n`
      resp = s(resp) + s(capit['Versum 4'])
    }
    else {
      const rname = `Responsory ${st.hora}`
      let [wr] = this.getproprium(rname, 1)
      if (!t(wr)) {
        const replace: Record<string, string> = { Tertia: 'Versum Tertia', Sexta: 'Versum Sexta', Nona: 'Versum Nona' }
        ;[wr] = this.getproprium(`Responsory Breve ${st.hora}`, 1)
        if (t(wr)) wr = replaceFirstWs(wr, '\n_\n')
        const [vers2] = this.getproprium(replace[st.hora], 1)
        wr += vers2
      }
      resp = t(wr) ? wr : resp
    }
    const c = split(/\n/u, resp)
    this.postprocessShortResp(c)
    return c.join('\n')
  }

  /** capitulum_minor($lang) */
  capitulumMinor(): string {
    const st = this.st
    const capit = this.ss('Psalterium/Special/Minor Special.txt')
    let name = `${this.gettempora('Capitulum minor')} ${st.hora}`
    if (st.hora === 'Completorium') name = 'Completorium'
    let cap = s(capit[name]).replace(/\s*$/u, '')
    const comment = /Dominica|Feria/u.test(name) ? 5 : 1
    name = `Capitulum ${st.hora}`
    if (st.hora === 'Tertia' && !/C12/u.test(st.votive)) name = name.replace(/Tertia/u, 'Laudes')
    const [w, c] = this.getproprium(name, 1)
    cap = t(w) ? w : cap
    if (st.hora !== 'Completorium') this.setcomment(this.label, 'Source', t(w) ? c : comment)
    cap = this.formatCapitulum(cap)
    return `${cap}\n_\n${this.minorResponsory()}`
  }

  /** capitulum_major($lang) */
  capitulumMajor(): string {
    const st = this.st
    let name = 'Capitulum Laudes'
    if (rx(/12-25/u, st.winner) && n(st.vespera) === 1) name = 'Capitulum Vespera 1'
    if (rx(/C12/u, st.winner) && st.hora === 'Vespera') name = 'Capitulum Vespera'
    let [cap, c] = this.getproprium(name, 1)
    if (!t(cap)) {
      const capit = this.ss('Psalterium/Special/Major Special.txt')
      name = `${this.gettempora('Capitulum major')} ${st.hora}`
      cap = s(capit[name])
    }
    cap = this.formatCapitulum(cap)
    this.setcomment(this.label, 'Source', c)
    return cap
  }

  // ---- hymni.pl ----------------------------------------------------------------------------

  /** gethymn($lang) */
  gethymn(): string {
    const st = this.st
    let name = ''
    let hymn: PV = ''
    let hymnsource = ''
    let versum: PV = ''
    let section = this.tt.translate('Hymnus')
    if (st.hora === 'Matutinum') {
      [hymn, name] = this.hymnusmatutinum()
      if (!t(s(hymn))) hymnsource = 'Matutinum'
      section = ''
    }
    else if (st.hora === 'Laudes' || st.hora === 'Vespera') {
      [hymn, name] = this.hymnusmajor()
      name = `Hymnus ${name}`
      if (!t(s(hymn))) hymnsource = 'Major'
      section = `_\n!${section}`
      const ind = st.hora === 'Laudes' ? 2 : n(st.vespera)
      ;[versum] = this.getantvers('Versum', ind)
    }
    else {
      name = `Hymnus ${st.hora}`
      if (st.hora === 'Tertia' && rx(/Pasc7/u, st.dayname[0])) name = name.replace(/ /u, ' Pasc7 ')
      hymnsource = st.hora === 'Prima' ? 'Prima' : 'Minor'
      section = `#${section}`
    }
    if (hymnsource) {
      const h = this.ss(`Psalterium/Special/${hymnsource} Special.txt`)
      hymn = h[name]
    }
    let hy = s(hymn)
    hy = hy.replace(/^(?:v\.\s*)?(\p{Lu})/u, 'v. $1')
    hy = hy.replace(/\*\s*/gu, '')
    hy = hy.replace(/_\n(?!!)/gu, '_\nr. ')
    let output = `${section}\n${hy}`
    if (t(s(versum))) output += `_\n${s(versum)}`
    return output
  }

  /** hymnusmajor($lang) */
  hymnusmajor(): [PV, string] {
    const st = this.st
    const w = st.winnerH
    let hymn: PV = ''
    let name = 'Hymnus'
    if (st.hora === 'Vespera') name += this.checkmtv()
    if ((!(`${name} Vespera` in w) && (n(st.vespera) === 3 && !(`${name} Vespera 3` in w)))
      && ((n(st.vespera) === 3 && 'Hymnus Vespera 3' in w) || 'Hymnus Vespera' in w)) name = 'Hymnus'
    if (this.hymnFlag('2')) {
      if (st.hora === 'Laudes') name += ' Matutinum'
      if (st.hora === 'Vespera') name += ' Laudes'
    }
    else if (this.hymnFlag('3') && st.hora === 'Laudes') {
      throw new Error('hymnshiftmerge: not ported')
    }
    else name += ` ${st.hora}`
    if (st.hora === 'Vespera' && n(st.vespera) === 3) [hymn] = this.getproprium(`${name} 3`, 1)
    if (!t(s(hymn))) [hymn] = this.getproprium(name, 1)
    if (!t(s(hymn))) {
      name = `${this.gettempora('Hymnus major')} ${st.hora}`
      if (/Day0/iu.test(name) && /Laudes/iu.test(name)
        && (rx(/Epi[2-6]/u, st.dayname[0]) || rx(/Quadp/iu, st.dayname[0]) || rx(/Novembris/iu, w.Rank) || rx(/Octobris/iu, w.Rank)))
        name += ' hiemalis'
    }
    return [hymn, name]
  }

  // ---- preces.pl ---------------------------------------------------------------------------

  /** preces($item) */
  override preces(item: string): boolean {
    const st = this.st
    if (rx(/C12/iu, st.winner) || rx(/Omit.*? Preces/iu, st.rule) || n(st.duplex) > 2 || rx(/Pasc[67]/iu, st.dayname[0])) return false
    this.precesferiales = 0
    const dow = n(st.dayofweek)
    if (dow && !(dow === 6 && /vespera/iu.test(st.hora))
      && (!rx(/sancti/iu, st.winner) && (rx(/Preces/iu, st.rule) || rx(/Adv|Quad(?!p)/iu, st.dayname[0]) || this.emberday()))
      && (/[35]/u.test(String(dow)) || this.emberday())) {
      this.precesferiales = 1
      return true
    }
    if (/Dominicales/iu.test(item)) {
      let dominicales = true
      if (t(s(st.commemoratio))) {
        const r = split(/;;/u, st.commemoratioH.Rank)
        if (n(r[2]) >= 3 || rx(/Octav/iu, st.commemoratioH.Rank) || /octav/iu.test(this.checkcommemoratio(st.commemoratioH))) {
          dominicales = false
        }
        else if (st.commemoentries.length) {
          for (let k = 0; k < st.commemoentries.length; k++) {
            let commemo = s(st.commemoentries[k])
            if (!this.d.exists(`Latin/${commemo}`) && !/txt$/iu.test(commemo)) {
              commemo += '.txt'
              st.commemoentries[k] = commemo // sic: foreach aliases the array element
            }
            const c = this.officestring(commemo, false)
            const cr = split(/;;/u, c.Rank)
            if (n(cr[2]) >= 3 || rx(/Octav/iu, c.Rank) || /octav/iu.test(this.checkcommemoratio(c))) dominicales = false
          }
        }
      }
      if (dominicales && (!rx(/octav/iu, st.winnerH.Rank) || rx(/post octav/iu, st.winnerH.Rank)) && !/Octav/iu.test(this.checkcommemoratio(st.winnerH))) {
        this.precesferiales = this.preces('Feriales') ? 1 : 0
        return true
      }
    }
    return false
  }

  /** getpreces($hora, $lang, $flag) */
  getpreces(hora: string, flag: boolean): string {
    let src: string
    let key: string
    if (/^(?:Tertia|Sexta|Nona)$/u.test(hora)) { src = 'Minor'; key = 'Feriales' }
    else if (/^(?:Laudes|Vespera)$/u.test(hora)) { src = 'Major'; key = `feriales ${hora}` }
    else if (hora === 'Completorium') { src = 'Minor'; key = 'Dominicales' }
    else if (flag) {
      if (this.precdomfer === undefined) this.precdomfer = hora === 'Prima' ? 1 : 0
      src = 'Prima'
      key = `Dominicales Prima ${((this.precdomfer + 1) % 2) + 1}`
      this.precdomfer++
    }
    else { src = 'Prima'; key = 'feriales Prima' }
    return s(this.ss(`Psalterium/Special/${src} Special.txt`)[`Preces ${key}`])
  }

  /** checkcommemoratio(\%w) (orationes.pl) */
  checkcommemoratio(w: Sections): string {
    for (const k of ['Commemoratio', 'Commemoratio 1', 'Commemoratio 2', 'Commemoratio 3']) if (t(s(w[k]))) return w[k]
    return ''
  }

  /** canticum($item, $lang) (horas.pl) */
  canticum(item: string) {
    const st = this.st
    let ant: PV
    let ant2: PV
    const duplexf0 = VERSION_1960
    if (st.hora === 'Completorium') {
      this.s.push(`#${this.tt.translate(item.slice(1))}`)
      const [w] = this.getproprium(`Ant 4${s(st.vespera)}`, 0)
      if (t(w)) [ant, ant2] = split(/\n/u, w)
      else {
        const a = this.ss('Psalterium/Special/Minor Special.txt')
        ant = a['Ant 4']
      }
    }
    else {
      this.comment = rx(/sancti/iu, st.winner) ? 3 : 2
      this.setcomment(item, 'Source', this.comment, this.tt.translate('Antiphona'))
      const num = st.hora === 'Laudes' ? 2 : 3
      const key = num === 3 ? n(st.vespera) : num
      const [a] = this.ant123special()
      ant = a
      if (!t(s(ant))) [ant] = this.getantvers('Ant', key)
    }
    const num = st.hora === 'Laudes' ? 2 : st.hora === 'Completorium' ? 4 : 3
    this.antetpsalm([`${s(ant)};;${229 + num}`], duplexf0)
    if (t(s(ant2))) this.s[this.s.length - 1] = `Ant. ${s(ant2)}`
  }

  /** ant123_special($lang) */
  ant123special(): [PV, PV] {
    const st = this.st
    let ant: PV
    let duplexf: PV
    if (st.month === 12 && (st.day > 16 && st.day < 24) && rx(/tempora/iu, st.winner)) {
      const specials = this.ss('Psalterium/Special/Major Special.txt')
      if (st.hora === 'Laudes' && (st.day === 21 || st.day === 23)) ant = specials[`Adv Ant ${st.day}L`]
      else if (st.hora === 'Vespera') {
        ant = specials[`Adv Ant ${st.day}`]
        duplexf = 1
      }
    }
    else if (rx(/^Sancti/u, st.winner) && n(st.vespera) === 3) {
      const r = this.papalRule(st.winnerH.Rule)
      if (r.length && /C/iu.test(s(r[1]))) {
        ant = s(this.ss('Commune/C4.txt')['Ant 3 summi Pontificis'])
      }
    }
    return [ant, duplexf]
  }

  /** special($name, $lang) (horasscripts.pl; All Souls): re-enters specials() with $special set */
  override special(name: string): string {
    const w = this.st.winnerH
    if (name in w) return `${chompd(w[name])}\n`
    if (/^#/u.test(name)) return this.specials([name], true).join('\n')
    return `${name} is missing`
  }

  // ---- defined in later files --------------------------------------------------------------

  invitatorium(): void { throw new Error('invitatorium: not ported') }
  psalmiMatutinum(): void { throw new Error('psalmi_matutinum: not ported') }
  /** psalmi_major($lang) */
  psalmiMajor(): string[] {
    const st = this.st
    const hora = st.hora
    const dow = n(st.dayofweek)
    const psalmiH = this.ss('Psalterium/Psalmi/Psalmi major.txt')
    let name = hora
    if (hora === 'Laudes') name += s(st.laudes)
    const psalmi = split(/\n/u, psalmiH[`Day${dow} ${name}`])
    let comment: PV = 0
    let prefix = `${this.tt.translate('Psalmi et antiphonae')} `

    let antiphones: string[] = []
    if (hora === 'Laudes' && st.month === 12 && st.day > 16 && st.day < 24 && dow > 0) {
      antiphones = split(/\n/u, psalmiH[`Day${dow} Laudes3`])
    }

    let w: PV
    let c: PV
    const wh = st.winnerH
    if (hora === 'Vespera' && n(st.vespera) === 3) {
      if ('Ant Vespera 3' in wh) {
        w = wh['Ant Vespera 3']
        c = rx(/Tempora/u, st.winner) ? 2 : 3
      }
      else if (!('Ant Vespera' in wh) && rx(/ex/u, st.communetype)) {
        ;[w, c] = this.getproprium('Ant Vespera 3', 1)
      }
    }
    if (!t(s(w)) && `Ant ${hora}` in wh) {
      w = wh[`Ant ${hora}`]
      c = rx(/Tempora/u, st.winner) ? 2 : 3
    }
    if (t(s(st.antecapitulum))) {
      w = st.antecapitulum
      c = 3
    }
    else if (t(s(w))) {
      // setbuild2
    }
    else if (t(s(st.communetype)) && rx(/ex/u, st.communetype)) {
      ;[w, c] = this.getproprium(`Ant ${hora}`, 1)
    }
    if (t(s(w))) {
      antiphones = split(/\n/u, w)
      comment = c
    }

    let p: string[]
    if ((rx(/Psalmi Dominica/iu, st.rule) || (t(s(st.communeH.Rule)) && rx(/Psalmi Dominica/iu, st.communeH.Rule)))
      && !/;;\s*[0-9]+/u.test(s(antiphones[0]))
      && !rx(/Psalmi Feria/iu, st.rule)) {
      prefix = `${this.tt.translate('Psalmi, antiphonae')} `
      let h = hora
      if (hora === 'Laudes') h += '1'
      p = split(/\n/u, psalmiH[`Day0 ${h}`])
    }
    else {
      p = [...psalmi]
    }

    const lim = 5
    if (antiphones.length) {
      let lastM: RegExpExecArray | null = null
      const match = (re: RegExp, str: PV): boolean => {
        const r = re.exec(s(str))
        if (r) { lastM = r; return true }
        return false
      }
      for (let i = 0; i < lim; i++) {
        let aflag = false
        const pm = /;;([\s\S]*)/u.exec(s(p[i]))
        let pi = pm ? pm[1] : 'missing'
        if (i === 4 && hora === 'Vespera' && !rx(/no Psalm5/iu, st.rule)
          && ((!t(s(st.antecapitulum))
            && ((n(st.vespera) === 3 && (match(/Psalm5 (Vespera3)=([0-9]+)/iu, st.rule) || (match(/Psalm5 (Vespera3)=([0-9]+)/iu, st.communeH.Rule) && s(c) === '4')))
              || (match(/Psalm5 (Vespera)=([0-9]+)/iu, st.rule) || (match(/Psalm5 (Vespera)=([0-9]+)/iu, st.communeH.Rule) && s(c) === '4'))))
            || match(/Psalm5 (VesperaAnte)=([0-9]+)/iu, st.antecapitulum))) {
          pi = lastM![2]
          aflag = true
        }
        const ai = s(antiphones[i])
        let am: RegExpExecArray | null
        psalmi[i] = (/;;[0-9;\n]+/u.test(ai) && !aflag) ? ai
          : (am = /^([\s\S]*?);;/u.exec(ai)) ? `${am[1]};;${pi}`
              : `${ai};;${pi}`
      }
    }

    if (this.alleluiaRequired()
      && (!(`Ant ${hora}` in wh) || rx(/C10/u, st.commune))
      && !t(s(st.antecapitulum))
      && !rx(/ex/iu, st.communetype)) {
      psalmi[0] = s(psalmi[0]).replace(/[^\n]*(?=;;)/u, () => this.tt.alleluiaAnt())
      psalmi[1] = s(psalmi[1]).replace(/[^\n]*(?=;;)/u, '')
      psalmi[2] = s(psalmi[2]).replace(/[^\n]*(?=;;)/u, '')
      psalmi[psalmi.length - 1] = s(psalmi.at(-1)).replace(/[^\n]*(?=;;)/u, '')
      psalmi[3] = s(psalmi[3]).replace(/[^\n]*(?=;;)/u, '')
    }

    if ((rx(/Adv|Quad/u, st.dayname[0]) || this.emberday()) && hora === 'Laudes') {
      prefix = `Laudes:${s(st.laudes)} ${prefix}`
    }
    this.setcomment(this.label, 'Source', comment, prefix)
    return psalmi
  }
  capitulumPrima(_resp: boolean): string[] { throw new Error('capitulum_prima: not ported') }
  lectioBrevisPrima(): [string, PV] { throw new Error('lectio_brevis_prima: not ported') }
  oratio(_month: number, _day: number, _params: { special?: number }): void { throw new Error('oratio: not ported') }
  martyrologium(): string[] { throw new Error('martyrologium: not ported') }
  hymnusmatutinum(): [PV, string] { throw new Error('hymnusmatutinum: not ported') }
}

/** $x =~ s/\s*$/REPL/ : Perl replaces at the leftmost position where \s*$ matches */
function replaceFirstWs(text: string, repl: string): string {
  const m = /\s*$/u.exec(text)!
  // the leftmost match of \s*$ starts where the trailing whitespace starts; Perl's $ may also
  // match before a final newline, which is inside that whitespace, so the start is the same
  return text.slice(0, m.index) + repl
}
