import type { Song, MusicProvider, ProviderResult } from '../../types.js';

interface YoutubeSearchItem {
  id: { videoId: string };
  snippet: { title: string; channelTitle: string };
}

async function searchYoutube(song: Song, apiKey: string): Promise<YoutubeSearchItem | null> {
  const query = `${song.artist} ${song.title} official audio`;
  const url = new URL('https://www.googleapis.com/youtube/v3/search');
  url.searchParams.set('part', 'snippet');
  url.searchParams.set('q', query);
  url.searchParams.set('type', 'video');
  url.searchParams.set('maxResults', '1');
  url.searchParams.set('key', apiKey);

  const res = await fetch(url.toString());
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`YouTube API error ${res.status}: ${body}`);
  }

  const data = (await res.json()) as { items: YoutubeSearchItem[] };
  return data.items?.[0] ?? null;
}

// Plain YouTube: the public Data API's video search is sufficient here, since
// any video ID it returns plays fine at youtube.com/watch?v=.
export const youtubeProvider: MusicProvider = {
  name: 'youtube',
  async resolve(song: Song): Promise<ProviderResult> {
    const apiKey = process.env.YOUTUBE_API_KEY;
    if (!apiKey) {
      throw new Error('YOUTUBE_API_KEY is not set. Copy .env.example to .env and fill it in.');
    }
    const item = await searchYoutube(song, apiKey);
    if (!item) return { url: null };
    return {
      url: `https://www.youtube.com/watch?v=${item.id.videoId}`,
      matchedTitle: item.snippet.title,
      matchedArtist: item.snippet.channelTitle,
    };
  },
};

// YouTube Music has no public search API. The Data API's video search returns
// arbitrary YouTube uploads, and most of those are NOT in the Music app's
// catalog — opening them at music.youtube.com/watch?v= throws a "Track
// unavailable" toast even though the same ID plays fine on youtube.com. To
// get IDs that actually play in Music, we query the same internal ("InnerTube")
// endpoint the music.youtube.com web client itself calls, and only accept
// results from its "Songs" shelf (catalog tracks), not its "Videos" shelf
// (plain uploads, which have the same unavailability problem).
//
// This is the unofficial API reverse-engineered by projects like ytmusicapi.
// WEB_REMIX_INNERTUBE_KEY is not a secret — it's the fixed public key the
// music.youtube.com web client ships in its own page source.
const WEB_REMIX_INNERTUBE_KEY = 'AIzaSyC9XL3ZjWddXya6X74dJoCTL-WEYFDNX30';

interface InnertubeSearchResponse {
  contents?: {
    tabbedSearchResultsRenderer?: {
      tabs?: Array<{
        tabRenderer?: {
          content?: {
            sectionListRenderer?: {
              // Without a category filter param, results come back as a flat
              // list — one musicResponsiveListItemRenderer per itemSectionRenderer
              // — rather than grouped into titled shelves. Each item's own
              // subtitle carries its category ("Song • Artist", "Video •
              // Channel", "Album • ...", etc), which is what we filter on.
              contents?: Array<{
                itemSectionRenderer?: {
                  contents?: Array<{ musicResponsiveListItemRenderer?: MusicResponsiveListItem }>;
                };
              }>;
            };
          };
        };
      }>;
    };
  };
}

interface MusicResponsiveListItem {
  overlay?: {
    musicItemThumbnailOverlayRenderer?: {
      content?: {
        musicPlayButtonRenderer?: {
          playNavigationEndpoint?: { watchEndpoint?: { videoId?: string } };
        };
      };
    };
  };
  flexColumns?: Array<{
    musicResponsiveListItemFlexColumnRenderer?: {
      text?: { runs?: Array<{ text?: string; navigationEndpoint?: { watchEndpoint?: { videoId?: string } } }> };
    };
  }>;
}

function extractVideoId(item: MusicResponsiveListItem): string | undefined {
  return (
    item.overlay?.musicItemThumbnailOverlayRenderer?.content?.musicPlayButtonRenderer?.playNavigationEndpoint
      ?.watchEndpoint?.videoId ?? item.flexColumns?.[0]?.musicResponsiveListItemFlexColumnRenderer?.text?.runs?.[0]
      ?.navigationEndpoint?.watchEndpoint?.videoId
  );
}

function extractFlexText(item: MusicResponsiveListItem, columnIndex: number): string | undefined {
  return item.flexColumns?.[columnIndex]?.musicResponsiveListItemFlexColumnRenderer?.text?.runs
    ?.map((r) => r.text)
    .join('');
}

async function searchYoutubeMusic(song: Song): Promise<MusicResponsiveListItem | null> {
  const url = `https://music.youtube.com/youtubei/v1/search?alt=json&key=${WEB_REMIX_INNERTUBE_KEY}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      context: { client: { clientName: 'WEB_REMIX', clientVersion: '1.20241201.01.00', hl: 'en', gl: 'US' } },
      query: `${song.artist} ${song.title}`,
    }),
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`YouTube Music search error ${res.status}: ${body}`);
  }

  const data = (await res.json()) as InnertubeSearchResponse;
  const sections =
    data.contents?.tabbedSearchResultsRenderer?.tabs?.[0]?.tabRenderer?.content?.sectionListRenderer?.contents ?? [];

  for (const section of sections) {
    const item = section.itemSectionRenderer?.contents?.[0]?.musicResponsiveListItemRenderer;
    if (!item) continue;
    const category = extractFlexText(item, 1)?.split(' • ')[0];
    if (category === 'Song' && extractVideoId(item)) return item;
  }
  return null;
}

export const youtubeMusicProvider: MusicProvider = {
  name: 'youtube-music',
  async resolve(song: Song): Promise<ProviderResult> {
    const item = await searchYoutubeMusic(song);
    const videoId = item && extractVideoId(item);
    if (!videoId) return { url: null };
    return {
      url: `https://music.youtube.com/watch?v=${videoId}`,
      matchedTitle: extractFlexText(item, 0),
      matchedArtist: extractFlexText(item, 1)?.replace(/^Song • /, ''),
    };
  },
};
