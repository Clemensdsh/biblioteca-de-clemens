# Officium Romanum 1962 Production Runbook

## Production Surface

- Public URL: `https://clemensdsh.xyz/officium-1962/`
- Supported date range: **`1900-01-01` through `2199-12-31`** (live browser computation, year-independent)
- Engine: [`officium-engine`](https://github.com/Clemensdsh/officium-engine) (synced into `features/officium1962/engine/` via `node tools/bundle/sync-to-site.ts <site-root>`)
- Upstream reference commit: `515a213f79951c563be4f599ca591c63aa63bb6d` (96,424 / 96,424 date×hour runs verified identical to upstream Perl)
- Runtime data bundles: `public/data/officium1962/bundles/1960/` (`manifest.json`, `core.json`, and 32 on-demand shards under `shards/*.json` — 34 files total, 5.62 MB uncompressed / 1.68 MB gzip), or external static host configured via `VITE_OFFICIUM1960_DATA_URL` (`features/officium1962/engineConfig.ts`)
- Content-addressed Chinese overlays (year-independent):
  - `public/data/officium1962/psalms-zh/core.json` + `psalms-zh/NNN.json` (reviewed Sigao psalms, canticles, and fixed liturgical phrases keyed by normalized Latin text)
  - `public/data/officium1962/li-leisi.json` (17th-century Li Leisi *Breviarium* translation keyed by Latin block/line content)
  - Liturgical day titles, class ranks (`一等`–`四等`), and Lauds commemorations in Simplified Chinese are computed live for any year (`1900–2199`) by `features/officium1962/engine/zh/headings.ts`

The production runtime executes pure TypeScript in the browser and downloads only the needed 1960 static shards (~440–600 KB gzip on a cold single-hour load). It does not use Perl, Docker, `vendor/divinum-officium`, the public Divinum Officium website, `features/prima1962`, or `/martyrology/` data. Legacy pre-generated annual files under `public/data/officium1962/years/` and `shared/` are no longer fetched by production routes and are retained only temporarily until final cleanup.

## Feature Flag

The single source of truth is `config/features.ts`:

```ts
export const featureFlags = {
  officium1962: true,
} as const
```

- Enable: set `officium1962` to `true`, build, and deploy.
- Disable: set it to `false`, build, and deploy.

When disabled, the navigation entry disappears and the route displays a clear disabled state. Release data stays in place, and existing Prima and Martyrology behavior is unaffected.

## Build And Test

```text
pnpm install --frozen-lockfile
pnpm exec vitest run features/officium1962/liveEngine.test.ts features/dies/dies.test.ts features/officium1962/runtime/runtime.test.ts
pnpm build
```

To sync an updated `officium-engine` checkout or rebuilt 1960 static shards into this repository:

```text
node /path/to/officium-engine/tools/bundle/sync-to-site.ts Q:/Web-biblioteca/biblioteca-de-clemens
```

Run the isolated playground with:

```text
pnpm officium1962:preview
```

Run the production browser audit against a preview or deployed URL with:

```text
node scripts/officium1962/audit-production-page.mjs --url=http://127.0.0.1:4860
```

The audit requires a local Chrome installation. Its screenshots and logs are written under ignored `artifacts/officium1962/phase7-browser-audit/`.

## Deployment Verification

1. Verify `/officium-1962/?date=1962-10-11&hour=laudes` and `/officium-1962/?date=2028-04-16&hour=prima` return HTML and render both Latin and Chinese headings on a hard refresh.
2. Verify `/data/officium1962/bundles/1960/manifest.json`, `core.json`, and requested `shards/*.json` (or the configured `VITE_OFFICIUM1960_DATA_URL` endpoints) return `200` with valid JSON.
3. Verify `/dies/?date=1962-10-11` displays both the Chinese liturgical title, rank badge, and italic Latin title in the `罗马礼 1962` row without fetching `psalms.json` or `martyrologium-*.json`.
4. Verify an invalid date or a year outside `1900–2199` displays a clear Chinese error message instead of substituted content.

Netlify and Vercel cache headers are in `netlify.toml` and `vercel.json`. Root manifests revalidate immediately, year/shared manifests and calendar revalidate after five minutes, and day/chunk files after one hour. Checksums reject mixed or corrupt resources. Ordinal shared chunks are deliberately not immutable.

## Cache Recovery

- Runtime promise caches are in memory and clear on a full page reload.
- After replacing release files, purge the deployment/CDN cache or issue a fresh deployment.
- Do not publish manifests before all referenced files are present.
- If checksum errors appear after deployment, restore the prior complete data release, purge the CDN cache, and reload. Do not bypass checksum validation.

## Page Rollback

1. Set `featureFlags.officium1962` to `false` in `config/features.ts`.
2. Run `pnpm test` and `pnpm build`.
3. Deploy the resulting site.
4. Confirm the navigation entry is absent and `/officium-1962/` shows the disabled state.

This rollback does not delete data or touch Prima/Martyrology modules.

## Data Rollback

Restore `public/data/officium1962/manifest.json`, `shared/`, and `years/2026/` together from the last known-good Git commit, then deploy and purge caches. Never roll back only a manifest or only shared chunks because their checksums and references form one release.

## Legacy Annual Pre-Generation (Superseded)

> **Superseded on 2026-12-21**: Annual pre-generation (`build-year.mjs` / `merge-years.mjs` / `gcatholic-headings.mjs`) is no longer needed for `/officium-1962/` or `/dies/`, as `officium-engine` computes all years `1900–2199` live in the browser. The notes below apply only if regenerating offline 2026–2027 release snapshots.

Generation needs Docker (image `biblioteca-do-upstream:515a213f`) and the pinned ignored checkout `vendor/divinum-officium`.

`build-year.mjs` packages one year only: run without `--out` it deletes `shared/` and writes a root manifest listing only that year, which breaks every other published year. To publish several years (done for 2026 + 2027 on 2026-12-20):

```text
# build each year into its own directory (never straight into public/data)
node scripts/officium1962/build-year.mjs --year=2026 --hours=all-supported --resume --strict --out=.work/o1962-2026
node scripts/officium1962/build-year.mjs --year=2027 --hours=all-supported --resume --strict --out=.work/o1962-2027
# union the shared blocks, copy the years, write the root manifest last
node scripts/officium1962/merge-years.mjs --years=2026,2027
node scripts/officium1962/validate-year.mjs --year=2026
node scripts/officium1962/validate-year.mjs --year=2027
node scripts/officium1962/compare-year-sample.mjs          # restores the 2026 sample oracle report
node scripts/officium1962/psalms-zh-build.mjs              # Chinese day headings for the new year
```

- A full year is 2,920 Perl runs (~24 s per day serial). To go faster, run several `build-year` processes on disjoint `--from/--to` ranges with `--resume` and throwaway `--out` dirs (they share `.cache/officium1962/structured/YEAR/`), then one full-year `--resume` run assembles from the cache in ~3 minutes.
- Do not trust an old cache after changing the parser: the 2026-10-03 release was built with `--resume` over stale cache entries and 78 days (missing Lauds commemorations, wrong Compline psalms on some eves, etc.) only became right in the 2026-12-20 rebuild. Delete `.cache/officium1962/` when the parser or `do-export.pl` changes.
- `merge-years.mjs` refuses to drop a year that is already published; list every year to keep.
- `validate-year.mjs` counts a shared block as orphaned only if no published year uses it.
- The offline translation corpus (`resources/officium1962-latin`, `translationCorpus.test.ts`) is tied to 2026 and to the 2026-10 release; it was not re-extracted in the 2026-12-20 rebuild.

## Functional Boundaries

- `/officium-1962/`: complete Latin Office under Rubrics 1960 from the pinned release data.
- Existing Prima page: its existing structure and Chinese/new-calendar martyrology behavior.
- `/martyrology/`: the existing new-calendar martyrology.

These surfaces may link to one another but do not share resolver state or liturgical data. Spanish, `Martyrologium1960`, and `missa` paths are not part of this release.
