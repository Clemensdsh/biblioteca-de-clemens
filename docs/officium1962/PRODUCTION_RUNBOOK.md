# Officium Romanum 1962 Production Runbook

## Production Surface

- Public URL: `https://clemensdsh.xyz/officium-1962/`
- Current release years: 2026, 2027 (see Adding A Year)
- Schema: `officium1962.v1`
- Upstream commit: `515a213f79951c563be4f599ca591c63aa63bb6d`
- Release data: `public/data/officium1962/manifest.json`, `shared/`, and `years/2026/`

The production runtime downloads release JSON only. It does not use experimental fixtures, raw exports, Perl, Docker, `vendor/divinum-officium`, the public Divinum Officium website, `features/prima1962`, or `/martyrology/` data.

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
pnpm test
pnpm officium1962:validate
pnpm build
pnpm exec vite build --config playground/officium1962/vite.config.mjs --outDir .tmp-officium1962-preview-build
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

1. Verify `/officium-1962/?date=2026-07-22&hour=vesperae` returns HTML on a hard refresh.
2. Verify the root manifest, year manifest, calendar, a day file, and a shared chunk return `200` with `application/json`.
3. Verify the page shows the requested civil date and hour after refresh and browser back/forward.
4. Verify an invalid date and unsupported year display errors instead of substituted content.
5. Inspect the network log: a normal cold load must fetch only the manifests, calendar, one day document, and required shared chunks.
6. Run `pnpm officium1962:validate-year --year=2026` and the production browser audit.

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

## Adding A Year

Generation is a maintainer operation, not a production runtime dependency. It needs Docker (image `biblioteca-do-upstream:515a213f`) and the pinned ignored checkout `vendor/divinum-officium`.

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
