import { readFileSync, writeFileSync } from 'node:fs';
import type { Song } from '../types.js';
import { assignStableIds } from '../lib/slug.js';

interface DraftSong {
  title: string;
  artist: string;
  year: number;
}

// Expects a pipe-delimited file with a header row: Card #|Song|Artist|Year
function parsePipeCsv(raw: string): DraftSong[] {
  const lines = raw.split(/\r?\n/).filter((line) => line.trim().length > 0);
  const [, ...rows] = lines; // drop header

  return rows.map((line, i) => {
    const cols = line.split('|');
    const [, title, artist, yearRaw] = cols;
    if (!title || !artist || !yearRaw) {
      throw new Error(`Row ${i + 2}: expected "Card #|Song|Artist|Year", got "${line}"`);
    }
    const year = Number(yearRaw.trim());
    if (!Number.isInteger(year)) {
      throw new Error(`Row ${i + 2}: invalid year "${yearRaw}"`);
    }
    return { title: title.trim(), artist: artist.trim(), year };
  });
}

export async function importCsv(csvPath: string, outPath: string): Promise<void> {
  const raw = readFileSync(csvPath, 'utf-8');
  const drafts = parsePipeCsv(raw);
  const songs: Song[] = assignStableIds(drafts);

  writeFileSync(outPath, JSON.stringify(songs, null, 2));
  console.log(`Wrote ${songs.length} songs to ${outPath} (imported from ${csvPath}).`);
}
