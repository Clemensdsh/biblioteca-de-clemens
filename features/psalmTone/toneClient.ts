// Browser side: talks to the jgabc worker, started on first use (nothing is loaded while no psalm tone is chosen).
import type { ToneInfo } from './jgabcSandbox'

let worker: Worker | null = null
let seq = 0
const pending = new Map<number, { resolve: (value: any) => void, reject: (error: Error) => void }>()

function call<T>(message: Record<string, unknown>): Promise<T> {
  if (!worker) {
    worker = new Worker(new URL('./jgabc.worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = (event: MessageEvent<{ id: number, result?: unknown, error?: string }>) => {
      const entry = pending.get(event.data.id)
      if (!entry)
        return
      pending.delete(event.data.id)
      if (event.data.error !== undefined)
        entry.reject(new Error(event.data.error))
      else
        entry.resolve(event.data.result)
    }
  }
  const id = ++seq
  return new Promise<T>((resolve, reject) => {
    pending.set(id, { resolve, reject })
    worker!.postMessage({ ...message, id })
  })
}

let tonesPromise: Promise<ToneInfo[]> | null = null
export const listTones = () => (tonesPromise ??= call<ToneInfo[]>({ op: 'tones' }))
export const pointVerses = (verses: string[], tone: string, ending: string) => call<string[]>({ op: 'point', verses, tone, ending })
export const scoreGabc = (verse: string, tone: string, ending: string) => call<string>({ op: 'score', verse, tone, ending })
