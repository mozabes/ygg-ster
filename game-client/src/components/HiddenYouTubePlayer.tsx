import { useEffect, useRef, useState, type RefObject } from 'react';
import { Button, PauseIcon, PlayIcon, WarningIcon } from '@mozabes/ygg-ui';
import styles from './HiddenYouTubePlayer.module.css';

// Minimal shape of the bits of the YouTube IFrame Player API we use --
// avoids pulling in a full @types/youtube dependency for a handful of calls.
interface YTPlayer {
  playVideo(): void;
  pauseVideo(): void;
  destroy(): void;
}
interface YTNamespace {
  Player: new (el: HTMLElement, opts: Record<string, unknown>) => YTPlayer;
  PlayerState: { PLAYING: number };
}
declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

// YT error codes: 2 invalid param, 5 HTML5 player error, 100 not found,
// 101/150 embedding disallowed by the video owner (the common "unavailable
// on this device/account" case).
const YT_ERROR_MESSAGES: Record<number, string> = {
  2: 'Invalid video',
  5: 'Playback error',
  100: 'Video not found',
  101: 'Embedding blocked',
  150: 'Embedding blocked',
};

let apiLoadPromise: Promise<void> | null = null;

function loadYouTubeApi(): Promise<void> {
  if (window.YT) return Promise.resolve();
  if (apiLoadPromise) return apiLoadPromise;
  apiLoadPromise = new Promise((resolve) => {
    window.onYouTubeIframeAPIReady = () => resolve();
    const script = document.createElement('script');
    script.src = 'https://www.youtube.com/iframe_api';
    document.head.appendChild(script);
  });
  return apiLoadPromise;
}

function extractVideoId(url: string): string | null {
  try {
    return new URL(url).searchParams.get('v');
  } catch {
    return null;
  }
}

// Owns the actual YouTube iframe/player lifecycle, independent of whatever
// UI shows the play/pause button -- the button (and the row it lives in) can
// freely move around the DOM (e.g. while being dragged to a new spot in the
// timeline) without ever affecting this hook or interrupting playback, since
// its host div is mounted once, separately, and never re-parented.
export function useYouTubePlayer(url: string | undefined, onError?: (reason: string) => void) {
  const hostRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<YTPlayer | null>(null);
  const [ready, setReady] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [stalled, setStalled] = useState(false);
  const videoId = url ? extractVideoId(url) : null;

  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;

  useEffect(() => {
    let cancelled = false;
    // Set once the song has actually played. An error after that is a hiccup in a song that
    // works, so it must not throw the song away mid-listen.
    let started = false;
    let skipped = false;
    setReady(false);
    setPlaying(false);
    setStalled(false);

    if (!url) return; // no active turn -- nothing to load, not an error
    if (!videoId) {
      onErrorRef.current?.('No video id in URL');
      return;
    }
    const host = hostRef.current;
    if (!host) return;

    loadYouTubeApi().then(() => {
      if (cancelled || !window.YT) return;
      // YT.Player replaces the element it is given with its iframe, so give it a fresh child
      // each time: the host div (and its hiding styles) stays put across songs.
      const mount = document.createElement('div');
      host.appendChild(mount);
      playerRef.current = new window.YT.Player(mount, {
        videoId,
        // YouTube needs an embedded player of at least 200x200 to play reliably.
        width: 200,
        height: 200,
        playerVars: {
          controls: 0,
          modestbranding: 1,
          rel: 0,
          iv_load_policy: 3,
          disablekb: 1,
          fs: 0,
          playsinline: 1,
        },
        events: {
          onReady: () => !cancelled && setReady(true),
          onStateChange: (e: { data: number }) => {
            if (cancelled) return;
            const isPlaying = e.data === window.YT!.PlayerState.PLAYING;
            if (isPlaying) {
              started = true;
              setStalled(false);
            }
            setPlaying(isPlaying);
          },
          onError: (e: { data: number }) => {
            if (cancelled) return;
            const reason = YT_ERROR_MESSAGES[e.data] ?? `Player error ${e.data}`;
            setPlaying(false);
            if (started) {
              // Keep the song; the player can resume it with another tap on play.
              console.warn('Playback hiccup, keeping the song:', reason);
              setStalled(true);
            } else if (!skipped) {
              // Never played at all: genuinely unplayable here. Ask for a new song only once.
              skipped = true;
              onErrorRef.current?.(reason);
            }
          },
        },
      });
    });

    return () => {
      cancelled = true;
      playerRef.current?.destroy();
      playerRef.current = null;
      host.replaceChildren();
    };
  }, [url, videoId]);

  const toggle = () => {
    if (!playerRef.current) return;
    if (playing) playerRef.current.pauseVideo();
    else playerRef.current.playVideo();
  };

  return { hostRef, ready, playing, stalled, hasVideo: !!videoId, toggle };
}

export function HiddenYouTubeHost({ hostRef }: { hostRef: RefObject<HTMLDivElement | null> }) {
  return <div ref={hostRef} className={styles.hiddenHost} />;
}

export function PlayPauseButton({
  ready,
  playing,
  hasVideo,
  onToggle,
}: {
  ready: boolean;
  playing: boolean;
  hasVideo: boolean;
  onToggle: () => void;
}) {
  return (
    <Button
      circle
      loading={hasVideo && !ready}
      disabled={!hasVideo}
      onClick={onToggle}
      aria-label={!hasVideo ? 'Unavailable' : playing ? 'Pause' : 'Play'}
    >
      {!hasVideo ? <WarningIcon /> : playing ? <PauseIcon /> : <PlayIcon />}
    </Button>
  );
}
