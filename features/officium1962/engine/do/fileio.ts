// Synced from officium-engine/src/do/fileio.ts via tools/bundle/sync-to-site.ts.
// Port of do_read() in divinum-officium web/cgi-bin/DivinumOfficium/FileIO.pm:
// strip a BOM, split on \r?\n, drop trailing empty lines (Perl split), empty file -> no lines.
export function readLines(text: string): string[] {
  if (!text || text === '0') return []
  const lines = text.replace(/^﻿/u, '').split(/\r?\n/u)
  while (lines.length && lines[lines.length - 1] === '') lines.pop()
  return lines
}
