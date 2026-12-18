import Anthropic from '@anthropic-ai/sdk';
import type { DeckConfig, Song } from '../types.js';

export type DraftSong = Omit<Song, 'id'>;

const SONG_LIST_TOOL = {
  name: 'return_song_list',
  description: 'Return the generated list of songs for the Hitster-style deck.',
  input_schema: {
    type: 'object' as const,
    properties: {
      songs: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            title: { type: 'string', description: 'Song title, no featured-artist suffixes' },
            artist: { type: 'string', description: 'Primary recording artist' },
            year: { type: 'integer', description: 'Original release year the song is best known for' },
          },
          required: ['title', 'artist', 'year'],
        },
      },
    },
    required: ['songs'],
  },
};

export function makeClient(): Anthropic {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    throw new Error('ANTHROPIC_API_KEY is not set. Copy .env.example to .env and fill it in.');
  }
  return new Anthropic({ apiKey });
}

export async function generateSongBatch(
  client: Anthropic,
  config: DeckConfig,
  alreadyChosen: DraftSong[],
  batchSize: number,
): Promise<DraftSong[]> {
  const model = process.env.ANTHROPIC_MODEL || 'claude-sonnet-5';
  const { decades, prompt } = config.deck;

  const avoidList = alreadyChosen
    .map((s) => `${s.title} — ${s.artist}`)
    .join('\n');

  const userPrompt = [
    `Generate exactly ${batchSize} songs for a music-trivia card game (like Hitster).`,
    `Songs must span the decades from ${decades.start} to ${decades.end}, spread as evenly as possible across that range.`,
    `Each song needs: title, primary artist, and the year it was originally released / best known for.`,
    prompt ? `Additional guidance: ${prompt}` : '',
    alreadyChosen.length
      ? `Do NOT repeat any of these songs already chosen for this deck:\n${avoidList}`
      : '',
    `Call the return_song_list tool with exactly ${batchSize} entries.`,
  ]
    .filter(Boolean)
    .join('\n\n');

  const response = await client.messages.create({
    model,
    max_tokens: 4096,
    tools: [SONG_LIST_TOOL],
    tool_choice: { type: 'tool', name: 'return_song_list' },
    messages: [{ role: 'user', content: userPrompt }],
  });

  const toolUse = response.content.find((b) => b.type === 'tool_use');
  if (!toolUse || toolUse.type !== 'tool_use') {
    throw new Error('Claude did not return a tool_use block for return_song_list');
  }

  const input = toolUse.input as { songs: DraftSong[] };
  return input.songs;
}
