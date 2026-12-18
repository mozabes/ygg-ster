import type { MusicProvider, ProviderName } from '../../types.js';
import { youtubeMusicProvider, youtubeProvider } from './youtube.js';
import { spotifyProvider } from './spotify.js';
import { appleMusicProvider } from './appleMusic.js';

const REGISTRY: Record<ProviderName, MusicProvider> = {
  'youtube-music': youtubeMusicProvider,
  youtube: youtubeProvider,
  spotify: spotifyProvider,
  'apple-music': appleMusicProvider,
};

export function getProvider(name: ProviderName): MusicProvider {
  const provider = REGISTRY[name];
  if (!provider) {
    throw new Error(`Unknown provider "${name}". Valid options: ${Object.keys(REGISTRY).join(', ')}`);
  }
  return provider;
}

export const PROVIDER_NAMES = Object.keys(REGISTRY) as ProviderName[];
