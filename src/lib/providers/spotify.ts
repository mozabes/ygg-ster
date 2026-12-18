import type { Song, MusicProvider, ProviderResult } from '../../types.js';

// Spotify's Developer Policy prohibits building games ("Do not create a game,
// including trivia quizzes") — see README. Kept here for reference only; not
// the recommended provider for this project.

interface TokenCache {
  token: string;
  expiresAt: number;
}

let cache: TokenCache | null = null;

async function getAccessToken(): Promise<string> {
  if (cache && cache.expiresAt > Date.now()) return cache.token;

  const clientId = process.env.SPOTIFY_CLIENT_ID;
  const clientSecret = process.env.SPOTIFY_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    throw new Error(
      'SPOTIFY_CLIENT_ID / SPOTIFY_CLIENT_SECRET are not set. Create an app at developer.spotify.com/dashboard and add them to .env.',
    );
  }

  const res = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Authorization: `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString('base64')}`,
    },
    body: 'grant_type=client_credentials',
  });

  if (!res.ok) {
    throw new Error(`Spotify token request failed ${res.status}: ${await res.text()}`);
  }

  const data = (await res.json()) as { access_token: string; expires_in: number };
  cache = { token: data.access_token, expiresAt: Date.now() + (data.expires_in - 60) * 1000 };
  return cache.token;
}

interface SpotifyTrack {
  external_urls: { spotify: string };
  name: string;
  artists: { name: string }[];
}

export const spotifyProvider: MusicProvider = {
  name: 'spotify',
  async resolve(song: Song): Promise<ProviderResult> {
    const token = await getAccessToken();
    const q = `track:${song.title} artist:${song.artist}`;
    const url = new URL('https://api.spotify.com/v1/search');
    url.searchParams.set('q', q);
    url.searchParams.set('type', 'track');
    url.searchParams.set('limit', '1');

    const res = await fetch(url.toString(), {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) {
      throw new Error(`Spotify search failed ${res.status}: ${await res.text()}`);
    }

    const data = (await res.json()) as { tracks: { items: SpotifyTrack[] } };
    const track = data.tracks.items?.[0];
    if (!track) return { url: null };

    return {
      url: track.external_urls.spotify,
      matchedTitle: track.name,
      matchedArtist: track.artists.map((a) => a.name).join(', '),
    };
  },
};
