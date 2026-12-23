// 某天某时辰的 1962 日课块列表，由 1960 日课引擎（officium-engine，与本仓库同级的 Q:\Web-biblioteca\officium-engine）
// 读本站 public/data/officium1962/bundles/1960 的全部分片，在本机同步算出（1900–2199）。
// 以前读按年发布的旧数据（years/、shared/，2026-12-23 已删）；引擎的结构化块与旧数据逐块一致（5,840/5,840）。
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { Directorium } from '../../../../officium-engine/src/do/directorium.ts'
import { runStructuredHour } from '../../../../officium-engine/src/structure/exportHour.ts'

export const dataRoot = join(import.meta.dirname, '../../../public/data/officium1962')
const bundleRoot = join(dataRoot, 'bundles/1960')
const json = p => JSON.parse(readFileSync(join(bundleRoot, p), 'utf8'))

let data
function officeData() {
  if (!data) {
    const manifest = json('manifest.json')
    const core = json('core.json')
    const flat = new Map(Object.entries(core.files))
    for (const meta of Object.values(manifest.shards))
      for (const [k, v] of Object.entries(json(meta.file).files)) flat.set(k, v)
    const exists = new Set([...Object.keys(core.files), ...Object.keys(manifest.fileToShard), ...core.extraExists])
    data = { flat, tabulae: core.tabulae, directorium: new Directorium(core.tabulae), dialog: core.dialog, exists: p => exists.has(p) }
  }
  return data
}

/** 返回 [{order, type, title, text}]（order 从 1 起），与前台显示的块一致。 */
export function loadHourBlocks(date, hour) {
  const { officeHour } = runStructuredHour(officeData(), date, hour)
  if (!officeHour?.blocks?.length)
    throw new Error(`${date} has no ${hour}`)
  return officeHour.blocks.map((b, i) => ({ order: i + 1, type: b.type, title: b.title ?? '', text: b.text || [] }))
}
