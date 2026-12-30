import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { DEFAULT_YOUTUBE_START_SECONDS, getYouTubeErrorMessage } from '../utils/youtube';

interface YTPlayerInstance {
  playVideo: () => void;
  pauseVideo: () => void;
  seekTo: (seconds: number, allowSeekAhead?: boolean) => void;
  setVolume: (volume: number) => void;
  loadVideoById: (params: { videoId: string; startSeconds?: number }) => void;
  destroy: () => void;
}

interface YTNamespace {
  Player: new (
    element: HTMLElement | string,
    options: {
      videoId: string;
      playerVars?: Record<string, string | number>;
      events?: {
        onReady?: (event: { target: YTPlayerInstance }) => void;
        onStateChange?: (event: { data: number }) => void;
        onError?: (event: { data: number }) => void;
      };
    }
  ) => YTPlayerInstance;
  PlayerState?: {
    ENDED: number;
    PLAYING: number;
    PAUSED: number;
  };
}

declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let ytApiPromise: Promise<YTNamespace> | null = null;

export function preloadYouTubeIframeApi(): void {
  if (typeof window === 'undefined' || window.YT?.Player) return;
  void loadYouTubeIframeApi().catch(() => {
    // Silent preload failure; real error is surfaced when playback starts
  });
}

function loadYouTubeIframeApi(): Promise<YTNamespace> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Window unavailable'));
  }
  if (window.YT?.Player) {
    return Promise.resolve(window.YT);
  }
  if (ytApiPromise) return ytApiPromise;

  ytApiPromise = new Promise<YTNamespace>((resolve, reject) => {
    const existingScript = document.querySelector<HTMLScriptElement>(
      'script[src="https://www.youtube.com/iframe_api"]'
    );
    const prevCallback = window.onYouTubeIframeAPIReady;
    const timeoutId = window.setTimeout(() => {
      ytApiPromise = null;
      reject(new Error('YouTube API timeout'));
    }, 12_000);

    window.onYouTubeIframeAPIReady = () => {
      window.clearTimeout(timeoutId);
      if (typeof prevCallback === 'function') prevCallback();
      if (window.YT?.Player) {
        resolve(window.YT);
      } else {
        ytApiPromise = null;
        reject(new Error('YouTube Player missing'));
      }
    };

    if (!existingScript) {
      const script = document.createElement('script');
      script.src = 'https://www.youtube.com/iframe_api';
      script.async = true;
      script.onerror = () => {
        window.clearTimeout(timeoutId);
        ytApiPromise = null;
        reject(new Error('Failed to load YouTube API'));
      };
      document.head.appendChild(script);
    }
  });

  return ytApiPromise;
}

interface YouTubeAudioPlayerProps {
  active: boolean;
  isPlaying: boolean;
  videoId: string;
  startSeconds?: number;
  volume: number;
  restartNonce: number;
  errorMessage: string | null;
  onStop: () => void;
  onError: (message: string | null) => void;
}

/**
 * Operator-only compact YouTube audio player using the official IFrame Player API.
 * Lazy-loaded only after the Operator starts playback, and never rendered in PresentView (?mode=present).
 */
export function YouTubeAudioPlayer({
  active,
  isPlaying,
  videoId,
  startSeconds = DEFAULT_YOUTUBE_START_SECONDS,
  volume,
  restartNonce,
  errorMessage,
  onStop,
  onError,
}: YouTubeAudioPlayerProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<YTPlayerInstance | null>(null);
  const readyRef = useRef(false);
  const loadedVideoIdRef = useRef<string | null>(null);
  const isPlayingRef = useRef(isPlaying);
  const volumeRef = useRef(volume);
  const startSecondsRef = useRef(startSeconds);
  const onErrorRef = useRef(onError);

  isPlayingRef.current = isPlaying;
  volumeRef.current = volume;
  startSecondsRef.current = startSeconds;
  onErrorRef.current = onError;

  const destroyPlayer = () => {
    if (playerRef.current) {
      try {
        playerRef.current.destroy();
      } catch {
        // Ignore teardown errors
      }
      playerRef.current = null;
    }
    readyRef.current = false;
    loadedVideoIdRef.current = null;
  };

  useEffect(() => {
    if (!active || !isPlaying) {
      destroyPlayer();
      return;
    }
    const hostEl = hostRef.current;
    if (!hostEl) return;

    let cancelled = false;
    onErrorRef.current(null);

    if (playerRef.current && readyRef.current) {
      if (loadedVideoIdRef.current !== videoId) {
        loadedVideoIdRef.current = videoId;
        playerRef.current.loadVideoById({ videoId });
      }
      playerRef.current.setVolume(Math.round(volumeRef.current * 100));
      playerRef.current.playVideo();
      return;
    }

    // Create a fresh mount node inside hostEl so YT.Player.destroy() never corrupts React's DOM tree
    const mountNode = document.createElement('div');
    mountNode.className = 'h-full w-full';
    hostEl.replaceChildren(mountNode);

    loadYouTubeIframeApi()
      .then((YT) => {
        if (cancelled || !hostEl.isConnected) return;
        loadedVideoIdRef.current = videoId;
        playerRef.current = new YT.Player(mountNode, {
          videoId,
          playerVars: {
            autoplay: 1,
            controls: 1,
            rel: 0,
            playsinline: 1,
            start: startSecondsRef.current,
            loop: 1,
            playlist: videoId,
            origin: window.location.origin,
          },
          events: {
            onReady: (event) => {
              if (cancelled) return;
              readyRef.current = true;
              event.target.setVolume(Math.round(volumeRef.current * 100));
              try {
                event.target.seekTo(startSecondsRef.current, true);
              } catch {
                // Ignore seek error before playback buffer is ready
              }
              if (isPlayingRef.current) {
                event.target.playVideo();
              }
            },
            onStateChange: (event) => {
              if (event.data === (YT.PlayerState?.ENDED ?? 0) && isPlayingRef.current) {
                try {
                  playerRef.current?.seekTo(startSecondsRef.current, true);
                } catch {
                  // Ignore seek errors
                }
                playerRef.current?.playVideo();
              }
            },
            onError: (event) => {
              onErrorRef.current(getYouTubeErrorMessage(event.data));
            },
          },
        });
      })
      .catch(() => {
        if (!cancelled) {
          onErrorRef.current(
            'Pemutar YouTube tidak dapat dimuat. Pastikan koneksi internet aktif atau pilih Gala Klasik.'
          );
        }
      });

    return () => {
      cancelled = true;
      destroyPlayer();
    };
  }, [active, isPlaying, videoId]);

  useEffect(() => {
    const player = playerRef.current;
    if (!player || !readyRef.current) return;
    player.setVolume(Math.round(volume * 100));
  }, [volume]);

  // Rewind to configured start offset (default 0:02) whenever restartNonce increments
  useEffect(() => {
    if (!active || !isPlaying || restartNonce === 0) return;
    const player = playerRef.current;
    if (!player || !readyRef.current) return;
    try {
      player.seekTo(startSecondsRef.current, true);
      player.playVideo();
    } catch {
      // Ignore seek errors while loading
    }
  }, [active, isPlaying, restartNonce]);

  if (!active || !isPlaying) return null;

  return (
    <div
      data-testid="youtube-operator-player"
      className="fixed right-4 bottom-28 z-40 w-[216px] overflow-hidden rounded-sm border border-[#E5C87B]/50 bg-[#080D1B]/95 shadow-2xl sm:right-8 sm:bottom-20 sm:w-[248px]"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex items-center justify-between border-b border-[#F8F4EC]/12 px-2.5 py-1.5">
        <span className="truncate text-[11px] font-medium text-[#E5C87B]">
          Audio YouTube (Operator)
        </span>
        <button
          type="button"
          onClick={onStop}
          aria-label="Hentikan audio YouTube"
          className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-sm text-[#E5DFD2]/80 hover:bg-[#F8F4EC]/10 hover:text-[#F8F4EC]"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
      <div className="aspect-video w-full bg-black">
        <div ref={hostRef} className="h-full w-full" />
      </div>
      {errorMessage && (
        <p className="border-t border-red-400/25 bg-red-950/60 px-2.5 py-1.5 text-[11px] leading-snug text-red-200">
          {errorMessage}
        </p>
      )}
    </div>
  );
}
