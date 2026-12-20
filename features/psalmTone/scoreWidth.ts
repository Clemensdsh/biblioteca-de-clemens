// The width a score is laid out in: the width of the hour on the page, so that a score that does not fit on one line goes on
// to a second line (exsurge breaks it at that width) instead of scrolling sideways. Measured in the browser, in steps of 20 px so
// that a small resize does not lay every score out again; watch it to lay scores out again after a resize.
import { ref } from 'vue'

export const scoreWidth = ref(900)

let started = false

function measure() {
  const el = document.querySelector('.lh-hour')
  const w = el instanceof HTMLElement ? el.clientWidth : window.innerWidth - 32
  // a little less than the container: the SVG has margins of its own at the staff's ends
  const next = Math.max(280, Math.floor((w - 8) / 20) * 20)
  if (next !== scoreWidth.value)
    scoreWidth.value = next
}

/** start measuring (once); call from onMounted, when the hour is on the page */
export function startScoreWidth() {
  if (typeof window === 'undefined')
    return
  measure()
  if (started)
    return
  started = true
  let timer: ReturnType<typeof setTimeout> | undefined
  window.addEventListener('resize', () => {
    clearTimeout(timer)
    timer = setTimeout(measure, 250)
  })
  // the hour may still be laying out when it is first measured
  setTimeout(measure, 500)
}
