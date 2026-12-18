export interface Song {
  id: string;
  title: string;
  artist: string;
  year: number;
}

export type ProviderName = 'youtube-music' | 'youtube' | 'spotify' | 'apple-music';

export interface ProviderResult {
  url: string | null;
  matchedTitle?: string;
  matchedArtist?: string;
}

export interface MusicProvider {
  name: ProviderName;
  resolve(song: Song): Promise<ProviderResult>;
}

export interface EnrichedSong extends Song {
  provider: ProviderName;
  url: string | null;
  matchedTitle?: string;
  matchedArtist?: string;
}

export interface RedirectConfig {
  baseUrl: string;
}

export interface DeckConfig {
  deck: {
    name: string;
    count: number;
    decades: { start: number; end: number };
    prompt: string;
    provider: ProviderName;
  };
  layout: LayoutConfig;
  redirect?: RedirectConfig;
}

export interface LayoutConfig {
  pageSize: 'letter' | 'a4';
  columns: number;
  rows: number;
  marginIn: number;
  gutterIn: number;
  flipAxis: 'long-edge' | 'short-edge';
}
