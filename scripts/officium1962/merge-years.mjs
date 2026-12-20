// Publish several separately built years as one coherent release in public/data/officium1962/.
//
// build-year.mjs packages a single year: its shared/ holds only that year's blocks and its root
// manifest lists only that year. To publish more than one year, build each year into its own
// directory (build-year.mjs --year=YYYY --out=.work/o1962-YYYY), then:
//
//   node scripts/officium1962/merge-years.mjs --years=2026,2027 [--src=.work/o1962-{year}] [--check]
//
// Shared blocks are the union of the years' blocks, in order of first use (earlier year first);
// ids are content hashes, so a block used in both years is stored once. Day, month, calendar and
// year-manifest files are copied unchanged (they reference blocks by id, not by chunk). The shared
// chunks and manifest are rewritten; the root manifest, which lists every year, is written last.
// Then run validate-year.mjs for each year.

import { createHash } from 'node:crypto'
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { chunkSharedBlocks, compactJson, sharedIndexEntry, stableObject } from './shared-chunks.mjs'

const args = Object.fromEntries(process.argv.slice(2).map((arg) => {
  const match = arg.match(/^--([^=]+)=(.*)$/)
  return match ? [match[1], match[2]] : [arg.replace(/^--/, ''), true]
}))
const years = String(args.years || '').split(',').map(Number).filter(Boolean).sort((a, b) => a - b)
const srcPattern = String(args.src || '.work/o1962-{year}')
const checkOnly = Boolean(args.check)
if (!years.length)
  throw new Error('Usage: merge-years.mjs --years=2026,2027 [--src=.work/o1962-{year}] [--check]')

const releaseRoot = join('public', 'data', 'officium1962')
const readJson = path => JSON.parse(readFileSync(path, 'utf8'))
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex')

const sources = years.map((year) => {
  const dir = srcPattern.replace('{year}', String(year))
  const root = readJson(join(dir, 'manifest.json'))
  if (root.availableYears.length !== 1 || root.availableYears[0].year !== year)
    throw new Error(`${dir} is not a single-year ${year} build`)
  const shared = readJson(join(dir, 'shared', 'manifest.json'))
  const blocks = shared.chunks.flatMap(chunk => readJson(join(dir, 'shared', chunk.file)).blocks)
  if (blocks.length !== shared.blockCount)
    throw new Error(`${dir}: expected ${shared.blockCount} blocks, read ${blocks.length}`)
  return { year, dir, root, blocks }
})

const { schemaVersion, upstreamCommit, generatorVersion } = sources[0].root
for (const source of sources) {
  if (source.root.schemaVersion !== schemaVersion || source.root.upstreamCommit !== upstreamCommit)
    throw new Error(`${source.dir}: schema or upstream commit differs from ${sources[0].dir}`)
}

const byId = new Map()
for (const source of sources) {
  for (const block of source.blocks) {
    const seen = byId.get(block.id)
    if (seen && seen.contentHash !== block.contentHash)
      throw new Error(`block ${block.id} has different content in two years`)
    if (!seen)
      byId.set(block.id, block)
  }
}
const blocks = [...byId.values()]
const chunks = chunkSharedBlocks(blocks)
console.log(`years ${years.join(', ')}: ${sources.map(s => `${s.year} ${s.blocks.length}`).join(', ')} blocks -> ${blocks.length} shared blocks in ${chunks.length} chunks`)

const existingYears = existsSync(join(releaseRoot, 'years')) ? readdirSync(join(releaseRoot, 'years')).map(Number) : []
const dropped = existingYears.filter(year => !years.includes(year))
if (dropped.length)
  throw new Error(`public release has years not being merged: ${dropped.join(', ')} (list them in --years)`)
if (checkOnly)
  process.exit(0)

function write(path, text) {
  mkdirSync(join(path, '..'), { recursive: true })
  const temp = `${path}.tmp-${process.pid}`
  writeFileSync(temp, text, 'utf8')
  renameSync(temp, path)
  return sha256(Buffer.from(text, 'utf8'))
}

// 1. shared chunks and manifest
const sharedRoot = join(releaseRoot, 'shared')
mkdirSync(sharedRoot, { recursive: true })
for (const file of readdirSync(sharedRoot)) {
  if (/^blocks-\d+\.json$/.test(file))
    rmSync(join(sharedRoot, file))
}
const index = {}
const entries = chunks.map((chunk) => {
  const checksum = write(join(sharedRoot, chunk.file), compactJson({ schemaVersion, upstreamCommit, blocks: chunk.blocks }))
  for (const block of chunk.blocks)
    index[block.id] = sharedIndexEntry(chunk.file, block)
  return { file: chunk.file, blockCount: chunk.blocks.length, checksum }
})
const sharedChecksum = write(join(sharedRoot, 'manifest.json'), compactJson({
  schemaVersion,
  upstreamCommit,
  chunkCount: chunks.length,
  blockCount: blocks.length,
  chunks: entries,
  blocks: index,
}))

// 2. year directories and per-year reports
for (const source of sources) {
  const target = join(releaseRoot, 'years', String(source.year))
  rmSync(target, { recursive: true, force: true })
  cpSync(join(source.dir, 'years', String(source.year)), target, { recursive: true })
  for (const name of [`year-${source.year}-build.json`, `year-${source.year}-oracle-summary.json`])
    cpSync(join(source.dir, 'reports', name), join(releaseRoot, 'reports', name))
  for (const name of [`year-${source.year}-build.md`, `year-${source.year}-oracle-summary.md`])
    cpSync(join(source.dir, 'docs-reports', name), join('docs', 'officium1962', 'reports', name))
}

// 3. provenance, then the root manifest last
const provenance = readJson(join(sources.at(-1).dir, 'provenance.json'))
write(join(releaseRoot, 'provenance.json'), `${JSON.stringify(stableObject({ ...provenance, generatedYears: years }), null, 2)}\n`)

const generatedAt = sources.map(s => s.root.generatedAt).sort().at(-1)
const root = {
  ...sources.at(-1).root,
  generatorVersion,
  generatedAt,
  availableYears: sources.map(source => ({
    year: source.year,
    path: `years/${source.year}/manifest.json`,
    checksum: sha256(readFileSync(join(releaseRoot, 'years', String(source.year), 'manifest.json'))),
  })),
  shared: { path: 'shared/manifest.json', checksum: sharedChecksum },
}
write(join(releaseRoot, 'manifest.json'), `${JSON.stringify(stableObject(root), null, 2)}\n`)
console.log(`written: shared/ (${chunks.length} chunks), ${years.map(y => `years/${y}/`).join(', ')}, manifest.json`)
