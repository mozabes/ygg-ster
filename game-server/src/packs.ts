import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import type { PackSummary } from './protocol.js';

// The game server reads packs straight out of the CLI's output -- no
// duplicated song data. decks/ lives one level up from this package.
const DECKS_DIR = join(process.cwd(), '..', 'decks');

export interface Song {
  id: string;
  title: string;
  artist: string;
  year: number;
  url: string | null;
}

interface DeckJson {
  deck: { name: string };
}

function packTitle(packName: string): string {
  const deckJsonPath = join(DECKS_DIR, packName, 'deck.json');
  if (!existsSync(deckJsonPath)) return packName;
  const deckJson = JSON.parse(readFileSync(deckJsonPath, 'utf-8')) as DeckJson;
  return deckJson.deck?.name ?? packName;
}

function loadPackSongs(packName: string): Song[] {
  const enrichedPath = join(DECKS_DIR, packName, 'enriched.json');
  const raw = JSON.parse(readFileSync(enrichedPath, 'utf-8')) as Song[];
  return raw.filter((song) => song.url);
}

export function listPacks(): PackSummary[] {
  if (!existsSync(DECKS_DIR)) return [];
  return readdirSync(DECKS_DIR, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .filter((name) => existsSync(join(DECKS_DIR, name, 'enriched.json')))
    .map((name) => {
      const songs = loadPackSongs(name);
      return { name, title: packTitle(name), songCount: songs.length };
    })
    .filter((pack) => pack.songCount > 0);
}

function shuffle<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function loadShuffledPack(packName: string): Song[] {
  return shuffle(loadPackSongs(packName));
}
