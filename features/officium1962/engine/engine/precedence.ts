// Synced from officium-engine/src/engine/precedence.ts via tools/bundle/sync-to-site.ts.
// Port of precedence(), occurrence() and their helpers from divinum-officium
// web/cgi-bin/horas/horascommon.pl (commit 515a213f), for 'Rubrics 1960 - 1960', Latin, Office
// only (no missa), general calendar. Branches that only run for other versions are left out;
// everything else follows the Perl statement by statement, including its quirks (marked "sic").
// concurrence() (Vespers and Compline) is not ported yet.
import { dayOfWeek, getSday, getweek, leapyear, monthday as monthdayFn, nextday } from '../do/date'
import { type Directorium } from '../do/directorium'
import { perlNum as n, perlRegex, perlSplit, perlStr as s, perlTrue as t } from '../do/perl'
import { type Loader, parseFileWith, type Sections } from '../do/setupstring'
import { perlSubst } from '../do/subst'
import { vero } from '../do/vero'
import { hashFromRef, type OfficeState, type PV } from './state'

const split = (sep: RegExp, v: PV) => perlSplit(s(v), sep)

export interface EngineData {
  loader: Loader
  directorium: Directorium
  /** does web/www/horas/<path> exist (e.g. "Latin/Commune/C2p.txt") */
  exists: (path: string) => boolean
  /** web/www/horas/horas.dialog */
  dialog: string
}

export class Precedence {
  st: OfficeState
  protected d: EngineData

  constructor(state: OfficeState, data: EngineData) {
    this.st = state
    this.d = data
  }

  // ---- helpers -------------------------------------------------------------------------

  protected setupstring(fname: PV): Sections {
    return this.d.loader.setupstring('Latin', s(fname)) ?? {}
  }

  /** subdirname(): plain Roman folders for this version */
  protected sub(dir: string) { return `${dir}/` }

  /** checklatinfile(\$f): Roman files only exist or not (no M/OP fallback for this version) */
  protected checklatinfile(f: string): boolean {
    return this.d.exists(`Latin/${f.replace(/\.txt$/u, '')}.txt`)
  }

  /** officestring($lang, $fname, $flag) */
  officestring(fname: PV, flag = false): Sections {
    const st = this.st
    const f = s(fname)
    if (!/^Tempora[^/]*\/(?:Pent|Epi)/u.test(f) || /^Tempora[^/]*\/Pent0[1-5]/u.test(f)) {
      const h = { ...this.setupstring(f) }
      if (/Feria.*?(III|IV) Adv/iu.test(s(h.Rank)) && st.day > 16) h.Rank = s(h.Rank).replace(/;;2\.1/u, ';;4.9')
      return h
    }
    st.monthday = monthdayFn(st.day, st.month, st.year, true, flag)
    if (!st.monthday) return { ...this.setupstring(f) }
    const h = { ...this.setupstring(f) }
    if (!Object.keys(h).length) return {}
    const rank = split(/;;/u, h.Rank)
    let m: PV = 0
    let w: PV = 0
    const md = /([0-9][0-9])([0-9])-[0-9]/u.exec(s(st.monthday))
    if (md) { m = md[1]; w = md[2] }
    if (t(s(m))) m = split(/\n/u, this.setupstring('Psalterium/Comment.txt').Menses)[n(m) - 8]
    if (t(s(w))) w = ['I.', 'II.', 'III.', 'IV.', 'V.'][n(w) - 1]
    rank[0] = `${s(rank[0])} ${s(w)} ${s(m)}`
    h.Rank = rank.join(';;')
    // sic: `$version =~ //i` re-uses the last successful pattern (the monthday regex), which never
    // matches the version, so every section of the monthly file is copied, Rank included
    for (const [k, v] of Object.entries(this.setupstring(`${this.sub('Tempora')}${s(st.monthday)}.txt`))) h[k] = v
    return h
  }

  protected transfered(str: PV): string {
    return this.d.directorium.transfered(s(str), this.st.year).result
  }

  /** extract_common($common_field, $office_rank, $version, $paschal_tide) */
  protected extractCommon(field: PV, paschal: boolean): [PV, PV] {
    const f = s(field)
    let ct: PV
    let c: PV
    let m = /^(ex|vide)\s*(?!Sancti)((?:[a-z\s]*\/)?C[0-9]+[a-z]*-*[123]*)/iu.exec(f)
    if (m) {
      ct = m[1]
      c = m[2]
      if (paschal) {
        const p = `Latin/${this.sub('Commune')}${c}p.txt`
        if (this.d.exists(p) || this.d.exists(p.replace('Cist', 'M'))) c += 'p'
      }
      if (t(c)) c = `${this.sub('Commune')}${c}.txt`
    }
    else if ((m = /(ex|vide)\s*Sancti(?:M|OP|Cist)?\/(.*)\s*$/iu.exec(f))) {
      ct = m[1]
      c = `${this.sub('Sancti')}${m[2]}.txt`
    }
    else if ((m = /(ex|vide)\s*(.*)\s*$/iu.exec(f))) {
      ct = m[1]
      const name = m[2].replace(/Tempora(?:M|OP|Cist)?\//iu, '')
      c = !/Sancti|Commune/iu.test(name) ? `${this.sub('Tempora')}${name}.txt` : `${name}.txt`
    }
    return [ct, c]
  }

  /** getdialog('communes') with the newlines removed, as a name table (split(',')) */
  protected communesNames(): { text: string, names: Map<string, string> } {
    const sections = parseFileWith(this.d.dialog, 'horas', c => vero(c, this.veroValues()))
    let c = s(sections.communes).replace(/\n$/u, '') // chomp
    c = c.replace(/\n$/u, '') // chomp again
    const hadNewline = c.includes('\n')
    c = c.replace(/\n/gsu, '')
    const parts = perlSplit(c, /,/u)
    const names = new Map<string, string>()
    for (let i = 0; i < parts.length; i += 2) names.set(parts[i], parts[i + 1])
    return { text: hadNewline ? 'nl' : '', names }
  }

  /** the subject values vero() sees now (%subjects of SetupString.pl) */
  veroValues() {
    const st = this.st
    return {
      rubrica: st.version, tempore: this.tempusId(), missa: undefined, die: this.daynameForCondition(),
      feria: n(st.dayofweek) + 1, commune: s(st.commune), votiva: st.votive, officio: s(st.dayname[1]),
      ad: st.hora, mense: st.month || undefined, dioecesis: st.dioecesis,
    }
  }

  /** get_tempus_id() (SetupString.pl) for this version */
  tempusId(): string {
    const st = this.st
    const vesp = /Vespera/iu.test(st.hora) || /Completorium/iu.test(st.hora)
    const octOrNov = /^(10|11)\d-/u.test(s(st.monthday))
    const d = s(st.dayname[0])
    const dow = n(st.dayofweek)
    const { month, day } = st
    let m: RegExpExecArray | null
    if (/^Adv/u.test(d)) return 'Adventus'
    if (/^Nat/u.test(d)) return (month === 1 && (day >= 6 || (day === 5 && vesp))) ? 'Epiphaniæ' : 'Nativitatis'
    if (/^Epi/u.test(d)) {
      return (month === 1 && day <= 13) ? 'Epiphaniæ'
        : (month === 1 || (month === 2 && (day === 1 || (day === 2 && !vesp)))) ? 'post Epiphaniam post partum'
          : month === 2 ? 'post Epiphaniam' : 'post Pentecosten in hieme'
    }
    if ((m = /^Quadp(\d)/u.exec(d)) && (Number(m[1]) < 3 || dow < 3)) {
      return (month === 1 || (month === 2 && (day === 1 || (day === 2 && !vesp)))) ? 'Septuagesimæ post partum' : 'Septuagesimæ'
    }
    if ((m = /^Quad(\d)/u.exec(d)) && Number(m[1]) < 5) return 'Quadragesimæ'
    if (/^Quad/u.test(d)) return 'Passionis' // sic: also Ash Wednesday to Saturday (Quadp3)
    if (/^Pasc0/u.test(d) && vesp && dow === 6) return 'Vigilia Paschalis'
    if (/^Pasc0/u.test(d)) return 'Octava Paschæ'
    if ((m = /^Pasc(\d)/u.exec(d)) && (Number(m[1]) < 5 || (Number(m[1]) === 5 && (dow < 3 || (!vesp && dow === 3))))) return 'post Octavam Paschæ'
    if (/^Pasc6-(5|6)/u.test(d)) return 'post Octavam Ascensionis' // sic: dayname[0] has no -day, never true
    if ((m = /^Pasc(\d)/u.exec(d)) && Number(m[1]) < 7) return 'Octava Ascensionis'
    if (/^Pasc/u.test(d)) return 'Octava Pentecostes'
    if (/^Pent01/u.test(d) && dow === 4) return 'Corpus Christi post Pentecosten'
    if (/^Pent02/u.test(d) && dow === 5) return 'SSmi Cordis post Pentecosten'
    if (/^Pent/u.test(d) && !octOrNov) return 'post Pentecosten'
    return 'post Pentecosten in hieme'
  }

  /** get_dayname_for_condition() (SetupString.pl) */
  daynameForCondition(): string {
    const st = this.st
    const vesp = /Vespera/iu.test(st.hora) || /Completorium/iu.test(st.hora)
    const { month, day, year } = st
    const w = s(st.winner)
    const dow = n(st.dayofweek)
    if (month === 1 && (day === 6 || (day === 5 && vesp))) return 'Epiphaniæ'
    if (month === 1 && (day === 13 || (day === 12 && vesp))) return 'Baptismatis Domini'
    if (/Quad6-[456]/u.test(w)) return 'Tridui Sacri'
    if (/Pasc0-0/u.test(w) && vesp && dow === 6) return 'Vigilia Paschalis'
    if (/10-DU/u.test(w) || /10-DU/u.test(s(st.commemoratio))) return 'regis DNJC'
    if (month === 11 && (day === 2 || (day === 3 && dow === 1) || (day === 1 && dayOfWeek(1, 11, year) !== 6 && vesp))) return 'Omnium Defunctorum'
    if (month === 11 && day === 3) return 'Malachiae'
    if (month === 11 && day === 4) return 'Caroli'
    if (month === 12 && day === 6) return 'Nicolai'
    if (month === 12 && day === 28) return 'Nat28'
    if (month === 12 && day === 29) return 'Nat29'
    if (/Doctor/iu.test(s(st.dayname[1])) || /Doctor/iu.test(s(st.dayname[2]))) return 'doctorum'
    if (month === 8 && (day === 6 || (day === 5 && vesp))) return 'transfigurationis'
    if (/09-15$|09-DT|Quad5-5$/u.test(w)) return 'septem doloris'
    if (/12-25/u.test(w)) return 'Nativitatis'
    if (/08-20|00-VB/u.test(w)) return 'Bernardi'
    if (/3 lectio/iu.test(s(st.winnerH.Rule))) return '3 lectionum'
    return ''
  }

  /** initiarule($month, $day, $year) (specmatins.pl) */
  initiarule(month = this.st.month, day = this.st.day, year = this.st.year): string {
    const key = `${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
    return this.d.directorium.get('stransfer', key, year).replace(/(XX-XX)?;;[^\n]*$/u, '')
  }

  /** nooctnat() */
  protected nooctnat(): boolean {
    return this.st.month < 12 || this.st.day < 25
  }

  /** climit1960($c): 0 no commemoration, 1 commemoration, 2 at Lauds only */
  climit1960(c: PV): number {
    const st = this.st
    if (!t(s(c))) return 0
    if (!/sancti/iu.test(s(c))) return 1
    if (/7-16/u.test(s(c)) && /C10/u.test(s(st.winner))) return 0
    const w = this.setupstring(st.winner)
    if (!/tempora|C10/iu.test(s(st.winner))) return 1
    const r = split(/;;/u, this.setupstring(c).Rank)
    if (/Dominica/iu.test(s(w.Rank))) {
      if ((!/(Vespera|Completorium)/iu.test(st.hora) && n(r[2]) >= 5) || n(r[2]) >= 6) return 1
      if (/Laudes/iu.test(st.hora) && n(r[2]) >= 5 && n(st.rank) < 6) return 1
    }
    else if (n(r[2]) >= 6) return 1
    else if (n(r[2]) > 1) return 2
    return 0
  }

  /** emberday() */
  emberday(): boolean {
    const st = this.st
    const dow = dayOfWeek(st.day, st.month, st.year)!
    if (dow < 3 || dow === 4) return false
    if (/Adv3|Quad1|Pasc7/iu.test(s(st.dayname[0]))) return true
    if (st.month !== 9) return false
    return /Quat[t]*uor/iu.test(s(st.winnerH.Rank)) || /Quat[t]*uor/iu.test(s(st.commemoratioH.Rank)) || /Quat[t]*uor/iu.test(s(st.scripturaH.Rank))
  }

  // ---- occurrence ------------------------------------------------------------------------

  /** occurrence($day, $month, $year, $version, $dioecesis, $tomorrow) */
  occurrence(day: number, month: number, year: number, tomorrow: boolean) {
    const st = this.st
    const dir = this.d.directorium
    st.transfervigil = '' // `our $transfervigil = ''` at the top of occurrence()
    let trank: PV = ''
    let srank: PV = ''
    let transfer: PV
    let permTransfer: PV
    let tempTransfer: PV
    let transfered: PV
    let sday = ''
    let tday = ''
    let sfile: PV = ''
    let tfile: PV = ''
    let weekname: PV = ''

    if (tomorrow) {
      sday = nextday(month, day, year)
      st.tomorrowname[0] = weekname = getweek(day, month, year, true)
      st.dayofweek = (dayOfWeek(day, month, year)! + 1) % 7
    }
    else {
      sday = getSday(month, day, year)
      weekname = st.dayname[0]
      st.dayofweek = dayOfWeek(day, month, year)
    }
    const officename: PV[] = [weekname, '', '']

    permTransfer = dir.get('tempora', sday).replace(/;;.*/u, '')
    // (`::letter` permanent transfers do not occur in the 1960 tables)
    let permTransfers = split(/~/u, permTransfer).map(p => (t(p) && !/tempora/iu.test(p) ? `${this.sub('Sancti')}${p}` : p))
    permTransfer = permTransfers.shift()

    let transfers0 = dir.get('transfer', sday, year)
    const tsrc = /;;(.*)/u.exec(transfers0)
    transfers0 = transfers0.replace(/;;(.*)/u, '')
    const transferSource = tsrc?.[1] // a stale $1 cannot matter: no permanent transfers in 1960
    let transfers: PV[] = split(/~/u, transfers0)
    if (t(transfers0)) {
      transfers = transfers.map(tr => (t(s(tr)) ? (!/tempora/iu.test(s(tr)) ? `${this.sub('Sancti')}${s(tr)}` : `${this.sub('Tempora')}${s(tr).replace(/Tempora\//u, '')}`) : tr))
      if (t(transferSource)) { permTransfer = ''; permTransfers = [] }
      if (/v$/u.test(s(transfers[0])) && !this.d.exists(`Latin/${s(transfers[0])}.txt`)) {
        if (!(leapyear(year) && /02-23v/u.test(s(transfers[0])))) {
          st.transfervigil = s(transfers.shift()).replace(/v$/u, '.txt')
        }
        transfer = ''
      }
      else transfer = transfers.shift()
    }

    // temporal
    tday = `${this.sub('Tempora')}${s(weekname)}${!/Nat/iu.test(s(weekname)) ? `-${s(st.dayofweek)}` : ''}`
    tempTransfer = (dir.get('transfer', tday, year) || dir.get('tempora', tday)).replace(/;;.*/u, '')
    if (/~/u.test(tempTransfer)) {
      const tr: PV[] = split(/~/u, tempTransfer)
      tempTransfer = tr.shift()
      if (/Tempora/iu.test(s(tr[0]))) tday = s(tr.shift())
      transfers = transfers.length ? [transfers.length] : tr // sic: `@transfers || @tr` is scalar(@transfers)
    }
    tfile = /Tempora/iu.test(s(tempTransfer)) ? tempTransfer : tday
    if (t(s(permTransfer)) && /tempora/iu.test(s(permTransfer)) && !this.transfered(permTransfer)) tfile = permTransfer
    else if (/tempora/iu.test(s(transfer))) {
      tfile = transfer
      transfer = transfers.shift()
    }
    else if (t(this.transfered(tfile))) {
      transfered = tfile
      tfile = ''
    }

    if (t(s(tfile)) && (this.checklatinfile(s(tfile)) || /Epi0/iu.test(s(weekname)))) {
      st.tname = `${s(tfile)}.txt`
      if (tomorrow) {
        st.tvesp = 1
        st.tempora = this.officestring(st.tname, true)
        trank = st.tempora.Rank
      }
      else {
        st.tvesp = /(Vespera|Completorium)/iu.test(st.hora) ? 3 : 2
        st.tempora = this.officestring(st.tname)
        trank = st.tempora.Rank
        st.initia = /!.*? 1:1-/u.test(s(st.tempora.Lectio1)) ? 1 : 0
      }
      st.trank = split(/;;/u, trank)
    }
    else {
      trank = ''
      st.tempora = hashFromRef()
      st.tname = ''
      st.trank = []
    }

    // sanctoral
    const kalentries = dir.get('kalendar', sday)
    st.commemoentries = split(/~/u, kalentries).map(k => (t(k) ? (!/tempora/iu.test(k) ? `${this.sub('Sancti')}${k}` : `${this.sub('Tempora')}${k.replace(/Tempora\//u, '')}`) : k))
    sfile = st.commemoentries.shift()

    if (t(s(permTransfer)) && /Sancti/u.test(s(permTransfer)) && !this.transfered(permTransfer)) {
      sfile = permTransfer
      st.commemoentries = permTransfers
    }
    else if (/Sancti/u.test(s(transfer))) {
      sfile = transfer
      st.commemoentries = [...transfers]
    }
    else if (t(s(sfile)) && t(this.transfered(sfile))) {
      transfered = sfile
      sfile = ''
    }

    if ((day === 23 || day === 22) && month === 2 && leapyear(year)) {
      sfile = /02-23o/u.test(s(sfile)) ? '' : /02-23/u.test(s(sfile)) ? `${this.sub('Sancti')}02-23r` : sfile
      st.commemoentries = st.commemoentries.filter(e => !/02-23o/u.test(s(e)))
    }

    if ((t(s(sfile)) && this.checklatinfile(s(sfile))) || !/Tempora/u.test(s(tempTransfer))) {
      if (t(s(sfile))) {
        st.sname = `${s(sfile)}.txt`
        st.saint = this.setupstring(st.sname)
        srank = st.saint.Rank
        st.srank = split(/;;/u, srank)
      }
      else {
        st.saint = {}
        srank = ''
        st.srank = []
      }

      if (/in.*octava/iu.test(s(st.srank[0])) && /Quad\d|Quadp3-[3-6]/u.test(s(st.tname))) {
        sfile = st.commemoentries.shift()
        if (this.checklatinfile(s(sfile))) {
          st.sname = `${s(sfile)}.txt`
          st.saint = this.setupstring(st.sname)
          srank = st.saint.Rank
          st.srank = split(/;;/u, srank)
        }
        else {
          srank = ''
          st.saint = hashFromRef()
          st.srank = []
        }
      }

      if (t(s(tempTransfer)) && !/Tempora/u.test(s(tempTransfer))) {
        tempTransfer = `${this.sub('Sancti')}${s(tempTransfer)}`
        if (this.checklatinfile(s(tempTransfer))) {
          const tt = this.setupstring(`${tempTransfer}.txt`)
          const tTrank = tt.Rank
          const tTr = split(/;;/u, tTrank)
          if (n(tTr[2]) >= n(st.srank[2])) {
            st.commemoentries.unshift(sfile)
            st.sname = `${tempTransfer}.txt`
            st.saint = tt
            srank = tTrank
            st.srank = tTr
          }
          else st.commemoentries.unshift(tempTransfer)
        }
      }

      if (tomorrow) {
        st.svesp = 1
        if (month === 11 && day === 1) {
          st.srank[2] = 1
          srank = ''
        }
        else if (month === 12 && day === 23) {
          srank = ''
          st.saint = hashFromRef()
          st.sname = ''
          st.srank = []
        }
      }
      else if (/(Vespera|Completorium)/iu.test(st.hora)) {
        st.svesp = 3
        if ((/vigilia/iu.test(s(srank)) && !/08-09/u.test(s(st.sname)))
          || (n(st.srank[2]) < 2 && t(s(trank)) && !(month === 1 && day > 6 && day < 13))) {
          srank = ''
          st.saint = hashFromRef()
          st.sname = ''
          st.srank = []
        }
        else if (n(st.dayofweek) === 6 && month === 11 && /Omnium Fidelium defunctorum/iu.test(s(srank)) && !t(st.caller)) {
          st.srank[2] = 1
          srank = ''
        }
      }
      else st.svesp = 2

      const tr2 = n(st.trank[2])
      const sr2 = n(st.srank[2])
      if ((tr2 >= 6 && sr2 < 6)
        || (!/Dominica(?!.*Trinitatis)|Feria|Sabbato|In Octava/iu.test(s(trank)) && (
          (tr2 >= 6 && sr2 < 2.1)
          // sic: tests the rank number against words, never true
          || (tr2 >= 5 && sr2 === 2 && /infra octavam|post Octavam Asc|Vigilia Pent/iu.test(s(st.srank[2]))))
        )
        || ((/vigil/iu.test(s(srank)) && st.dayofweek === 0 && month < 12) || (/(infra octavam|in octava)/iu.test(s(srank)) && this.nooctnat()))
        || (st.dayofweek === 0 && ((tr2 >= 6 && sr2 < 6) || (tr2 >= 5 && sr2 < 5)))) {
        srank = ''
        st.saint = hashFromRef()
        st.sname = ''
        st.srank = []
        st.commemoentries = []
      }
      else if ((sr2 >= 6 && tr2 < 6 && !(tr2 === 2.1 || tr2 === 3.9 || tr2 === 4.9 || /Dominica/iu.test(s(st.trank[0]))))
        || (/Dominica/iu.test(s(st.trank[0])) && !/Nat1/iu.test(s(st.dayname[0])) && tr2 <= 5 && sr2 >= 5 && /Festum Domini/iu.test(s(st.saint.Rule)))) {
        st.tname = trank = ''
        st.trank = []
        st.tempora = hashFromRef()
      }
    }
    else {
      srank = ''
      st.saint = hashFromRef()
      st.sname = ''
      st.srank = []
    }

    // In Festo Sanctae Mariae Sabbato (sic: `$tommorow` is never set, so that test is always true)
    if (st.dayofweek === 6 && n(st.trank[2]) < 1.4 && n(st.srank[2]) < 1.4 && !t(s(st.transfervigil)) && st.testmode !== 'Sanctoral') {
      if (!tomorrow) st.scriptura = st.tname
      if (n(st.trank[2]) === 1.15) {
        st.tname = s(st.tname).replace(/\.txt$/u, '')
        st.commemoentries.unshift(st.tname)
        st.commemoratio = st.tname
        st.comrank = st.trank[2]
      }
      st.tempora.Rank = trank = `Sanctæ Mariæ Sabbato;;Simplex;;1.3;;vide ${s(st.C10)}`
      st.tname = `${this.sub('Commune')}${s(st.C10)}.txt`
      st.trank = split(/;;/u, trank)
    }

    if (/Nat1/iu.test(s(st.tname)) && day > 28) {
      st.sname = `${this.sub('Tempora')}Nat${day}` // sic: no .txt, so setupstring finds nothing
      st.saint = this.setupstring(st.sname)
      srank = st.saint.Rank
      st.srank = split(/;;/u, srank)
    }
    else if (/Adv|Quad/u.test(s(st.dayname[0])) && n(st.srank[2]) > 6 && !/12-24/u.test(s(st.sname)) && !/Patronus/u.test(s(st.saint.Rule))) {
      st.srank[2] = 6.01
    }
    if (/Epi1-0/iu.test(s(st.tname)) && n(st.srank[2]) === 5.6) st.srank[2] = 2.9

    // occurrence of sanctoral and temporal
    const sr = () => n(st.srank[2])
    const tr = () => n(st.trank[2])
    if (!t(s(st.srank[2])) || sr() <= 1.1 || /Sanctæ Mariaæ Sabbato/iu.test(s(st.trank[0]))) st.sanctoraloffice = 0
    else if (sr() > tr()) st.sanctoraloffice = 1
    else if (/Dominica/iu.test(s(st.trank[0])) && !/Nat1/iu.test(s(st.dayname[0]))) {
      if (tr() <= 5 && (sr() >= 6 || (sr() >= 5 && /Festum Domini/iu.test(s(st.saint.Rule))))) st.sanctoraloffice = 1
      else if (/Conceptione Immaculata/u.test(s(st.srank[0]))) st.sanctoraloffice = 1
      else st.sanctoraloffice = 0
    }
    else st.sanctoraloffice = 0

    if (t(s(st.sanctoraloffice))) {
      st.rank = st.srank[2]
      officename[1] = `${s(st.srank[0])} ${s(st.srank[1])}`
      st.winner = st.sname
      st.vespera = st.svesp
      ;[st.communetype, st.commune] = this.extractCommon(st.srank[3], /Pasc/u.test(s(st.dayname[0])))
      const cm = /^(ex|vide)\s*(C[0-9]+[a-z]*)/iu.exec(s(st.srank[3]))
      if (cm) {
        const { text, names } = this.communesNames()
        const m = /^.*(C\d.*)\.txt/u.exec(s(st.commune))
        // sic: on failure $1 is the stale group of the last successful match
        const g1 = m ? m[1] : (text ? undefined : cm[1])
        officename[1] = `${s(officename[1])} ${s(st.communetype)} ${s(g1 === undefined ? undefined : names.get(g1))} [${s(st.commune)}]`
      }

      let transferedC: PV
      if (/01-12t/u.test(s(st.winner)) && /laudes/iu.test(st.hora)) {
        st.commemoentries.unshift('Sancti/01-06.txt')
        st.commemoratio = 'Sancti/01-06.txt'
        st.comrank = 5.6
      }
      else if ((sr() < 7 && !/01-01/u.test(s(st.sname)))
        && tr() >= (sr() >= 5 ? 2.1 : 1.5)
        && !(/Sangu/iu.test(s(st.srank[0])) && /Cor[dp]/iu.test(s(st.trank[0])))) {
        st.commemoentries.unshift(st.tname)
        st.commemoratio = st.tname
        st.comrank = st.trank[2]
        st.cvespera = st.tvesp
        officename[2] = `Commemoratio: ${s(st.trank[0])}`
        if (/Pasc5-[13]/iu.test(s(tfile))) officename[2] = s(officename[2]).replace(':', ' ad Laudes & Matutinum:')
        if (/Quattuor.*Sept/u.test(s(st.trank[0]))) officename[2] = s(officename[2]).replace(':', ' ad Laudes tantum:')
      }
      else if (t(s(transferedC = st.commemoentries[0]))) {
        st.commemoratio = `${s(transferedC)}.txt`
        const cr = split(/;;/u, this.setupstring(`${s(transferedC)}.txt`).Rank)
        st.comrank = cr[2]
        st.cvespera = st.svesp
        officename[2] = `Commemoratio: ${s(cr[0])}`
        if (n(cr[2]) < 6) officename[2] = s(officename[2]).replace(':', ' ad Laudes tantum:')
      }
      else if (t(s(transfered))) {
        if (!/Vespera|Completorium/iu.test(st.hora)) {
          const th = this.officestring(`${s(transfered)}.txt`)
          if (Object.keys(th).length) officename[2] = `Transfer: ${s(split(/;;/u, th.Rank)[0])}`
          else officename[2] = `Transfer: ${tday} file not found`
        }
        st.commemoratio = ''
        st.comrank = 0
      }
      else {
        st.comrank = 0
        st.commemoratio = ''
      }

      if (!t(s(officename[2])) && t(s(st.transfervigil))) {
        const vw = this.setupstring(st.transfervigil)
        if (Object.keys(vw).length) {
          const m = /!.*?(Vigilia .*)/u.exec(s(vw['Oratio Vigilia']))
          if (m) officename[2] = `Commemoratio: ${m[1]}`
        }
      }

      if (!t(s(officename[2])) && (t(s(st.saint['Commemoratio 2'])) || t(s(st.saint.Commemoratio)))) {
        let u = s(split(/\n/u, t(s(st.saint['Commemoratio 2'])) ? st.saint['Commemoratio 2'] : st.saint.Commemoratio)[0])
        const m = /@([a-z0-9/-]+?):/isu.exec(u)
        if (m) u = `!Commemoratio ${s(this.setupstring(`${m[1]}.txt`).Officium)}`
        if (/^!Commemoratio /u.test(u)) {
          u = u.replace(/^!Commemoratio /u, '')
          officename[2] = `Commemoratio: ${u}`
        }
        officename[2] = s(officename[2]).replace(':', ' ad Laudes tantum:')
      }

      if ((/matutinum/iu.test(st.hora) || (!t(s(officename[2])) && !/Vespera|Completorium/iu.test(st.hora)))
        && n(st.rank) < 7 && t(s(st.trank[0])) && !st.missa) {
        const scrip = this.officestring(st.tname)
        if (!('Lectio1' in st.saint && (!/Lectio1 Quad/iu.test(s(st.saint.Rule)) || /Quad(\d|p3-[3456])/iu.test(s(st.tname))))
          && 'Lectio1' in scrip
          && !/evangelii/iu.test(s(scrip.Lectio1))
          && (!/;;ex /u.test(s(st.saint.Rank)) || /Lectio1 temp/iu.test(s(st.saint.Rule)))) {
          const ittable = this.initiarule()
          if (t(ittable) && !/~[A]$/u.test(ittable)) {
            const tsfile = `${this.sub('Tempora')}${s(split(/~/u, ittable)[0])}.txt`
            st.tscrip = this.officestring(tsfile)
            st.tsrank = t(s(st.tscrip.Rank)) ? st.tscrip.Rank : st.tscrip.Scriptura
            st.tsrank = perlSubst(s(st.tsrank), '\\s*;;.*|\\s*$', '', 's')
            if (!perlRegex(s(tfile), '').test(tsfile) && t(s(st.tsrank))) officename[2] = `Tempora: ${s(st.trank[0])} (Scriptura ut in: ${s(st.tsrank)})`
          }
          else officename[2] = `Tempora: ${s(st.trank[0])}`
        }
        else officename[2] = `Tempora: ${s(st.trank[0])}`
        st.scriptura = st.tname
      }
    }
    else { // winner is Tempora
      if (!/Vespera/iu.test(st.hora) && tr() < 1.5 && t(s(st.transfervigil))) {
        // sic: a hash assigned a reference: one bogus key, so the hash is true and Rank undef
        st.tname = st.transfervigil
        trank = undefined
        st.trank = []
      }
      st.rank = st.trank[2]
      officename[1] = `${s(st.trank[0])}\t${s(st.trank[1])}`
      st.winner = st.tname
      st.vespera = st.tvesp
      ;[st.communetype, st.commune] = this.extractCommon(st.trank[3], /Pasc/u.test(s(st.dayname[0])))
      if (/^(ex|vide)\s*(C[0-9]+[a-z]*)/iu.test(s(st.trank[3]))) {
        const { names } = this.communesNames()
        officename[1] = `${s(officename[1])} ${s(st.communetype)} ${s(names.get(s(st.commune)))} [${s(st.commune)}]`
      }

      if (n(st.vespera) === 1 && n(st.rank) >= 6 && n(st.comrank) < 5) {
        st.commemoratio = ''
        st.srank[2] = 0
        st.commemoentries = []
      }

      let climit = this.climit1960(st.sname)
      if (/vigil/iu.test(s(st.srank[0])) && !/Epiph/iu.test(s(st.srank[0]))) {
        st.laudesonly = (/(Adv|Quad[0-6])/iu.test(s(st.dayname[0])) || (/Quadp3/iu.test(s(st.dayname[0])) && n(st.dayofweek) >= 4) || /Quattuor Temporum Sept/u.test(s(st.trank[0])))
          ? ' ad Missam tantum'
          : ' ad Laudes tantum'
      }
      else st.laudesonly = st.missa ? '' : climit === 2 ? ' ad Laudes tantum' : ''

      let transferedC: PV
      if (/Epi1-0a/u.test(s(st.winner)) && (/laudes/iu.test(st.hora) || (n(st.vespera) === 3 && day !== 12))) {
        st.commemoentries.unshift('Sancti/01-06.txt')
        st.commemoratio = 'Sancti/01-06.txt'
        st.comrank = 5.6
      }
      else if (t(s(st.srank[2])) && climit && !/omit.*? commemoratio/iu.test(s(st.tempora.Rule)) && !/No commemoratio/iu.test(s(st.tempora.Rule))) {
        if (/laudes/iu.test(st.hora) || st.missa || climit === 1) {
          st.commemoentries.unshift(st.sname)
          st.commemoratio = st.sname
          st.comrank = st.srank[2]
          st.cvespera = st.svesp
        }
        const comm = /^In Commemoratione/u.test(s(st.srank[0])) ? '' : 'Commemoratio:'
        officename[2] = `${comm} ${s(st.srank[0])}`
        if ((tr() >= 5 && sr() < 2) || climit === 2) officename[2] = s(officename[2]).replace(':', () => ` ${s(st.laudesonly)}:`)
        if (/Januarii/iu.test(s(officename[2]))) officename[2] = ''
      }
      else if (t(s(transferedC = st.commemoentries[0])) && !/omit.*? commemoratio/iu.test(s(st.tempora.Rule)) && !/No commemoratio/iu.test(s(st.tempora.Rule))) {
        st.commemoratio = `${s(transferedC)}.txt`
        climit = this.climit1960(st.commemoratio)
        if (climit) {
          st.laudesonly = st.missa ? '' : climit === 2 ? ' ad Laudes tantum' : ''
          const cr = split(/;;/u, this.setupstring(st.commemoratio).Rank)
          st.comrank = cr[2]
          st.cvespera = st.svesp
          officename[2] = `Commemoratio: ${s(cr[0])}`
          if ((tr() >= 5 && n(cr[2]) < 2) || climit === 2) officename[2] = s(officename[2]).replace(':', () => ` ${s(st.laudesonly)}:`)
        }
        else {
          st.commemoratio = ''
          st.commemoentries = []
        }
      }
      else if (t(s(transfered))) {
        if (!/Vespera|Completorium/iu.test(st.hora)) {
          const th = this.officestring(`${s(transfered)}.txt`)
          if (Object.keys(th).length) officename[2] = `Transfer: ${s(split(/;;/u, th.Rank)[0])}`
          else officename[2] = `Transfer: ${s(transfered)} file not found`
        }
        st.commemoratio = ''
        st.comrank = 0
      }
      else {
        st.commemoratio = ''
        st.comrank = 0
      }

      if (!t(s(st.commemoratio)) && t(s(st.sname))) {
        st.sname = s(st.sname).replace(/v\./u, '.')
        const sh = this.setupstring(st.sname)
        if (/Vigil/iu.test(s(sh.Rank)) && 'Commemoratio' in sh) st.commemorated = st.sname
        if (/Vigil/iu.test(s(sh.Rank)) && 'Commemoratio 2' in sh) st.commemorated = st.sname
      }

      if (!(t(s(officename[2])) || st.missa)) {
        const ittable = this.initiarule()
        if (t(ittable) && !/~[A]$/u.test(ittable)) {
          const tsfile = `${this.sub('Tempora')}${s(split(/~/u, ittable)[0])}.txt`
          st.tscrip = this.officestring(tsfile)
          st.tsrank = t(s(st.tscrip.Rank)) ? st.tscrip.Rank : st.tscrip.Scriptura
          st.tsrank = perlSubst(s(st.tsrank), '\\s*;;.*|\\s*$', '', 's')
          officename[2] = `Scriptura ut in: ${s(st.tsrank)}`
        }
      }
    }

    if (month === 1 && day < 14 && !/Epi/iu.test(s(officename[0]))) officename[0] = `Nat${day}`
    if (tomorrow) st.tomorrowname = officename
    else st.dayname = officename
    st.comrank = s(st.comrank).replace(/\s*/gu, '') // sic: also turns undef into ''
  }

  // ---- concurrence -----------------------------------------------------------------------

  /** `$commemo` file name as the restriction loops make it: add .txt unless the path exists */
  protected withTxt(c: PV): string {
    return !this.d.exists(`Latin/${s(c)}`) && !/txt$/iu.test(s(c)) ? `${s(c)}.txt` : s(c)
  }

  /** concurrence($day, $month, $year, $version, $dioecesis): Vespers and Compline */
  concurrence(day: number, month: number, year: number) {
    const st = this.st
    this.occurrence(day, month, year, true) // tomorrow's office
    st.cwinner = st.winner
    st.crank = st.rank
    let ccomrank: PV = st.comrank
    const ccommune = st.commune
    const ccommunetype = st.communetype
    st.ctrank = [...st.trank]
    st.csrank = [...st.srank]
    st.ccommemoentries = [...st.commemoentries]
    st.ctname = st.tname
    st.csname = st.sname
    st.csanctoraloffice = st.sanctoraloffice
    st.ctempora = { ...st.tempora }
    st.csaint = { ...st.saint }
    let cwinnerH: Sections = t(s(st.csanctoraloffice)) ? { ...st.csaint } : { ...st.ctempora }
    let cwrank: PV[] = t(s(st.csanctoraloffice)) ? [...st.csrank] : [...st.ctrank]

    this.occurrence(day, month, year, false) // today's office
    st.winnerH = t(s(st.sanctoraloffice)) ? { ...st.saint } : { ...st.tempora }
    const wrank: PV[] = t(s(st.sanctoraloffice)) ? [...st.srank] : [...st.trank]
    // (the "No secunda Vespera", Ash Wednesday, pre-1955 Sunday and octave adjustments are for other versions)

    if (/(?<!De )Dominica|Trinitatis/iu.test(s(st.ctrank[0])) && !/Dominica Resurrectionis/iu.test(s(st.ctrank[0]))) {
      // tomorrow is a Sunday: today's tempora goes; commemorations are in the Sunday's file
      if (t(s(st.sanctoraloffice)) && !/infra octavam Nativitatis$/iu.test(s(st.srank[0]))) {
        if (/tempora/iu.test(s(st.commemoentries[0]))) {
          st.commemoentries.shift()
          if (st.commemoentries.length) {
            st.commemoratio = st.commemoentries[0]
            st.comrank = split(/;;/u, this.setupstring(st.commemoratio).Rank)[2]
          }
          else {
            st.commemoratio = ''
            st.comrank = 0
          }
        }
      }
      else {
        st.winnerH = hashFromRef()
        st.winner = ''
        st.rank = 0
      }
      st.tempora = hashFromRef()
      st.trank = ['']
      st.tname = ''
    }

    const cw = (k: string) => s(cwinnerH[k])
    const cr2 = () => n(cwrank[2])
    if (/No prima vespera/iu.test(cw('Rule'))
      || cr2() < ((/Dominica/iu.test(s(cwrank[0])) || (/Festum Domini/iu.test(cw('Rule')) && st.dayofweek === 6)) ? 5 : 6)
      || (/Feria|Sabbato|Vigilia|Quat[t]*uor/iu.test(cw('Rank')) && !/in Vigilia Epi|in octava|infra octavam|Dominica|C10/iu.test(cw('Rank')))
      || (/infra octavam|Vigilia Pent/iu.test(cw('Rank')) && !/Dominica/iu.test(cw('Rank')) && n(st.sanctoraloffice) === n(st.csanctoraloffice)
        && /infra octavam|post Octavam Asc|Quat.*Pent|Dominica (Resurrectionis|Pentecostes)/iu.test(s(st.winnerH.Rank)))
      // (`$weekname =~ /Pasc[07]/`: sic, $weekname is never set here)
      || /01-01/u.test(s(st.winner))
      || (/C10/iu.test(cw('Rank')) && /C1[01]/iu.test(s(st.winnerH.Rank)))
      || /Dominica Resurrectionis|Patrocinii S. Joseph/iu.test(cw('Rank'))
      || (/octav/iu.test(cw('Rank')) && !/dominica|cum Octava/iu.test(cw('Rank')) && cr2() < 6)) {
      // no 1st Vespers tomorrow
      st.vespera = 3
      if (!(/Dominica|Advent|Quadr|Pass|Asc/iu.test(s(st.dayname[2])) || (n(st.comrank) >= 2.1 && !/ad Laudes|Rogatio/iu.test(s(st.dayname[2]))))) st.dayname[2] = ''
      st.cwrankS = ''
      st.ctname = ''
      cwinnerH = hashFromRef()
      cwrank = []
      st.cwinner = ''
      st.crank = 0
      st.cvespera = 0
      st.ccommemoentries = []
    }
    else if (!t(s(st.sanctoraloffice)) && !t(s(st.csanctoraloffice)) && !/C10/u.test(s(st.cwinner))) {
      // two "concurrent" Tempora
      if (n(st.crank) >= n(st.rank) || /No secunda vespera/iu.test(s(st.tempora.Rule))) {
        st.vespera = 1
        st.tvesp = 1
        st.cvespera = 0
        st.winner = st.cwinner
        const crank = n(st.crank)
        if (crank < 7 && (crank !== 6.5 && crank !== 6) && n(st.comrank) > 2 && !/no commemoratio/iu.test(cw('Rule'))) {
          const hodie = n(st.comrank) >= n(ccomrank) ? 'hodiernorum tantum' : 'tantum'
          st.dayname[2] = `${s(st.dayname[2])}<br/>Vespera de sequenti; Commemoratio Sanctorum ${hodie}`
          st.tomorrowname[2] = st.dayname[2]
        }
        else {
          st.tomorrowname[2] = `${s(st.tomorrowname[2])}<br/>Vespera de sequenti.`
          st.commemoentries = []
          st.commemoratio = ''
        }
        st.dayname = [...st.tomorrowname]
        st.rank = st.crank
        st.commune = ccommune
        st.communetype = ccommunetype
        st.cwinner = ''
        cwinnerH = hashFromRef()
      }
      else {
        st.vespera = 3
        st.tvesp = 3
        st.dayname[2] = `${s(st.dayname[2])}<br/>Vespera de Tempore præcedenti; nihil de sequenti`
        st.ctrankS = ''
        st.ctname = ''
        cwinnerH = hashFromRef()
        cwrank = []
        st.cwinner = ''
        st.crank = 0
        st.cvespera = 0
      }
    }
    else {
      const rank = () => n(st.rank)
      const crank = () => n(st.crank)
      if ((rank() >= (n(st.dayofweek) < 6 ? 6 : 7) && crank() < 6)
        || (/Dominica/iu.test(cw('Rank')) && !/Nat1/iu.test(s(st.dayname[0])) && crank() <= 5 && rank() >= 5 && /Festum Domini/iu.test(s(st.winnerH.Rule)))
        || (rank() >= 5 && !/feria|in.*octava/iu.test(s(st.winner)) && crank() < 2.1)
        || (/Pent02-5/u.test(s(st.winner)) && /07-01\./u.test(s(st.cwinner)))) {
        st.dayname[2] = `${s(st.dayname[2])}<br/>Vespera de præcedenti; nihil de sequenti`
        st.cwinner = ''
        cwinnerH = {}
        st.vespera = 3
        st.crank = 0
        st.cvespera = 0
        st.ccommemoentries = []
        ccomrank = 0
      }
      else if ((rank() < 2 && !(rank() === 1.15 && /tempora/iu.test(s(st.winner))))
        || ((/Dominica/iu.test(s(cwrank[0])) || /Festum Domini/iu.test(cw('Rule'))) && (rank() < (crank() >= 6 ? 6 : 5) || /Dominica/iu.test(s(wrank[0])) || /Festum Domini/iu.test(s(st.winnerH.Rule))))
        || (crank() >= 6 && !(rank() === 1.15 || rank() === 2.1 || rank() === 2.99 || rank() === 3.9 || rank() >= 4.2) && !/Dominica|feria|in.*octava/iu.test(s(cwrank[0])))
        || /12-25|01-01/u.test(s(st.cwinner))
        || (crank() >= 5 && !(rank() === 1.15 || rank() === 2.1 || rank() >= 2.99) && !/Dominica|feria|in.*octava/iu.test(s(cwrank[0])))) {
        st.dayname = [...st.tomorrowname]
        st.vespera = 1
        st.cvespera = 3
        const cr = n(st.comrank)
        if ((cr === 1.15 || cr === 2.1 || cr === 2.99 || cr === 3.9) && !/12-25|01-01/u.test(s(st.cwinner))
          && !(/07-01/u.test(s(st.cwinner)) && /Sangu|Cor[dp]/u.test(s(st.trank[0])))) {
          st.dayname[2] = `${s(st.dayname[2])}<br/>Vespera de sequenti; commemoratio de off. priv. tantum`
        }
        else {
          st.dayname[2] = `${s(st.dayname[2])}<br/>Vespera de sequenti; nihil de præcedenti`
          st.commemoratio = ''
          st.comrank = 0
          st.commemoentries = []
        }
        st.rank = st.crank
        st.commune = ccommune
        st.communetype = ccommunetype
        st.winner = st.cwinner
        st.cwinner = ''
        cwinnerH = hashFromRef()
      }
      else if (rank() >= crank()) {
        // 1960: in concurrence of days of equal rank the preceding takes precedence
        st.vespera = 3
        st.cvespera = 1
        st.commemoratio = st.cwinner
        st.dayname[2] = `Commemoratio: ${s(cwrank[0])}<br/>Vespera de præcedenti; commemoratio de sequenti`
        if (/Dominica/iu.test(cw('Rank'))) st.dayname[2] += ' Dominica'
      }
      else {
        // crank > rank (the "a capitulo" and "today outranks" branches cannot be reached with rank < crank)
        st.vespera = 1
        st.commemoratio = st.winner
        st.cvespera = 3
        st.tomorrowname[2] = `Commemoratio: ${s(wrank[0])}`
        st.winner = st.cwinner
        st.cwinner = st.commemoratio
        st.dayname = [...st.tomorrowname]
        st.rank = st.crank
        st.commune = ccommune
        st.communetype = ccommunetype
        st.dayname[2] = `${s(st.dayname[2])}<br/>Vespera de sequenti; commemoratio de præcedenti`
      }
    }

    if (/completorium/iu.test(st.hora)) st.dayname[2] = ''

    // restrict commemorations
    if (n(st.vespera) === 3) {
      // 2nd Vespers: in 1960 nothing of tomorrow is commemorated at 1st Vespers here
      // (every remaining entry fails `$version =~ /1955|196/`), but files are still read in order
      for (const c of st.ccommemoentries) {
        const f = this.withTxt(c)
        this.officestring(f, true)
      }
      st.ccommemoentries = []
      const ranklimit = /Dominica|feria|in.*octava/iu.test(s(wrank[0])) ? 2 : n(st.rank) >= 6 ? 4.2 : n(st.rank) >= 5 ? 2.1 : 2
      const kept: PV[] = []
      for (const c0 of st.commemoentries) {
        if (/tempora/iu.test(s(c0)) && ((n(st.trank[2]) < 2 && n(st.trank[2]) !== 1.15) || /Rogatio|Quattuor.*Sept/iu.test(s(st.trank[0])))) continue
        const c = this.withTxt(c0)
        const cstr = this.officestring(c)
        if (Object.keys(cstr).length) {
          const cr = split(/;;/u, cstr.Rank)
          const r = n(cr[2])
          if (!((r < ranklimit && !(r === 1.15 || r === 2.1 || r === 2.99 || r === 3.9)) || /No secunda vespera/iu.test(s(cstr.Rule)))) kept.push(c)
        }
      }
      st.commemoentries = kept
    }
    else {
      // 1st Vespers
      const notOct = !/Dominica|feria|in.*octava/iu.test(s(cwrank[0]))
      let ranklimit = (n(st.rank) >= 6 && notOct) ? 4.2 : (n(st.rank) >= 5 && notOct) ? 2.99 : 2
      let kept: PV[] = []
      for (const c0 of st.commemoentries) {
        if (/tempora/iu.test(s(c0)) && n(st.trank[2]) !== 1.15) {
          const io = /infra Octavam (.*)/iu.exec(s(st.trank[0]))
          const ino = io ? /in Octava (.*)/iu.exec(s(st.ctrank[0])) : null
          // sic: `$1 eq $2` after the second match compares its capture with an undefined $2
          if (n(st.trank[2]) < 2 || /Rogatio|Quattuor.*Sept/iu.test(s(st.trank[0])) || (io && ino && ino[1] === '')) continue
        }
        const c = this.withTxt(c0)
        const cstr = this.officestring(c)
        if (Object.keys(cstr).length) {
          const cr = split(/;;/u, cstr.Rank)
          const r = n(cr[2])
          if (!((r < ranklimit && !(r === 1.15 || r === 2.1 || r === 2.99 || r === 3.9)) || /No secunda vespera/iu.test(s(cstr.Rule)) || /De VII di|Die VII infra/iu.test(s(cr[0])))) kept.push(c)
        }
      }
      st.commemoentries = kept
      ranklimit = /Dominica|feria|in.*octava/iu.test(s(cwrank[0])) ? 1.1 : n(st.rank) >= 6 ? 4.2 : n(st.rank) >= 5 ? 2.2 : 1.1
      kept = []
      for (const c0 of st.ccommemoentries) {
        const c = this.withTxt(c0)
        const cstr = this.officestring(c, true)
        if ((/tempora/iu.test(c) || /infra octavam/iu.test(s(cstr.Rank))) && !/Dominica/iu.test(s(cstr.Rank))) continue
        if (Object.keys(cstr).length) {
          const cr = split(/;;/u, cstr.Rank)
          if (!(n(cr[2]) < ranklimit || /No prima vespera/iu.test(s(cstr.Rule)) || !/Dominica/iu.test(s(cstr.Rank))
            || (/Feria|Sabbato|Vigilia|Quat[t]*uor Temp/iu.test(s(cstr.Rank)) && !/in Vigilia Epi|in octava|Dominica/iu.test(s(cstr.Rank))))) kept.push(c)
        }
      }
      st.ccommemoentries = kept
    }
  }

  // ---- precedence ------------------------------------------------------------------------

  precedence(month: number, day: number, year: number) {
    const st = this.st
    Object.assign(st, {
      winner: '', commemoratio: '', commemoratio1: '', commune: '', scriptura: '',
      winnerH: {}, commemoratioH: {}, commemoratio1H: {}, communeH: {}, scripturaH: {},
      dayname: [], tomorrowname: [], rule: '', communerule: '', communetype: '', laudes: '', transfervigil: '',
      C10: '', duplex: '', antecapitulum: '', antecapitulum2: '', tname: '', sname: '', sanctoraloffice: '',
      ctname: '', csname: '', csanctoraloffice: '', trank: [], srank: [], ctrank: [], csrank: [],
      commemoentries: [], ccommemoentries: [], tempora: {}, saint: {}, ctempora: {}, csaint: {},
    })
    st.month = month
    st.day = day
    st.year = year
    st.date1 = `${month}-${day}-${year}`
    st.dayofweek = dayOfWeek(day, month, year)
    st.dayname = [getweek(day, month, year, false), '', '']
    const d0 = s(st.dayname[0])
    st.C10 = `C10${/Adv/iu.test(d0) ? 'a' : (month === 1 || (month === 2 && day === 1)) ? 'b' : /(Epi|Quad)/iu.test(d0) ? 'c' : /Pasc/iu.test(d0) ? 'Pasc' : ''}`

    if (/vespera|completorium/iu.test(st.hora)) this.concurrence(day, month, year)
    else this.occurrence(day, month, year, false)

    st.duplex = t(s(st.dayname[1])) && !/duplex/iu.test(s(st.dayname[1])) ? 1 : /semiduplex/iu.test(s(st.dayname[1])) ? 2 : 3
    st.rule = st.communerule = ''

    if (t(s(st.winner))) {
      const flag = /tempora/iu.test(s(st.winner)) && n(st.vespera) === 1
      st.winnerH = this.officestring(st.winner, flag)
      st.rule = st.winnerH.Rule
      if (/12-28/u.test(s(st.winner)) && st.dayofweek === 0) st.rule = s(st.rule).replace(/no Te Deum/u, '')
    }

    if (/Sancti/u.test(s(st.winner)) && /Tempora none/iu.test(s(st.rule))) {
      st.commemoratio = st.scriptura = st.dayname[2] = ''
      st.commemoentries = []
    }
    if (/No Sunday commemoratio/iu.test(s(st.winnerH.Rule)) && st.dayofweek === 0) {
      st.commemoratio = st.commemoratio1 = st.dayname[2] = ''
      st.commemoentries = []
    }
    if (t(s(st.commemoratio))) {
      const flag = /tempora/iu.test(s(st.commemoratio)) && n(st.tvesp) === 1
      st.commemoratioH = this.officestring(st.commemoratio, flag)
      const clear = () => {
        st.commemoratio = ''
        st.commemoratioH = hashFromRef()
        st.dayname[2] = ''
        st.commemoentries = []
      }
      if (/Festum Domini/u.test(s(st.winnerH.Rule)) && /Festum Domini/iu.test(s(st.commemoratioH.Rule))) clear()
      if (/06-28r?/iu.test(s(st.commemoratio)) && st.dayofweek === 0) clear()
      if (n(st.vespera) === n(st.svesp) && n(st.vespera) === 1 && n(st.cvespera) === 3 && /No second Vespera/iu.test(s(st.commemoratioH.Rule))) clear()
    }

    if (t(s(st.scriptura))) {
      st.scripturaH = this.officestring(st.scriptura)
      if (!t(s(st.dayname[2])) && !/Nat0[12345]/u.test(s(st.scriptura))) {
        st.dayname[2] = `Scriptura: ${s(st.scripturaH.Rank)}  ${s(st.scriptura)}`.replace(/;;.*/su, '')
      }
    }
    if (this.emberday()) st.transfervigil = ''

    if (t(s(st.commune))) {
      st.communeH = this.officestring(st.commune)
      if ('Responsory7c' in st.communeH) {
        const a = split(/\n/u, st.communeH.Responsory7)
        const b = split(/\n/u, st.scripturaH.Responsory1)
        // sic: with no scriptura $b[0] is empty and /$b[0]/ re-uses the last successful pattern of
        // precedence(), one of its $version tests (/196/, /1960/), which never matches a responsory
        if (t(s(b[0])) && perlRegex(s(b[0])).test(s(a[0]))) st.communeH.Responsory7 = st.communeH.Responsory7c
      }
      if (/C10/u.test(s(st.commune))) {
        st.rule = `${s(st.rule)}ex ${s(st.C10)}`.replace(/Oratio Dominica/giu, '')
        st.winnerH.Rank = `Sanctæ Mariæ Sabbato;;Simplex;;1.3;;ex ${s(st.C10)}`
      }
      if (/;;ex\s/u.test(s(st.winnerH.Rank))) st.communerule = st.communeH.Rule
    }

    const dn0 = s(st.dayname[0]) // concurrence() may have replaced @dayname with tomorrow's
    st.laudes = ((((/Adv/iu.test(dn0) && st.dayofweek !== 0) || /Quad/iu.test(dn0) || (this.emberday() && !/Pasc/u.test(dn0)))
      && /tempora/iu.test(s(st.winner)) && !/(Beatæ|Sanctæ) Mariæ/iu.test(s(st.winnerH.Rank)))
      || /Laudes 2/iu.test(s(st.rule)))
      ? 2
      : 1
  }

  // ---- headline ----------------------------------------------------------------------------

  /** rankname($lang) */
  rankname(): string {
    const st = this.st
    const latname = s(this.setupstring(st.winner).Rank).replace(/;;.*/u, '')
    const c = this.setupstring('Psalterium/Comment.txt')
    const ranktable = split(/\n/u, c.Festa)
    const at = (i: PV) => s(ranktable[Math.trunc(n(i))])
    let rankname: string
    if (!/(?:Die|Feria|Sabbato|^In Octava)/iu.test(latname) && (!/Pasc[07]-[1-6]/u.test(s(st.winner)) || st.dayofweek === 0)) {
      let i: PV = st.rank
      if (!/Pasc5-3/u.test(s(st.winner)) && /feria/iu.test(latname)) i = 0
      rankname = at(i)
      if (/Vigilia Epi/iu.test(latname)) rankname = `${at(2)} ${s(c.Vigilia)} II. ${s(c.classis)}`
      else if (/^In Vigilia/iu.test(latname) && n(st.rank) <= 2.5) rankname = at(1)
    }
    else if (/C10/u.test(s(st.commune))) rankname = at(1)
    else if (/Pasc[07]-[1-6]/u.test(s(st.winner))) rankname = `${s(c['Dies Octavæ'])} I. ${s(c.classis)}`
    else if (/Pasc6-6/u.test(s(st.winner))) rankname = at(6)
    else if (/Pasc5-3/u.test(s(st.winner))) rankname = at(5)
    else if (st.month === 12 && st.day > 16 && st.day < 25 && t(s(st.dayofweek))) rankname = at(5)
    else rankname = at(n(st.rank) === 4.9 ? 5 : st.rank)
    return rankname.replace(/\n/gu, '')
  }

  /** setheadline() */
  setheadline(): string {
    const rank = s(this.st.winnerH.Rank)
    const m = /^(?<officium>.*?);/u.exec(rank)
    return `${t(m?.groups?.officium) ? m!.groups!.officium : rank} ~ ${this.rankname()}`
  }
}
