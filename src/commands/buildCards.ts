import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import type { EnrichedSong, LayoutConfig, RedirectConfig } from '../types.js';
import { buildSheets } from '../lib/layout.js';

function buildRedirectMap(songs: EnrichedSong[]): Record<string, string> {
  const map: Record<string, string> = {};
  for (const song of songs) {
    if (song.url) map[song.id] = song.url;
  }
  return map;
}

export async function buildCards(
  inPath: string,
  outDir: string,
  layout: LayoutConfig,
  redirect?: RedirectConfig,
): Promise<void> {
  const songs: EnrichedSong[] = JSON.parse(readFileSync(inPath, 'utf-8'));
  mkdirSync(outDir, { recursive: true });

  const pages = await buildSheets(songs, layout, redirect?.baseUrl);

  for (const page of pages) {
    const n = String(page.pageIndex + 1).padStart(2, '0');
    writeFileSync(`${outDir}/page-${n}-info.svg`, page.infoSvg);
    writeFileSync(`${outDir}/page-${n}-qr.svg`, page.qrSvg);
  }

  let redirectNote = '';
  if (redirect) {
    const mapPath = `${outDir}/redirect-map.json`;
    writeFileSync(mapPath, JSON.stringify(buildRedirectMap(songs), null, 2));
    redirectNote = `\nQR codes point at ${redirect.baseUrl}/r/<id> — run "npm run server -- ${mapPath}" to serve the redirects.`;
  }

  console.log(
    `Wrote ${pages.length} page pair(s) to ${outDir}/ (page-NN-info.svg + page-NN-qr.svg).\n` +
      `Print info sheet, flip the paper (${layout.flipAxis}), then print the matching qr sheet on the back.${redirectNote}`,
  );
}
