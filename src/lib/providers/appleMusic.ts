import { readFileSync } from 'node:fs';
import jwt from 'jsonwebtoken';
import type { Song, MusicProvider, ProviderResult } from '../../types.js';

interface TokenCache {
  token: string;
  expiresAt: number;
}

let cache: TokenCache | null = null;

function getDeveloperToken(): string {
  if (cache && cache.expiresAt > Date.now()) return cache.token;

  const teamId = process.env.APPLE_MUSIC_TEAM_ID;
  const keyId = process.env.APPLE_MUSIC_KEY_ID;
  const keyPath = process.env.APPLE_MUSIC_PRIVATE_KEY_PATH;
  if (!teamId || !keyId || !keyPath) {
    throw new Error(
      'APPLE_MUSIC_TEAM_ID / APPLE_MUSIC_KEY_ID / APPLE_MUSIC_PRIVATE_KEY_PATH are not set. ' +
        'Create a MusicKit key in App Store Connect and add them to .env.',
    );
  }

  const privateKey = readFileSync(keyPath, 'utf-8');
  const expiresInSeconds = 60 * 60 * 12; // 12h; Apple allows up to ~6 months
  const token = jwt.sign({}, privateKey, {
    algorithm: 'ES256',
    issuer: teamId,
    header: { alg: 'ES256', kid: keyId },
    expiresIn: expiresInSeconds,
  });

  cache = { token, expiresAt: Date.now() + (expiresInSeconds - 60) * 1000 };
  return token;
}

interface AppleSong {
  attributes: { name: string; artistName: string; url: string };
}

export const appleMusicProvider: MusicProvider = {
  name: 'apple-music',
  async resolve(song: Song): Promise<ProviderResult> {
    const token = getDeveloperToken();
    const storefront = process.env.APPLE_MUSIC_STOREFRONT || 'us';
    const url = new URL(`https://api.music.apple.com/v1/catalog/${storefront}/search`);
    url.searchParams.set('term', `${song.artist} ${song.title}`);
    url.searchParams.set('types', 'songs');
    url.searchParams.set('limit', '1');

    const res = await fetch(url.toString(), {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) {
      throw new Error(`Apple Music search failed ${res.status}: ${await res.text()}`);
    }

    const data = (await res.json()) as { results: { songs?: { data: AppleSong[] } } };
    const track = data.results.songs?.data?.[0];
    if (!track) return { url: null };

    return {
      url: track.attributes.url,
      matchedTitle: track.attributes.name,
      matchedArtist: track.attributes.artistName,
    };
  },
};
