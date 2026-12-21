// Synced from officium-engine/src/do/date.ts via tools/bundle/sync-to-site.ts.
// Port of divinum-officium web/cgi-bin/DivinumOfficium/Date.pm (commit 515a213f).
// Months and days are 1-based as upstream; day of week 0 = Sunday.

const MONTHSUP = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334]

/** geteaster($year): [day, month, year] of Easter Sunday. */
export function geteaster(year: number): [number, number, number] {
  const G = year % 19
  const C = Math.trunc(year / 100)
  const H = (C - Math.trunc(C / 4) - Math.trunc((8 * C + 13) / 25) + 19 * G + 15) % 30
  const I = H - Math.trunc(H / 28) * (1 - Math.trunc(H / 28) * Math.trunc(29 / (H + 1)) * Math.trunc((21 - G) / 11))
  const J = (year + Math.trunc(year / 4) + I + 2 - C + Math.trunc(C / 4)) % 7
  const L = I - J
  const month = 3 + Math.trunc((L + 40) / 44)
  const day = L + 28 - 31 * Math.trunc(month / 4)
  return [day, month, year]
}

/** leapyear($year) */
export function leapyear(year: number): boolean {
  if (!year) return false
  return !((year % 4) !== 0 || ((year % 100) === 0 && (year % 400) !== 0))
}

/** date_to_ydays($day, $month, $year): day number in the year (1-based). */
export function dateToYdays(day: number, month: number, year: number): number {
  return MONTHSUP[month - 1] + day + (month > 2 && leapyear(year) ? 1 : 0)
}

/** ydays_to_date($days, $year): [day, month, year]. */
export function ydaysToDate(days: number, year: number): [number, number, number] {
  const months = [0, 31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
  if (leapyear(year)) months[2]++
  let month = 1
  let day = days
  while (day > months[month] && month < 13) {
    day -= months[month]
    month++
  }
  return [day, month, year]
}

/** day_of_week($day, $month, $year): 0 = Sunday; undefined for an incomplete date. */
export function dayOfWeek(day: number, month: number, year: number): number | undefined {
  if (!day || !month || !(year > 0)) return undefined
  return (year * 365 + Math.trunc((year - 1) / 4) - Math.trunc((year - 1) / 100) + Math.trunc((year - 1) / 400) - 1 + dateToYdays(day, month, year)) % 7
}

/** getadvent($year): day number of the first Sunday of Advent. */
export function getadvent(year: number): number {
  const christmas = dateToYdays(25, 12, year)
  const dow = dayOfWeek(25, 12, year) || 7
  return christmas - dow - 21
}

const pad2 = (n: number) => String(n).padStart(2, '0')

/** getweek($day, $month, $year, $tomorrow, $missa): the temporal week name (Adv1, Nat25, Epi3, Quadp2, Pasc5, Pent07, ...). */
export function getweek(day: number, month: number, year: number, tomorrow: boolean, missa = false): string {
  let t = dateToYdays(day, month, year)
  if (tomorrow) t++
  const advent1 = getadvent(year)
  const christmas = dateToYdays(25, 12, year)
  const tDay = tomorrow ? day + 1 : day

  if (t >= advent1) {
    if (t < christmas) {
      const n = 1 + Math.floor((t - advent1) / 7)
      if (month === 11 || day < 25) return `Adv${n}`
    }
    return `Nat${tDay}`
  }
  const ordtime = 6 + 7 - dayOfWeek(6, 1, year)!
  if (month === 1 && t < ordtime) return `Nat${pad2(tDay)}`
  const e = geteaster(year)
  const easter = dateToYdays(e[0], e[1], e[2])
  if (t < easter - 63) return `Epi${Math.floor((t - ordtime) / 7) + 1}`
  if (t < easter - 56) return 'Quadp1'
  if (t < easter - 49) return 'Quadp2'
  if (t < easter - 42) return 'Quadp3'
  if (t < easter) return `Quad${1 + Math.floor((t - (easter - 42)) / 7)}`
  if (t < easter + 56) return `Pasc${Math.floor((t - easter) / 7)}`
  const n = Math.floor((t - (easter + 49)) / 7)
  if (n < 23) return `Pent${pad2(n)}`
  const wdist = Math.floor((advent1 - t + 6) / 7)
  if (wdist < 2) return 'Pent24'
  if (n === 23) return 'Pent23'
  // sprintf("%1i", ...) is just the integer
  return missa ? `PentEpi${8 - wdist}` : `Epi${8 - wdist}`
}

/**
 * get_sday($month, $day, $year): "mm-dd" key of the sanctoral. In a leap year the leap day is
 * kept on 24 Feb and numbered internally 29 Feb; later February days move back one.
 */
export function getSday(month: number, day: number, year: number): string {
  if (leapyear(year) && month === 2) {
    if (day === 24) day = 29
    else if (day > 24) day -= 1
  }
  return `${pad2(month)}-${pad2(day)}`
}

/** nextday($month, $day, $year): get_sday of the following day. */
export function nextday(month: number, day: number, year: number): string {
  const time = dateToYdays(day, month, year) + 1
  if (time > 365 && (!leapyear(year) || time === 367)) return getSday(1, 1, year + 1)
  const d = ydaysToDate(time, year)
  return getSday(d[1], d[0], d[2])
}

/**
 * monthday($day, $month, $year, $modernstyle, $tomorrow): "mmw-d" for the August-November
 * weeks named after the month (e.g. 081-1), or ''.
 */
export function monthday(day: number, month: number, year: number, modernstyle: boolean, tomorrow: boolean): string {
  if (month < 7) return ''
  const leap = leapyear(year) ? 1 : 0
  let doy = dateToYdays(day, month, year)
  if (tomorrow) doy++
  let litMonth = 0
  const firstSunday: number[] = []
  for (let m = 8; m <= 12; m++) {
    const firstOfMonth = MONTHSUP[m - 1] + 1 + leap
    const dow = dayOfWeek(1, m, year)!
    firstSunday.push(firstOfMonth - dow)
    if (dow >= 4 || (dow && modernstyle)) firstSunday[firstSunday.length - 1] += 7
    if (doy >= firstSunday[firstSunday.length - 1]) litMonth = m
    else break
  }
  if (!litMonth) return ''
  let advent = 0
  if (litMonth > 10) {
    advent = getadvent(year)
    if (doy >= advent) return ''
  }
  let week = Math.trunc((doy - firstSunday[litMonth - 8]) / 7)
  if (litMonth === 10 && modernstyle && week >= 2 && ydaysToDate(firstSunday[10 - 8], year)[0] >= 4) week++
  if (litMonth === 11 && (week > 0 || modernstyle)) {
    week = 4 - Math.floor((advent - doy - 1) / 7)
    if (modernstyle && week === 1) week = 0
  }
  let dow = dayOfWeek(day, month, year)!
  if (tomorrow) dow = (dow + 1) % 7
  return `${pad2(litMonth)}${week + 1}-${dow}`
}

/**
 * days_to_date($days): ($sec, $min, $hour, $day, $month-1, $year-1900, $wday, $yday, $isdst)
 * from days since 1970-01-01. Upstream uses Perl localtime() for 0 < $days < 24837 (where $d[7]
 * is 0-based tm_yday, 0..365) and its own calendar arithmetic otherwise (where $d[7] is 1-based,
 * 1..366 -- sic!). Both branches are reproduced verbatim so gregor() matches 2038+ as well.
 */
export function daysToDate(days: number): number[] {
  if (days > 0 && days < 24837) {
    const dt = new Date((days * 60 * 60 * 24 + 12 * 60 * 60) * 1000)
    const yr = dt.getUTCFullYear()
    const mon = dt.getUTCMonth()
    const mday = dt.getUTCDate()
    return [
      dt.getUTCSeconds(),
      dt.getUTCMinutes(),
      dt.getUTCHours(),
      mday,
      mon,
      yr - 1900,
      dt.getUTCDay(),
      dateToYdays(mday, mon + 1, yr) - 1,
      0,
    ]
  }
  if (days < -141427) throw new Error('Date before the Gregorian Calendar!')
  const d: number[] = []
  d[0] = 0
  d[1] = 0
  d[2] = 6
  d[6] = (((days % 7) + 7) % 7 + 4) % 7
  d[8] = 0

  let count = 10957
  let yc = 20
  let add = 0
  let oldadd = 0
  let oldcount = count
  let oldyc = yc

  if (days < count) {
    while (days < count) { yc--; add = (yc % 4) === 0 ? 36525 : 36524; count -= add }
  }
  else {
    while (days >= count) {
      oldcount = count
      oldyc = yc
      add = (yc % 4) === 0 ? 36525 : 36524
      count += add
      yc++
    }
    count = oldcount
    yc = oldyc
  }
  add = 4 * 365
  if ((yc % 4) === 0) add += 1
  yc *= 100
  oldcount = count
  oldyc = yc
  while (count <= days) { oldcount = count; oldyc = yc; count += add; add = 4 * 365 + 1; yc += 4 }
  count = oldcount
  yc = oldyc
  add = 366
  if ((yc % 100) === 0 && (yc % 400) > 0) add = 365
  oldyc = yc
  while (count <= days) { oldadd = add; oldyc = yc; count += add; add = 365; yc++ }
  count -= oldadd
  yc = oldyc
  d[5] = yc - 1900
  d[7] = days - count + 1
  const months = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
  if ((yc % 4) === 0) months[1] = 29
  else months[1] = 28
  if ((yc % 100) === 0 && (yc % 400) > 0) months[1] = 28
  let c = 0
  while (count <= days) { count += months[c]; c++ }
  c--
  count -= months[c]
  d[4] = c
  d[3] = days - count + 1
  return d
}

/** date_to_days($day, $month-1, $year): days since 1970-01-01 (month is 0-based). */
export function dateToDays(d: number, m: number, y: number): number {
  let yc = Math.floor(y / 100)
  let c = 20
  let ret = 10957
  let add = 0
  if (y < 2000) {
    while (c > yc) { c--; add = (c % 4) === 0 ? 36525 : 36524; ret -= add }
  }
  else {
    while (c < yc) { add = (c % 4) === 0 ? 36525 : 36524; ret += add; c++ }
  }
  add = 4 * 365
  if ((yc % 4) === 0) add += 1
  yc *= 100
  while (yc < (y - (y % 4))) { ret += add; add = 4 * 365 + 1; yc += 4 }
  add = 366
  if ((yc % 100) === 0 && (yc % 400) > 0) add = 365
  while (yc < y) { ret += add; add = 365; yc++ }
  const months = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
  if ((y % 4) === 0) months[1] = 29
  else months[1] = 28
  if ((y % 100) === 0 && (y % 400) > 0) months[1] = 28
  c = 0
  while (c < m) { ret += months[c]; c++ }
  ret += (d - 1)
  if (ret < -141427) throw new Error('Date before the Gregorian Calendar!')
  return ret
}
