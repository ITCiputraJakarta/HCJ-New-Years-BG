import hotelFacadeImg from '../assets/images/hotel_facade_night_1798355203980.jpg';
import hotelTerraceImg from '../assets/images/hotel_grand_terrace_1798355203279.jpg';
import hotelRooftopImg from '../assets/images/hotel_rooftop_pool_1798355202891.jpg';
import type { TimezoneId } from '../utils/countdown';

export interface HotelPhotoPreset {
  id: string;
  label: string;
  subtitle: string;
  src: string;
  /** CSS object-position to keep sky headroom open for fireworks and headline */
  position: string;
}

export const HOTEL_PHOTO_PRESETS: HotelPhotoPreset[] = [
  {
    id: 'facade',
    label: 'Fasad Malam',
    subtitle: 'Tampak depan menara hotel dengan pantulan kolam',
    src: hotelFacadeImg,
    position: '38% 58%',
  },
  {
    id: 'terrace',
    label: 'Teras Gala',
    subtitle: 'Suasana jamuan malam dengan lampu gantung emas',
    src: hotelTerraceImg,
    position: 'center 42%',
  },
  {
    id: 'rooftop',
    label: 'Kolam Rooftop',
    subtitle: 'Panorama cakrawala kota dari dek kolam malam',
    src: hotelRooftopImg,
    position: 'center 48%',
  },
];

export type MusicMoodId = 'gala' | 'lounge' | 'custom';
export type FireworkIntensity = 'tenang' | 'meriah' | 'puncak';

export interface MusicTrackOption {
  id: Exclude<MusicMoodId, 'custom'>;
  label: string;
  subtitle: string;
}

export const MUSIC_TRACK_OPTIONS: MusicTrackOption[] = [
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
  customPhotoDataUrl: string | null;
  autoCyclePhotos: boolean;
  fireworkIntensity: FireworkIntensity;
  fireworkSfx: boolean;
  musicMood: MusicMoodId;
  volume: number;
  previewCelebration: boolean;
}

export const DEFAULT_SETTINGS: CountdownSettings = {
  hotelName: 'Hotel Ciputra',
  headline: 'Menuju Tahun Baru',
  celebrationTitle: 'Happy New Year',
  celebrationSubtitle: 'Selamat Tahun Baru — semoga tahun ini penuh kebahagiaan, kesehatan, dan keberhasilan bersama kami.',
  timezone: 'Asia/Jakarta',
  photoId: 'facade',
  customPhotoDataUrl: null,
  autoCyclePhotos: false,
  fireworkIntensity: 'meriah',
  fireworkSfx: true,
  musicMood: 'gala',
  volume: 0.55,
  previewCelebration: false,
};
