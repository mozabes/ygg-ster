import { readFileSync, writeFileSync } from 'node:fs';
import type { Song, EnrichedSong, ProviderName } from '../types.js';
import { getProvider } from '../lib/providers/index.js';

const THROTTLE_MS = 150;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function enrichSongs(inPath: string, outPath: string, providerName: ProviderName): Promise<void> {
  const provider = getProvider(providerName);
  const songs: Song[] = JSON.parse(readFileSync(inPath, 'utf-8'));
  const results: EnrichedSong[] = [];
  let unresolved = 0;

  for (const [i, song] of songs.entries()) {
    process.stdout.write(`[${i + 1}/${songs.length}] ${song.artist} — ${song.title}... `);
    try {
      const { url, matchedTitle, matchedArtist } = await provider.resolve(song);
      results.push({ ...song, provider: providerName, url, matchedTitle, matchedArtist });
      if (!url) {
        unresolved++;
        console.log('NO MATCH');
      } else {
        console.log('ok');
      }
    } catch (err) {
      unresolved++;
      console.log(`ERROR: ${(err as Error).message}`);
      results.push({ ...song, provider: providerName, url: null });
    }
    await sleep(THROTTLE_MS);
  }

  writeFileSync(outPath, JSON.stringify(results, null, 2));
  console.log(
    `\nWrote ${results.length} songs to ${outPath} via ${providerName} (${unresolved} unresolved — review before printing).`,
  );
}
