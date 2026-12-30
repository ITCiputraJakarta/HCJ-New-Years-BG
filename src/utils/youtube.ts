export const DEFAULT_YOUTUBE_VIDEO_ID = 'ohMO-rZXies';
export const DEFAULT_YOUTUBE_START_SECONDS = 2;
export const DEFAULT_YOUTUBE_URL = `https://www.youtube.com/watch?v=${DEFAULT_YOUTUBE_VIDEO_ID}`;
export const DEFAULT_YOUTUBE_TITLE = 'Welcome 2027 | The Celebration Begins (Cake & Melodies)';

const YOUTUBE_ID_REGEX = /^[a-zA-Z0-9_-]{11}$/;

export interface ParsedYouTubeSource {
  videoId: string;
  canonicalUrl: string;
  embedUrl: string;
  hadRadioOrPlaylist: boolean;
}

/**
 * Extracts a validated 11-character YouTube video ID from standard watch,
 * short youtu.be, embed, shorts URLs, or a raw video ID.
 * Automatically strips mix/radio playlist parameters (e.g. list=RD...&start_radio=1)
 * so playback loops only the intended single track.
 */
export function parseYouTubeVideo(input: string): ParsedYouTubeSource | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  let videoId: string | null = null;
  let hadRadioOrPlaylist = false;

  if (YOUTUBE_ID_REGEX.test(trimmed)) {
    videoId = trimmed;
  } else {
    let url: URL;
    try {
      url = new URL(trimmed);
    } catch {
      return null;
    }

    const host = url.hostname.replace(/^www\./, '').toLowerCase();
    hadRadioOrPlaylist = url.searchParams.has('list') || url.searchParams.has('start_radio');

    if (host === 'youtu.be') {
      const candidate = url.pathname.split('/').filter(Boolean)[0] ?? '';
      if (YOUTUBE_ID_REGEX.test(candidate)) {
        videoId = candidate;
      }
    } else if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'music.youtube.com' || host === 'youtube-nocookie.com') {
      const vParam = url.searchParams.get('v') ?? '';
      if (YOUTUBE_ID_REGEX.test(vParam)) {
        videoId = vParam;
      } else {
        const parts = url.pathname.split('/').filter(Boolean);
        if ((parts[0] === 'embed' || parts[0] === 'shorts' || parts[0] === 'live') && parts[1] && YOUTUBE_ID_REGEX.test(parts[1])) {
          videoId = parts[1];
        }
      }
    }
  }

  if (!videoId) return null;

  return {
    videoId,
    canonicalUrl: `https://www.youtube.com/watch?v=${videoId}`,
    embedUrl: `https://www.youtube.com/embed/${videoId}?autoplay=1&start=${DEFAULT_YOUTUBE_START_SECONDS}&loop=1&playlist=${videoId}&rel=0&playsinline=1`,
    hadRadioOrPlaylist,
  };
}

export function getYouTubeErrorMessage(errorCode: number): string {
  switch (errorCode) {
    case 2:
      return 'Tautan YouTube tidak valid. Periksa kembali URL di Pengaturan.';
    case 5:
      return 'Pemutar YouTube mengalami kendala di browser ini. Coba Gala Klasik atau unggah MP3.';
    case 100:
      return 'Video YouTube tidak ditemukan atau bersifat pribadi.';
    case 101:
    case 150:
      return 'Pemilik video membatasi pemutaran embed. Gunakan Gala Klasik atau unggah file MP3.';
    default:
      return 'Video YouTube gagal diputar. Pastikan koneksi internet aktif atau pilih musik lain.';
  }
}
