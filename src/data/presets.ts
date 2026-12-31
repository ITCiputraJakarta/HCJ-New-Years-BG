import type { TimezoneId } from '../utils/countdown';
import { DEFAULT_PROMO_CLOCK_INTERVAL_SECONDS } from '../utils/promoSlide';
import { DEFAULT_YOUTUBE_URL } from '../utils/youtube';

export interface HotelPhotoPreset {
  id: string;
  label: string;
  subtitle: string;
  src: string;
  /** CSS object-position for balanced framing on both desktop and mobile */
  position: string;
  /** Extra dark nocturnal veil opacity (0–0.65) so bright daytime/indoor photos stay legible under fireworks */
  nightVeilOpacity: number;
}

export const HOTEL_PHOTO_PRESETS: HotelPhotoPreset[] = [
  {
    id: 'facade',
    label: 'Fasad Hotel',
    subtitle: 'Tampak luar Hotel Ciputra Jakarta saat senja',
    src: '/assets/aistudio/lanscape_80cb6741.jpg',
    position: 'center 46%',
    nightVeilOpacity: 0.24,
  },
  {
    id: 'pool',
    label: 'Kolam Renang',
    subtitle: 'Panorama kolam renang dari atas gedung hotel',
    src: '/assets/aistudio/Copy_of_Swimming_Pool_c9d3ad3a.jpg',
    position: 'center 52%',
    nightVeilOpacity: 0.56,
  },
  {
    id: 'gallery',
    label: 'The Gallery',
    subtitle: 'Suasana interior The Gallery Restaurant',
    src: '/assets/aistudio/Copy_of_The_Gallery_Restaurant_0a64c4a4.png',
    position: 'center 58%',
    nightVeilOpacity: 0.54,
  },
];

export type MusicMoodId = 'youtube' | 'gala' | 'lounge' | 'custom';
export type FireworkIntensity = 'tenang' | 'meriah' | 'puncak';

export interface MusicTrackOption {
  id: Exclude<MusicMoodId, 'custom'>;
  label: string;
  subtitle: string;
}

export const MUSIC_TRACK_OPTIONS: MusicTrackOption[] = [
  {
    id: 'youtube',
    label: 'YouTube 2027',
    subtitle: 'Welcome 2027 — Cake & Melodies (butuh internet)',
  },
  {
    id: 'gala',
    label: 'Gala Klasik',
    subtitle: 'Arpeggio piano & string hangat bernuansa perayaan',
  },
  {
    id: 'lounge',
    label: 'Malam Elegan',
    subtitle: 'Akor lounge lembut untuk suasana lobi dan jamuan',
  },
];

export interface CountdownSettings {
  hotelName: string;
  headline: string;
  celebrationTitle: string;
  celebrationSubtitle: string;
  timezone: TimezoneId;
  photoId: string;
  /** Per-slot uploaded replacement images keyed by preset ID (facade, pool, gallery) */
  photoOverrides: Record<string, string>;
  autoCyclePhotos: boolean;
  fireworkIntensity: FireworkIntensity;
  fireworkSfx: boolean;
  musicMood: MusicMoodId;
  youtubeUrl: string;
  autoStartMusicOnFinalTen: boolean;
  volume: number;
  promoSlideEnabled: boolean;
  promoSlideIntervalSeconds: number;
  previewCelebration: boolean;
}

export const DEFAULT_SETTINGS: CountdownSettings = {
  hotelName: 'Hotel Ciputra Jakarta',
  headline: 'Menuju Tahun Baru',
  celebrationTitle: 'Happy New Year',
  celebrationSubtitle: 'Selamat Tahun Baru — semoga tahun ini penuh kebahagiaan, kesehatan, dan keberhasilan bersama kami.',
  timezone: 'Asia/Jakarta',
  photoId: 'facade',
  photoOverrides: {},
  autoCyclePhotos: false,
  fireworkIntensity: 'meriah',
  fireworkSfx: true,
  musicMood: 'youtube',
  youtubeUrl: DEFAULT_YOUTUBE_URL,
  autoStartMusicOnFinalTen: true,
  volume: 0.55,
  promoSlideEnabled: true,
  promoSlideIntervalSeconds: DEFAULT_PROMO_CLOCK_INTERVAL_SECONDS,
  previewCelebration: false,
};
