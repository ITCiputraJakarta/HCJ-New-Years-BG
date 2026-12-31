import { useEffect, useRef, type ChangeEvent } from 'react';
import {
  X,
  Upload,
  Trash2,
  Volume2,
  VolumeX,
  RotateCcw,
  Music,
  Sparkles,
  Timer,
  Play,
  ExternalLink,
  Send,
} from 'lucide-react';
import {
  HOTEL_PHOTO_PRESETS,
  MUSIC_TRACK_OPTIONS,
  type CountdownSettings,
  type FireworkIntensity,
  type MusicMoodId,
} from '../data/presets';
import { TIMEZONE_OPTIONS, type TimezoneId } from '../utils/countdown';
import {
  PROMO_INTERVAL_OPTIONS,
  PROMO_SLIDE_ALT,
  PROMO_SLIDE_DURATION_SECONDS,
  PROMO_SLIDE_SRC,
} from '../utils/promoSlide';
import { DEFAULT_YOUTUBE_TITLE, DEFAULT_YOUTUBE_URL, parseYouTubeVideo } from '../utils/youtube';

interface SettingsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  settings: CountdownSettings;
  onUpdate: (partial: Partial<CountdownSettings>) => void;
  onReset: () => void;
  isMusicPlaying: boolean;
  isMusicArmed: boolean;
  musicButtonMode: 'play-now' | 'arm-standby' | 'cancel-standby' | 'stop-playing';
  onToggleMusic: () => void;
  onPreviewMusicNow: () => void;
  customAudioName: string | null;
  youtubeError: string | null;
  onClearYoutubeError: () => void;
  onReplacePhotoSlot: (slotId: string, file: File) => void;
  onResetPhotoSlot: (slotId: string) => void;
  onUploadAudio: (file: File) => void;
  onClearCustomAudio: () => void;
  photoNotice: string | null;
  isTestActive: boolean;
  onStartTestCountdown: () => void;
  onPreviewCelebration: () => void;
  onExitTestMode: () => void;
  onTestFireworksSalvo: () => void;
  isTvConnected: boolean;
  autoSyncToTv: boolean;
  onToggleAutoSyncToTv: (enabled: boolean) => void;
  onPushToTv: () => void;
  onFireSalvoOnTv: () => void;
  lastPushNotice: string | null;
  isPromoSlideVisible: boolean;
  isPromoLockedToClock: boolean;
  promoRemainingSeconds: number;
  promoNextInSeconds: number | null;
  onTriggerPromoSlide: () => void;
  onDismissPromoSlide: () => void;
}

const INTENSITY_OPTIONS: Array<{ id: FireworkIntensity; label: string }> = [
  { id: 'tenang', label: 'Tenang' },
  { id: 'meriah', label: 'Meriah' },
  { id: 'puncak', label: 'Puncak' },
];

export function SettingsDrawer({
  isOpen,
  onClose,
  settings,
  onUpdate,
  onReset,
  isMusicPlaying,
  isMusicArmed,
  musicButtonMode,
  onToggleMusic,
  onPreviewMusicNow,
  customAudioName,
  youtubeError,
  onClearYoutubeError,
  onReplacePhotoSlot,
  onResetPhotoSlot,
  onUploadAudio,
  onClearCustomAudio,
  photoNotice,
  isTestActive,
  onStartTestCountdown,
  onPreviewCelebration,
  onExitTestMode,
  onTestFireworksSalvo,
  isTvConnected,
  autoSyncToTv,
  onToggleAutoSyncToTv,
  onPushToTv,
  onFireSalvoOnTv,
  lastPushNotice,
  isPromoSlideVisible,
  isPromoLockedToClock,
  promoRemainingSeconds,
  promoNextInSeconds,
  onTriggerPromoSlide,
  onDismissPromoSlide,
}: SettingsDrawerProps) {
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const pendingSlotIdRef = useRef<string | null>(null);
  const audioInputRef = useRef<HTMLInputElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    closeButtonRef.current?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handlePhotoFile = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    const slotId = pendingSlotIdRef.current ?? settings.photoId;
    if (file) onReplacePhotoSlot(slotId, file);
    pendingSlotIdRef.current = null;
    event.target.value = '';
  };

  const openSlotUpload = (slotId: string) => {
    pendingSlotIdRef.current = slotId;
    photoInputRef.current?.click();
  };

  const handleAudioFile = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) onUploadAudio(file);
    event.target.value = '';
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-drawer-title"
      onClick={(e) => {
        e.stopPropagation();
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {/* Dimmed backdrop without heavy full-screen blur */}
      <div
        className="absolute inset-0 bg-[#050811]/75"
        aria-hidden="true"
        onClick={onClose}
      />

      {/* Slide-over panel */}
      <aside
        className="relative z-10 flex h-full w-full max-w-[400px] flex-col border-l border-[#F8F4EC]/15 bg-[#080D1B]/97 text-[#F8F4EC] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#F8F4EC]/12 px-6 py-4">
          <h2 id="settings-drawer-title" className="font-display text-2xl font-medium text-[#F8F4EC]">
            Pengaturan Tampilan
          </h2>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Tutup pengaturan"
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-sm text-[#C7C2B6] transition-colors hover:bg-[#F8F4EC]/10 hover:text-[#F8F4EC] focus-visible:outline-2 focus-visible:outline-[#E5C87B]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-7 overflow-y-auto px-6 py-6">
          {/* Section 0: Layar Present (Dual-Screen TV Output) */}
          <section className="space-y-3" aria-labelledby="present-section-title">
            <div className="flex items-center justify-between gap-2">
              <h3 id="present-section-title" className="text-sm font-semibold tracking-[0.02em] text-[#E5C87B]">
                Layar Present (TV)
              </h3>
              <span className="text-[11px] font-medium text-[#E5DFD2]/85">
                {isTvConnected ? 'Tab TV terhubung' : 'Belum ada tab TV'}
              </span>
            </div>
            <p className="text-xs leading-relaxed text-[#E5DFD2]/85">
              Buka tampilan bersih di tab baru untuk digeser ke layar TV lalu tekan <span className="font-medium text-[#F8F4EC]">F11</span> atau <span className="font-medium text-[#F8F4EC]">F</span>.
            </p>
            <div className="space-y-2">
              <a
                href="?mode=present"
                target="_blank"
                rel="noopener"
                className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-sm border border-[#E5C87B] bg-[#D4AF37]/25 px-4 py-2 text-sm font-medium text-[#FFFBF0] transition-colors hover:bg-[#D4AF37]/40 focus-visible:outline-2 focus-visible:outline-[#E5C87B]"
              >
                <ExternalLink className="h-4 w-4 text-[#F3DC99]" />
                <span>Buka Tab Present (TV)</span>
              </a>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={onPushToTv}
                  className="flex min-h-[40px] cursor-pointer items-center justify-center gap-1.5 rounded-sm border border-[#F8F4EC]/25 px-3 py-2 text-xs font-medium text-[#F8F4EC] transition-colors hover:border-[#E5C87B] hover:bg-[#E5C87B]/10 focus-visible:outline-2 focus-visible:outline-[#E5C87B]"
                >
                  <Send className="h-3.5 w-3.5 text-[#E5C87B]" />
                  <span>Tampilkan ke TV</span>
                </button>
                <button
                  type="button"
                  onClick={onFireSalvoOnTv}
                  className="flex min-h-[40px] cursor-pointer items-center justify-center gap-1.5 rounded-sm border border-[#F8F4EC]/25 px-3 py-2 text-xs font-medium text-[#F8F4EC] transition-colors hover:border-[#E5C87B] hover:bg-[#E5C87B]/10 focus-visible:outline-2 focus-visible:outline-[#E5C87B]"
                >
                  <Sparkles className="h-3.5 w-3.5 text-[#E5C87B]" />
                  <span>Kembang Api TV</span>
                </button>
              </div>

              <label className="flex min-h-[38px] cursor-pointer items-center justify-between gap-3 pt-1 text-xs text-[#E5DFD2]">
                <span>Sinkronkan perubahan otomatis ke TV</span>
                <input
                  type="checkbox"
                  checked={autoSyncToTv}
                  onChange={(e) => onToggleAutoSyncToTv(e.target.checked)}
                  className="h-4 w-4 accent-[#D4AF37]"
                />
              </label>

              {lastPushNotice && (
                <p className="text-xs text-[#E5C87B]">{lastPushNotice}</p>
              )}
              <p className="text-[11px] leading-relaxed text-[#C7C2B6]/85">
                Buka kedua tab di browser yang sama agar sinkron real-time. Untuk audio acara, putar musik dari tab Operator ini.
              </p>
            </div>
          </section>

          <hr className="border-[#F8F4EC]/12" />

          {/* Section 1: Mode Pengujian (Test Controls) */}
          <section className="space-y-3" aria-labelledby="testing-section-title">
            <h3 id="testing-section-title" className="text-sm font-semibold tracking-[0.02em] text-[#E5C87B]">
              Mode Pengujian Acara
            </h3>
            <p className="text-xs leading-relaxed text-[#E5DFD2]/85">
              Uji transisi detik terakhir, letusan kembang api, dan tampilan penuh saat 00:00 sebelum malam tahun baru.
            </p>
            <div className="space-y-2">
              <button
                type="button"
                onClick={onStartTestCountdown}
                className="flex min-h-[42px] w-full cursor-pointer items-center justify-center gap-2 rounded-sm border border-[#E5C87B]/75 bg-[#D4AF37]/20 px-4 py-2 text-sm font-medium text-[#FFFBF0] transition-colors hover:bg-[#D4AF37]/35 focus-visible:outline-2 focus-visible:outline-[#E5C87B]"
              >
                <Timer className="h-4 w-4 text-[#F3DC99]" />
                <span>Tes 10 Detik Terakhir</span>
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={onPreviewCelebration}
                  className="flex min-h-[40px] cursor-pointer items-center justify-center gap-1.5 rounded-sm border border-[#F8F4EC]/25 px-3 py-2 text-xs font-medium text-[#F8F4EC] transition-colors hover:border-[#E5C87B] hover:bg-[#E5C87B]/10 focus-visible:outline-2 focus-visible:outline-[#E5C87B]"
                >
                  <Sparkles className="h-3.5 w-3.5 text-[#E5C87B]" />
                  <span>Tes 00:00 Penuh</span>
                </button>
                <button
                  type="button"
                  onClick={onTestFireworksSalvo}
                  className="flex min-h-[40px] cursor-pointer items-center justify-center gap-1.5 rounded-sm border border-[#F8F4EC]/25 px-3 py-2 text-xs font-medium text-[#F8F4EC] transition-colors hover:border-[#E5C87B] hover:bg-[#E5C87B]/10 focus-visible:outline-2 focus-visible:outline-[#E5C87B]"
                >
                  <Play className="h-3.5 w-3.5 text-[#E5C87B]" />
                  <span>Tes Kembang Api</span>
                </button>
              </div>

              {isTestActive && (
                <button
                  type="button"
                  onClick={onExitTestMode}
                  className="flex min-h-[40px] w-full cursor-pointer items-center justify-center rounded-sm border border-[#F8F4EC]/20 px-4 py-2 text-xs font-medium text-[#E5DFD2] transition-colors hover:border-[#F8F4EC]/45 hover:text-[#F8F4EC] focus-visible:outline-2 focus-visible:outline-[#E5C87B]"
                >
                  Kembali ke Hitungan Mundur Asli
                </button>
              )}
            </div>
          </section>

          <hr className="border-[#F8F4EC]/12" />

          {/* Section 1: Hotel Photo */}
          <section className="space-y-3.5">
            <h3 className="text-sm font-semibold tracking-[0.02em] text-[#E5C87B]">
              Foto Latar Hotel
            </h3>
            <p className="text-xs leading-relaxed text-[#E5DFD2]/80">
              Pilih foto aktif atau klik <span className="font-medium text-[#F8F4EC]">Ganti</span> untuk langsung mengganti salah satu dari 3 foto bawaan.
            </p>
            <div className="grid grid-cols-3 gap-2.5">
              {HOTEL_PHOTO_PRESETS.map((preset) => {
                const overrideSrc = settings.photoOverrides[preset.id];
                const displaySrc = overrideSrc ?? preset.src;
                const isActive = settings.photoId === preset.id;
                return (
                  <div
                    key={preset.id}
                    className={`flex flex-col overflow-hidden rounded-sm border transition-colors ${
                      isActive
                        ? 'border-[#E5C87B] bg-[#E5C87B]/10'
                        : 'border-[#F8F4EC]/15 bg-[#050811]/35'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onUpdate({ photoId: preset.id })}
                      aria-pressed={isActive}
                      aria-label={`Pilih foto ${preset.label}`}
                      className="group flex cursor-pointer flex-col text-left focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#E5C87B]"
                    >
                      <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#0E162B]">
                        <img
                          src={displaySrc}
                          alt={preset.label}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                      </div>
                      <span className="truncate px-2 pt-1.5 pb-1 text-[11px] font-medium text-[#F8F4EC]">
                        {preset.label}
                      </span>
                    </button>

                    <div className="flex items-center gap-1 border-t border-[#F8F4EC]/10 px-1.5 py-1.5">
                      <button
                        type="button"
                        onClick={() => openSlotUpload(preset.id)}
                        aria-label={`Ganti foto ${preset.label}`}
                        className="flex min-h-[28px] flex-1 cursor-pointer items-center justify-center gap-1 rounded-sm px-1.5 text-[11px] font-medium text-[#E5C87B] transition-colors hover:bg-[#E5C87B]/15 focus-visible:outline-2 focus-visible:outline-[#E5C87B]"
                      >
                        <Upload className="h-3 w-3" />
                        <span>Ganti</span>
                      </button>
                      {overrideSrc && (
                        <button
                          type="button"
                          onClick={() => onResetPhotoSlot(preset.id)}
                          aria-label={`Kembalikan foto asli ${preset.label}`}
                          title="Kembalikan foto asli"
                          className="flex min-h-[28px] min-w-[28px] cursor-pointer items-center justify-center rounded-sm text-[#C7C2B6] transition-colors hover:bg-red-500/15 hover:text-red-200 focus-visible:outline-2 focus-visible:outline-[#E5C87B]"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <input
              ref={photoInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handlePhotoFile}
            />

            {photoNotice && (
              <p className="text-xs leading-relaxed text-[#E5C87B]">{photoNotice}</p>
            )}

            <label className="flex min-h-[40px] cursor-pointer items-center justify-between gap-3 pt-1 text-sm text-[#E5DFD2]">
              <span>Ganti foto otomatis setiap 25 detik</span>
              <input
                type="checkbox"
                checked={settings.autoCyclePhotos}
                onChange={(e) => onUpdate({ autoCyclePhotos: e.target.checked })}
                className="h-4 w-4 accent-[#D4AF37]"
              />
            </label>
          </section>

          <hr className="border-[#F8F4EC]/12" />

          {/* Section 2: Slide Promosi (25 Detik) */}
          <section className="space-y-3.5" aria-labelledby="promo-slide-section-title">
            <div className="flex items-center justify-between gap-2">
              <h3 id="promo-slide-section-title" className="text-sm font-semibold tracking-[0.02em] text-[#E5C87B]">
                Slide Backdrop ({PROMO_SLIDE_DURATION_SECONDS} Detik)
              </h3>
              <span className="text-[11px] font-medium text-[#E5DFD2]/85">
                {isPromoLockedToClock
                  ? 'Terkunci di jam'
                  : isPromoSlideVisible
                    ? `Tampil (${promoRemainingSeconds} dtk)`
                    : settings.promoSlideEnabled
                      ? 'Aktif'
                      : 'Nonaktif'}
              </span>
            </div>

            <div className="overflow-hidden rounded-sm border border-[#F8F4EC]/15 bg-[#0B2340]">
              <img
                src={PROMO_SLIDE_SRC}
                alt={PROMO_SLIDE_ALT}
                className="aspect-video w-full object-cover object-center"
              />
            </div>

            <p className="text-xs leading-relaxed text-[#E5DFD2]/85">
              Slide tampil penuh <span className="font-medium text-[#F8F4EC]">{PROMO_SLIDE_DURATION_SECONDS} detik</span> lalu kembali ke tampilan jam. Saat <span className="font-medium text-[#F8F4EC]">30 menit</span> sebelum pergantian tahun, layar otomatis tetap di tampilan jam.
            </p>

            <label className="flex min-h-[40px] cursor-pointer items-center justify-between gap-3 text-sm text-[#E5DFD2]">
              <span>Tampilkan otomatis sebelum 23:30</span>
              <input
                type="checkbox"
                checked={settings.promoSlideEnabled}
                onChange={(e) => onUpdate({ promoSlideEnabled: e.target.checked })}
                className="h-4 w-4 accent-[#D4AF37]"
              />
            </label>

            <div className="space-y-2">
              <span className="block text-xs text-[#E5DFD2]">Jeda tampilan jam sebelum slide muncul</span>
              <div className="grid grid-cols-4 gap-2">
                {PROMO_INTERVAL_OPTIONS.map((opt) => {
                  const active = settings.promoSlideIntervalSeconds === opt.seconds;
                  return (
                    <button
                      key={opt.seconds}
                      type="button"
                      onClick={() => onUpdate({ promoSlideIntervalSeconds: opt.seconds })}
                      className={`min-h-[38px] cursor-pointer rounded-sm border px-2 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-[#E5C87B] ${
                        active
                          ? 'border-[#E5C87B] bg-[#D4AF37]/15 text-[#F8F4EC]'
                          : 'border-[#F8F4EC]/15 text-[#C7C2B6] hover:border-[#F8F4EC]/35 hover:text-[#F8F4EC]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              {isPromoSlideVisible ? (
                <button
                  type="button"
                  onClick={onDismissPromoSlide}
                  className="flex min-h-[40px] w-full cursor-pointer items-center justify-center rounded-sm border border-[#E5C87B]/75 bg-[#D4AF37]/20 px-4 py-2 text-xs font-medium text-[#FFFBF0] transition-colors hover:bg-[#D4AF37]/35 focus-visible:outline-2 focus-visible:outline-[#E5C87B]"
                >
                  Kembali ke Tampilan Jam ({promoRemainingSeconds} dtk)
                </button>
              ) : (
                <button
                  type="button"
                  disabled={isPromoLockedToClock}
                  onClick={onTriggerPromoSlide}
                  className="flex min-h-[40px] w-full cursor-pointer items-center justify-center gap-2 rounded-sm border border-[#E5C87B]/75 bg-[#D4AF37]/20 px-4 py-2 text-xs font-medium text-[#FFFBF0] transition-colors hover:bg-[#D4AF37]/35 disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:bg-[#D4AF37]/20 focus-visible:outline-2 focus-visible:outline-[#E5C87B]"
                >
                  <Play className="h-3.5 w-3.5 text-[#F3DC99]" />
                  <span>Tampilkan Slide Sekarang ({PROMO_SLIDE_DURATION_SECONDS} Detik)</span>
                </button>
              )}

              <p className="text-[11px] leading-relaxed text-[#C7C2B6]/85">
                {isPromoLockedToClock
                  ? 'Terkunci di tampilan jam karena kurang dari 30 menit menuju pergantian tahun (atau mode uji sedang aktif).'
                  : isPromoSlideVisible
                    ? `Slide tampil penuh dan akan kembali otomatis ke jam dalam ${promoRemainingSeconds} detik.`
                    : settings.promoSlideEnabled && promoNextInSeconds !== null
                      ? `Slide berikutnya akan muncul otomatis dalam ${promoNextInSeconds} detik.`
                      : 'Rotasi otomatis slide sedang nonaktif.'}
              </p>
            </div>
          </section>

          <hr className="border-[#F8F4EC]/12" />

          {/* Section 2: Music & Sound */}
          <section className="space-y-4">
            <h3 className="text-sm font-semibold tracking-[0.02em] text-[#E5C87B]">
              Musik Latar &amp; Suara
            </h3>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={onToggleMusic}
                  aria-pressed={isMusicPlaying || isMusicArmed}
                  className={`flex min-h-[42px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-sm border px-4 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-[#E5C87B] ${
                    isMusicPlaying || isMusicArmed
                      ? 'border-[#E5C87B] bg-[#D4AF37]/20 text-[#F8F4EC]'
                      : 'border-[#F8F4EC]/25 bg-transparent text-[#F8F4EC] hover:border-[#E5C87B]/60'
                  }`}
                >
                  {isMusicPlaying ? (
                    <>
                      <Volume2 className="h-4 w-4 text-[#E5C87B]" />
                      <span>Matikan Musik</span>
                    </>
                  ) : isMusicArmed ? (
                    <>
                      <Volume2 className="h-4 w-4 text-[#E5C87B]" />
                      <span>Siaga 10 Detik (Aktif)</span>
                    </>
                  ) : musicButtonMode === 'arm-standby' ? (
                    <>
                      <VolumeX className="h-4 w-4" />
                      <span>Siagakan untuk 10 Detik</span>
                    </>
                  ) : (
                    <>
                      <VolumeX className="h-4 w-4" />
                      <span>Putar Musik</span>
                    </>
                  )}
                </button>
              </div>
              {!isMusicPlaying && (musicButtonMode === 'arm-standby' || musicButtonMode === 'cancel-standby') && (
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] leading-snug text-[#E5DFD2]/80">
                    {isMusicArmed
                      ? 'Standby aktif — musik akan otomatis berputar dari detik ke-2 (0:02) saat 10 detik terakhir.'
                      : 'Klik untuk standby agar musik otomatis menyala di 10 detik terakhir.'}
                  </p>
                  <button
                    type="button"
                    onClick={onPreviewMusicNow}
                    className="shrink-0 cursor-pointer rounded-sm border border-[#F8F4EC]/20 px-2.5 py-1.5 text-[11px] font-medium text-[#E5C87B] transition-colors hover:border-[#E5C87B] hover:bg-[#E5C87B]/10"
                  >
                    Uji Suara
                  </button>
                </div>
              )}
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-[#E5DFD2]">
                <label htmlFor="volume-slider">Volume Utama</label>
                <span className="tabular-nums-lining">{Math.round(settings.volume * 100)}%</span>
              </div>
              <input
                id="volume-slider"
                type="range"
                min={0}
                max={100}
                step={1}
                value={Math.round(settings.volume * 100)}
                onChange={(e) => onUpdate({ volume: Number(e.target.value) / 100 })}
                className="champagne-slider w-full"
              />
            </div>

            <div className="space-y-2">
              <span className="block text-xs text-[#E5DFD2]">Pilihan Musik</span>
              <div className="grid grid-cols-3 gap-2">
                {MUSIC_TRACK_OPTIONS.map((track) => {
                  const active = settings.musicMood === track.id;
                  return (
                    <button
                      key={track.id}
                      type="button"
                      onClick={() => {
                        onClearYoutubeError();
                        onUpdate({ musicMood: track.id as MusicMoodId });
                      }}
                      className={`min-h-[40px] cursor-pointer rounded-sm border px-2 py-2 text-[11px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-[#E5C87B] sm:text-xs ${
                        active
                          ? 'border-[#E5C87B] bg-[#D4AF37]/15 text-[#F8F4EC]'
                          : 'border-[#F8F4EC]/15 text-[#C7C2B6] hover:border-[#F8F4EC]/35 hover:text-[#F8F4EC]'
                      }`}
                    >
                      {track.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {settings.musicMood === 'youtube' && (() => {
              const parsed = parseYouTubeVideo(settings.youtubeUrl);
              return (
                <div className="space-y-2 rounded-sm border border-[#F8F4EC]/12 bg-[#050811]/55 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor="youtube-url-input" className="text-xs font-medium text-[#E5DFD2]">
                      Tautan YouTube (Putar 1×, Mulai 0:02)
                    </label>
                    {settings.youtubeUrl !== DEFAULT_YOUTUBE_URL && (
                      <button
                        type="button"
                        onClick={() => {
                          onClearYoutubeError();
                          onUpdate({ youtubeUrl: DEFAULT_YOUTUBE_URL });
                        }}
                        className="cursor-pointer text-[11px] text-[#E5C87B] hover:underline"
                      >
                        Reset default
                      </button>
                    )}
                  </div>
                  <input
                    id="youtube-url-input"
                    type="url"
                    value={settings.youtubeUrl}
                    onChange={(e) => {
                      onClearYoutubeError();
                      onUpdate({ youtubeUrl: e.target.value });
                    }}
                    placeholder={DEFAULT_YOUTUBE_URL}
                    className="min-h-[38px] w-full rounded-sm border border-[#F8F4EC]/20 bg-[#050811]/85 px-2.5 py-1.5 text-xs text-[#F8F4EC] placeholder:text-[#C7C2B6]/50 focus:border-[#E5C87B] focus:outline-none"
                  />
                  {parsed ? (
                    <p className="text-[11px] leading-relaxed text-[#E5DFD2]/80">
                      ID aktif: <span className="font-medium text-[#F8F4EC]">{parsed.videoId}</span>
                      {parsed.videoId === 'ohMO-rZXies' ? ` · ${DEFAULT_YOUTUBE_TITLE}` : ''}
                      {parsed.hadRadioOrPlaylist ? ' (parameter playlist/radio dilepas otomatis agar hanya memutar 1 lagu sekali).' : ''}
                    </p>
                  ) : (
                    <p className="text-[11px] text-red-300">
                      Tautan YouTube tidak valid. Masukkan URL youtube.com/watch?v=... atau youtu.be/...
                    </p>
                  )}
                  {youtubeError && (
                    <p className="text-[11px] leading-relaxed text-red-300">
                      {youtubeError}
                    </p>
                  )}
                  <p className="text-[11px] leading-relaxed text-[#C7C2B6]/80">
                    Catatan acara: klik halaman sekali sebelum 23:59 agar browser mengizinkan putar otomatis di 10 detik terakhir. YouTube butuh internet dan bisa menampilkan iklan; gunakan <span className="text-[#F8F4EC]">Gala Klasik</span> atau <span className="text-[#F8F4EC]">Unggah Lagu Sendiri</span> (MP3) untuk cadangan offline.
                  </p>
                </div>
              );
            })()}

            <input
              ref={audioInputRef}
              type="file"
              accept="audio/*"
              className="hidden"
              onChange={handleAudioFile}
            />
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => audioInputRef.current?.click()}
                  className="flex min-h-[40px] cursor-pointer items-center gap-2 rounded-sm border border-[#F8F4EC]/25 px-3.5 py-2 text-xs font-medium text-[#F8F4EC] transition-colors hover:border-[#E5C87B] hover:bg-[#E5C87B]/10 focus-visible:outline-2 focus-visible:outline-[#E5C87B]"
                >
                  <Music className="h-3.5 w-3.5" />
                  <span>Unggah Lagu Sendiri</span>
                </button>
                {customAudioName && (
                  <button
                    type="button"
                    onClick={onClearCustomAudio}
                    className="flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-sm border border-[#F8F4EC]/15 px-3 py-2 text-xs font-medium text-[#E5DFD2] hover:border-red-400/50 hover:text-red-200 focus-visible:outline-2 focus-visible:outline-[#E5C87B]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Hapus</span>
                  </button>
                )}
              </div>
              {customAudioName && (
                <p className="truncate text-xs text-[#E5C87B]">
                  Lagu aktif: {customAudioName}
                </p>
              )}
            </div>

            <label className="flex min-h-[40px] cursor-pointer items-center justify-between gap-3 text-sm text-[#E5DFD2]">
              <span>Putar musik otomatis saat 10 detik terakhir</span>
              <input
                type="checkbox"
                checked={settings.autoStartMusicOnFinalTen}
                onChange={(e) => onUpdate({ autoStartMusicOnFinalTen: e.target.checked })}
                className="h-4 w-4 accent-[#D4AF37]"
              />
            </label>

            <label className="flex min-h-[40px] cursor-pointer items-center justify-between gap-3 text-sm text-[#E5DFD2]">
              <span>Suara letusan kembang api</span>
              <input
                type="checkbox"
                checked={settings.fireworkSfx}
                onChange={(e) => onUpdate({ fireworkSfx: e.target.checked })}
                className="h-4 w-4 accent-[#D4AF37]"
              />
            </label>
          </section>

          <hr className="border-[#F8F4EC]/12" />

          {/* Section 3: Fireworks */}
          <section className="space-y-4">
            <h3 className="text-sm font-semibold tracking-[0.02em] text-[#E5C87B]">
              Kembang Api
            </h3>

            <div className="space-y-2">
              <span className="block text-xs text-[#E5DFD2]">Intensitas Kembang Api</span>
              <div className="grid grid-cols-3 gap-2">
                {INTENSITY_OPTIONS.map((opt) => {
                  const active = settings.fireworkIntensity === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onUpdate({ fireworkIntensity: opt.id })}
                      className={`min-h-[40px] cursor-pointer rounded-sm border px-3 py-2 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-[#E5C87B] ${
                        active
                          ? 'border-[#E5C87B] bg-[#D4AF37]/15 text-[#F8F4EC]'
                          : 'border-[#F8F4EC]/15 text-[#C7C2B6] hover:border-[#F8F4EC]/35 hover:text-[#F8F4EC]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          <hr className="border-[#F8F4EC]/12" />

          {/* Section 4: Event Identity & Timezone */}
          <section className="space-y-4">
            <h3 className="text-sm font-semibold tracking-[0.02em] text-[#E5C87B]">
              Identitas Acara &amp; Zona Waktu
            </h3>

            <div className="space-y-1.5">
              <label htmlFor="hotel-name-input" className="block text-xs text-[#E5DFD2]">
                Nama Hotel
              </label>
              <input
                id="hotel-name-input"
                type="text"
                value={settings.hotelName}
                onChange={(e) => onUpdate({ hotelName: e.target.value })}
                placeholder="Hotel Ciputra Jakarta"
                className="min-h-[40px] w-full rounded-sm border border-[#F8F4EC]/20 bg-[#050811]/70 px-3 py-2 text-sm text-[#F8F4EC] placeholder:text-[#C7C2B6]/50 focus:border-[#E5C87B] focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="headline-input" className="block text-xs text-[#E5DFD2]">
                Judul Hitungan Mundur
              </label>
              <input
                id="headline-input"
                type="text"
                value={settings.headline}
                onChange={(e) => onUpdate({ headline: e.target.value })}
                placeholder="Menuju Tahun Baru"
                className="min-h-[40px] w-full rounded-sm border border-[#F8F4EC]/20 bg-[#050811]/70 px-3 py-2 text-sm text-[#F8F4EC] placeholder:text-[#C7C2B6]/50 focus:border-[#E5C87B] focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="celebration-title-input" className="block text-xs text-[#E5DFD2]">
                Judul Saat 00:00 (Perayaan)
              </label>
              <input
                id="celebration-title-input"
                type="text"
                value={settings.celebrationTitle}
                onChange={(e) => onUpdate({ celebrationTitle: e.target.value })}
                placeholder="Happy New Year"
                className="min-h-[40px] w-full rounded-sm border border-[#F8F4EC]/20 bg-[#050811]/70 px-3 py-2 text-sm text-[#F8F4EC] placeholder:text-[#C7C2B6]/50 focus:border-[#E5C87B] focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="timezone-select" className="block text-xs text-[#E5DFD2]">
                Zona Waktu
              </label>
              <select
                id="timezone-select"
                value={settings.timezone}
                onChange={(e) => onUpdate({ timezone: e.target.value as TimezoneId })}
                className="min-h-[40px] w-full cursor-pointer rounded-sm border border-[#F8F4EC]/20 bg-[#050811]/90 px-3 py-2 text-sm text-[#F8F4EC] focus:border-[#E5C87B] focus:outline-none"
              >
                {TIMEZONE_OPTIONS.map((tz) => (
                  <option key={tz.id} value={tz.id}>
                    {tz.label}
                  </option>
                ))}
              </select>
            </div>
          </section>
        </div>

        <div className="border-t border-[#F8F4EC]/12 px-6 py-4">
          <button
            type="button"
            onClick={onReset}
            className="flex min-h-[40px] w-full cursor-pointer items-center justify-center gap-2 rounded-sm border border-[#F8F4EC]/20 px-4 py-2 text-xs font-medium text-[#E5DFD2] transition-colors hover:border-[#F8F4EC]/40 hover:text-[#F8F4EC] focus-visible:outline-2 focus-visible:outline-[#E5C87B]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Atur Ulang ke Pengaturan Awal</span>
          </button>
        </div>
      </aside>
    </div>
  );
}
