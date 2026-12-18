import { writeFileSync } from 'node:fs';
import type { DeckConfig } from '../types.js';
import { makeClient, generateSongBatch, type DraftSong } from '../lib/anthropic.js';
import { assignStableIds } from '../lib/slug.js';

const BATCH_SIZE = 40;
// Larger decks need more attempts to absorb duplicate collisions near the
// end of the run (and genre-limited expansion packs may hit real scarcity
// well short of their target -- the caller just warns and writes what it got).
const MIN_ATTEMPTS = 10;
const ATTEMPTS_PER_BATCH = 4;

function songKey(s: DraftSong): string {
  return `${s.title.trim().toLowerCase()}::${s.artist.trim().toLowerCase()}`;
}

export async function generateList(config: DeckConfig, outPath: string): Promise<void> {
  const client = makeClient();
  const target = config.deck.count;
  const chosen: DraftSong[] = [];
  const seen = new Set<string>();
  let attempts = 0;
  const maxAttempts = Math.max(MIN_ATTEMPTS, Math.ceil(target / BATCH_SIZE) * ATTEMPTS_PER_BATCH);

  while (chosen.length < target && attempts < maxAttempts) {
    attempts++;
    const remaining = target - chosen.length;
    const batchSize = Math.min(BATCH_SIZE, remaining + 10);
    console.log(`Requesting batch ${attempts} (${batchSize} songs, ${chosen.length}/${target} so far)...`);

    const batch = await generateSongBatch(client, config, chosen, batchSize);
    for (const song of batch) {
      const key = songKey(song);
      if (seen.has(key)) continue;
      seen.add(key);
      chosen.push(song);
      if (chosen.length >= target) break;
    }
  }

  if (chosen.length < target) {
    console.warn(`Only generated ${chosen.length}/${target} unique songs after ${attempts}/${maxAttempts} attempts.`);
  }

  const withIds = assignStableIds(chosen.slice(0, target));
  writeFileSync(outPath, JSON.stringify(withIds, null, 2));
  console.log(`Wrote ${withIds.length} songs to ${outPath}`);
}
