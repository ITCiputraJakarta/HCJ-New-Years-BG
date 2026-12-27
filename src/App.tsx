import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Maximize2,
  Minimize2,
  SlidersHorizontal,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { CountdownDisplay } from './components/CountdownDisplay';
import { FireworksCanvas, type FireworksCanvasHandle } from './components/FireworksCanvas';
import { SettingsDrawer } from './components/SettingsDrawer';
import {
  DEFAULT_SETTINGS,
  HOTEL_PHOTO_PRESETS,
  type CountdownSettings,
} from './data/presets';
import { GalaAudioEngine } from './utils/audioEngine';
import {
  computeCountdown,
  computeTestTargetMs,
  getNextNewYearTarget,
} from './utils/countdown';
import { loadSettings, resetSettingsStorage, saveSettings } from './utils/storage';

export default function App() {
  const [settings, setSettings] = useState<CountdownSettings>(() => {
    const loaded = loadSettings();
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('preview') === '1') {
        return { ...loaded, previewCelebration: true };
      }
    }
    return loaded;
  });

  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [testTargetMs, setTestTargetMs] = useState<number | null>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const testSec = Number(params.get('test'));
      if (!Number.isNaN(testSec) && testSec > 0 && testSec <= 60) {
        return computeTestTargetMs(Date.now(), testSec);
      }
    }
    return null;
  });
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isMusicPlaying, setIsMusicPlaying] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [customAudioName, setCustomAudioName] = useState<string | null>(null);
  const [failedImageIds, setFailedImageIds] = useState<Record<string, boolean>>({});
  const [photoNotice, setPhotoNotice] = useState<string | null>(null);

  const fireworksRef = useRef<FireworksCanvasHandle | null>(null);
  const audioRef = useRef<GalaAudioEngine | null>(null);

  // Initialize audio engine once
  useEffect(() => {
    const engine = new GalaAudioEngine();
    engine.setVolume(settings.volume);
    engine.setSfxEnabled(settings.fireworkSfx);
    engine.setMood(settings.musicMood);
    audioRef.current = engine;

    return () => {
      engine.dispose();
      audioRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync audio parameters when settings change
  useEffect(() => {
    audioRef.current?.setVolume(settings.volume);
  }, [settings.volume]);

  useEffect(() => {
    audioRef.current?.setSfxEnabled(settings.fireworkSfx);
  }, [settings.fireworkSfx]);

  useEffect(() => {
    audioRef.current?.setMood(settings.musicMood);
  }, [settings.musicMood]);

  // Persist user preferences to localStorage
  useEffect(() => {
    const { persistedCustomPhoto } = saveSettings(settings);
    if (settings.customPhotoDataUrl && !persistedCustomPhoto) {
      setPhotoNotice(
        'Foto aktif untuk sesi ini. Ukuran foto terlalu besar untuk disimpan otomatis di peramban.'
      );
    }
  }, [settings]);

  // Live clock tick aligned cleanly every 250ms for crisp second transitions
  useEffect(() => {
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 250);
    return () => window.clearInterval(id);
  }, []);

  // Optional auto-cycling through hotel preset photos
  useEffect(() => {
    if (!settings.autoCyclePhotos || settings.customPhotoDataUrl) return;
    const timer = window.setInterval(() => {
      setSettings((prev) => {
        if (prev.customPhotoDataUrl) return prev;
        const currentIndex = HOTEL_PHOTO_PRESETS.findIndex((p) => p.id === prev.photoId);
        const nextIndex = (currentIndex + 1) % HOTEL_PHOTO_PRESETS.length;
        return { ...prev, photoId: HOTEL_PHOTO_PRESETS[nextIndex].id };
      });
    }, 25_000);
    return () => window.clearInterval(timer);
  }, [settings.autoCyclePhotos, settings.customPhotoDataUrl]);

  // Track browser fullscreen state
  useEffect(() => {
    const onFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', onFullscreenChange);
  }, []);

  const target = useMemo(
    () => getNextNewYearTarget(nowMs, settings.timezone),
    [nowMs, settings.timezone]
  );

  const activeTargetMs = testTargetMs ?? target.targetMs;

  const snapshot = useMemo(
    () => computeCountdown(nowMs, activeTargetMs),
    [nowMs, activeTargetMs]
  );

  const isCelebration = settings.previewCelebration || snapshot.isComplete;
  const isTestActive = testTargetMs !== null || settings.previewCelebration;
  const prevCelebrationRef = useRef(isCelebration);

  useEffect(() => {
    if (isCelebration && !prevCelebrationRef.current) {
      audioRef.current?.playCelebrationFanfare();
    }
    prevCelebrationRef.current = isCelebration;
  }, [isCelebration]);

  const activePreset = useMemo(
    () => HOTEL_PHOTO_PRESETS.find((p) => p.id === settings.photoId) ?? HOTEL_PHOTO_PRESETS[0],
    [settings.photoId]
  );

  const activePhotoSrc = settings.customPhotoDataUrl ?? activePreset.src;
  const isCustomPhoto = Boolean(settings.customPhotoDataUrl);
  const photoFailed = !isCustomPhoto && Boolean(failedImageIds[activePreset.id]);

  const handleUpdateSettings = useCallback((partial: Partial<CountdownSettings>) => {
    setSettings((prev) => ({ ...prev, ...partial }));
  }, []);

  const handleToggleMusic = useCallback(() => {
    const engine = audioRef.current;
    if (!engine) return;
    const playing = engine.toggle();
    setIsMusicPlaying(playing);
  }, []);

  const handleToggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Fullscreen API can be restricted in sandboxed iframes; degrade silently
    }
  }, []);

  const handleFireworkBurst = useCallback((strength: number) => {
    audioRef.current?.playFireworkBurst(strength);
  }, []);

  const handleLaunchSalvo = useCallback(() => {
    fireworksRef.current?.launchSalvo(isCelebration ? 6 : 4);
  }, [isCelebration]);

  const handleStartTestCountdown = useCallback(() => {
    const freshNow = Date.now();
    setNowMs(freshNow);
    setSettings((prev) => ({ ...prev, previewCelebration: false }));
    setTestTargetMs(computeTestTargetMs(freshNow, 10));
    setIsSettingsOpen(false);
  }, []);

  const handlePreviewCelebration = useCallback(() => {
    setTestTargetMs(null);
    setSettings((prev) => ({ ...prev, previewCelebration: true }));
    setIsSettingsOpen(false);
  }, []);

  const handleTestFireworksSalvo = useCallback(() => {
    setIsSettingsOpen(false);
    fireworksRef.current?.launchSalvo(6);
  }, []);

  const handleExitPreview = useCallback(() => {
    setTestTargetMs(null);
    setSettings((prev) => ({ ...prev, previewCelebration: false }));
  }, []);

  const handleStageClick = useCallback(
    (event: React.MouseEvent<HTMLElement>) => {
      if (isSettingsOpen) return;
      const targetEl = event.target as HTMLElement;
      if (targetEl.closest('button, a, input, select, aside')) return;
      fireworksRef.current?.launchAt(event.clientX, event.clientY);
      if (isCelebration) {
        const mirrorX = Math.max(80, Math.min(window.innerWidth - 80, window.innerWidth - event.clientX));
        fireworksRef.current?.launchAt(mirrorX, Math.max(90, event.clientY - 40));
      }
    },
    [isCelebration, isSettingsOpen]
  );

  const handleUploadPhoto = useCallback((file: File) => {
    if (!file.type.startsWith('image/')) {
      setPhotoNotice('Silakan pilih berkas gambar (JPG, PNG, atau WebP).');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPhotoNotice(null);
        setSettings((prev) => ({ ...prev, customPhotoDataUrl: reader.result as string }));
      }
    };
    reader.onerror = () => {
      setPhotoNotice('Gagal memuat foto. Silakan coba gambar lain.');
    };
    reader.readAsDataURL(file);
  }, []);

  const handleClearCustomPhoto = useCallback(() => {
    setPhotoNotice(null);
    setSettings((prev) => ({ ...prev, customPhotoDataUrl: null }));
  }, []);

  const handleUploadAudio = useCallback((file: File) => {
    const engine = audioRef.current;
    if (!engine) return;
    const name = engine.setCustomTrack(file);
    if (name) {
      setCustomAudioName(name);
      setSettings((prev) => ({ ...prev, musicMood: 'custom' }));
      if (!engine.getIsPlaying()) {
        engine.play();
        setIsMusicPlaying(true);
      }
    }
  }, []);

  const handleClearCustomAudio = useCallback(() => {
    const engine = audioRef.current;
    if (!engine) return;
    engine.setCustomTrack(null);
    setCustomAudioName(null);
    setSettings((prev) => ({ ...prev, musicMood: 'gala' }));
  }, []);

  const handleReset = useCallback(() => {
    resetSettingsStorage();
    audioRef.current?.setCustomTrack(null);
    setCustomAudioName(null);
    setPhotoNotice(null);
    setSettings(DEFAULT_SETTINGS);
  }, []);

  // Convenient keyboard shortcuts for event operators (M: Music, F: Fullscreen, Space: Fireworks)
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const targetTag = (event.target as HTMLElement | null)?.tagName;
      if (targetTag === 'INPUT' || targetTag === 'TEXTAREA' || targetTag === 'SELECT') return;
      if (isSettingsOpen) return;

      const key = event.key.toLowerCase();
      if (key === 'm') {
        event.preventDefault();
        handleToggleMusic();
      } else if (key === 'f') {
        event.preventDefault();
        void handleToggleFullscreen();
      } else if (event.code === 'Space') {
        event.preventDefault();
        fireworksRef.current?.launchSalvo(3);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleToggleFullscreen, handleToggleMusic, isSettingsOpen]);

  return (
    <div
      className="relative flex h-dvh w-screen flex-col overflow-hidden bg-[#050811] text-[#F8F4EC]"
      data-state={isCelebration ? 'celebration' : 'countdown'}
      onClick={handleStageClick}
    >
      {/* Background Hotel Photography with Zero-Broken-Image fallback */}
      <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden bg-gradient-to-b from-[#040711] via-[#0B1328] to-[#050811]">
        {!photoFailed && (
          <img
            key={activePhotoSrc}
            src={activePhotoSrc}
            alt={isCustomPhoto ? settings.hotelName : `${settings.hotelName} — ${activePreset.label}`}
            referrerPolicy="no-referrer"
            onError={() => {
              if (!isCustomPhoto) {
                setFailedImageIds((prev) => ({ ...prev, [activePreset.id]: true }));
              }
            }}
            style={{ objectPosition: isCustomPhoto ? 'center center' : activePreset.position }}
            className="animate-slow-zoom h-full w-full object-cover opacity-90 transition-opacity duration-700"
          />
        )}

        {/* Measured architectural scrim for WCAG AA+ readability over illuminated photography */}
        <div
          aria-hidden="true"
          className="absolute inset-0 transition-opacity duration-700"
          style={{
            opacity: isCelebration ? 0.35 : 1,
            background:
              'linear-gradient(180deg, rgba(5,8,17,0.72) 0%, rgba(5,8,17,0.44) 36%, rgba(5,8,17,0.52) 64%, rgba(5,8,17,0.82) 100%)',
          }}
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 transition-opacity duration-700"
          style={{
            opacity: isCelebration ? 0 : 1,
            background:
              'radial-gradient(ellipse 72% 56% at 50% 44%, rgba(5,8,17,0.48) 0%, rgba(5,8,17,0.08) 72%, rgba(5,8,17,0.55) 100%)',
          }}
        />

        {/* Distinct warm champagne-obsidian midnight gala atmosphere exclusively for celebration */}
        <div
          aria-hidden="true"
          className="absolute inset-0 transition-opacity duration-1000"
          style={{
            opacity: isCelebration ? 1 : 0,
            background:
              'radial-gradient(ellipse 84% 66% at 50% 42%, rgba(212,175,55,0.22) 0%, rgba(16,12,8,0.68) 54%, rgba(5,6,12,0.92) 100%)',
          }}
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 transition-opacity duration-1000"
          style={{
            opacity: isCelebration ? 1 : 0,
            background:
              'linear-gradient(180deg, rgba(12,9,6,0.72) 0%, rgba(22,16,8,0.28) 45%, rgba(8,6,4,0.84) 100%)',
          }}
        />
      </div>

      {/* Interactive Fireworks Layer */}
      <FireworksCanvas
        ref={fireworksRef}
        intensity={settings.fireworkIntensity}
        isCelebration={isCelebration}
        isFinalTen={snapshot.phase === 'final-ten'}
        onBurst={handleFireworkBurst}
      />

      {/* Minimal Top Bar */}
      <header className="relative z-30 flex items-center justify-between gap-4 px-5 py-4 sm:px-8 sm:py-5">
        <span className="font-display whitespace-nowrap shrink-0 text-xl font-medium tracking-[0.04em] text-[#F8F4EC] sm:text-2xl">
          {settings.hotelName || 'Hotel Ciputra'}
        </span>

        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <button
            type="button"
            onClick={handleToggleMusic}
            aria-pressed={isMusicPlaying}
            aria-label={isMusicPlaying ? 'Matikan musik latar' : 'Putar musik latar'}
            title={isMusicPlaying ? 'Matikan musik latar (M)' : 'Putar musik latar (M)'}
            data-music-playing={isMusicPlaying ? 'true' : 'false'}
            className={`flex min-h-[44px] cursor-pointer items-center gap-2 whitespace-nowrap shrink-0 rounded-sm border px-3.5 py-2 text-xs font-medium transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E5C87B] sm:min-h-[40px] sm:px-4 sm:text-sm ${
              isMusicPlaying
                ? 'border-[#E5C87B]/75 bg-[#D4AF37]/20 text-[#F8F4EC]'
                : 'border-[#F8F4EC]/25 bg-[#050811]/55 text-[#F8F4EC] hover:border-[#E5C87B]/60'
            }`}
          >
            {isMusicPlaying ? (
              <Volume2 className="h-4 w-4 text-[#E5C87B]" />
            ) : (
              <VolumeX className="h-4 w-4" />
            )}
            <span className="hidden sm:inline">
              {isMusicPlaying ? 'Matikan Musik' : 'Putar Musik'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => void handleToggleFullscreen()}
            aria-label={isFullscreen ? 'Keluar layar penuh' : 'Aktifkan layar penuh'}
            title={isFullscreen ? 'Keluar layar penuh (F)' : 'Layar penuh (F)'}
            className="flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center whitespace-nowrap shrink-0 rounded-sm border border-[#F8F4EC]/25 bg-[#050811]/55 text-[#F8F4EC] transition-colors duration-200 hover:border-[#E5C87B]/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E5C87B] sm:min-h-[40px] sm:min-w-[40px]"
          >
            {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={() => setIsSettingsOpen(true)}
            aria-label="Buka pengaturan"
            className="flex min-h-[44px] cursor-pointer items-center gap-2 whitespace-nowrap shrink-0 rounded-sm border border-[#F8F4EC]/25 bg-[#050811]/55 px-3 py-2 text-xs font-medium text-[#F8F4EC] transition-colors duration-200 hover:border-[#E5C87B]/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E5C87B] sm:min-h-[40px] sm:px-3.5 sm:text-sm"
          >
            <SlidersHorizontal className="h-4 w-4" />
            <span className="hidden sm:inline">Pengaturan</span>
          </button>
        </div>
      </header>

      {/* Main Focal Stage */}
      <main className="relative z-20 flex flex-1 flex-col items-center justify-center pb-6 sm:pb-10">
        <CountdownDisplay
          headline={settings.headline}
          targetYear={target.targetYear}
          zoneShortLabel={target.shortLabel}
          celebrationTitle={settings.celebrationTitle}
          celebrationSubtitle={settings.celebrationSubtitle}
          snapshot={snapshot}
          isCelebration={isCelebration}
          isPreviewMode={isTestActive}
          isTestMode={testTargetMs !== null}
          onExitPreview={handleExitPreview}
          onLaunchFinale={handleLaunchSalvo}
        />
      </main>

      {/* Restrained Bottom Controls */}
      <footer className="relative z-30 flex flex-col-reverse items-center justify-between gap-3 px-5 pb-5 pt-2 sm:flex-row sm:px-8 sm:py-5">
        <nav
          aria-label="Pilih foto hotel"
          className="flex min-w-0 items-center justify-center gap-4 overflow-x-auto sm:justify-start sm:gap-6"
        >
          {HOTEL_PHOTO_PRESETS.map((preset) => {
            const active = !isCustomPhoto && settings.photoId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => handleUpdateSettings({ photoId: preset.id, customPhotoDataUrl: null })}
                aria-pressed={active}
                className={`min-h-[40px] cursor-pointer whitespace-nowrap shrink-0 border-b pb-1 text-xs font-medium transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#E5C87B] sm:text-sm ${
                  active
                    ? 'border-[#E5C87B] text-[#F8F4EC]'
                    : 'border-transparent text-[#E5DFD2]/85 hover:text-[#F8F4EC]'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
          {isCustomPhoto && (
            <span className="whitespace-nowrap shrink-0 border-b border-[#E5C87B] pb-1 text-xs font-medium text-[#F8F4EC] sm:text-sm">
              Foto Sendiri
            </span>
          )}
        </nav>

        <div className="flex items-center gap-4 shrink-0">
          <span className="hidden text-xs text-[#E5DFD2]/85 lg:inline whitespace-nowrap">
            Ketuk layar untuk kembang api
          </span>
          {!isCelebration && (
            <button
              type="button"
              onClick={handleLaunchSalvo}
              className="flex min-h-[40px] cursor-pointer items-center gap-2 whitespace-nowrap shrink-0 rounded-sm border border-[#E5C87B]/55 bg-[#050811]/65 px-4 py-2 text-xs font-medium text-[#F8F4EC] transition-colors duration-200 hover:border-[#E5C87B] hover:bg-[#D4AF37]/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E5C87B] sm:text-sm"
            >
              <Sparkles className="h-4 w-4 text-[#E5C87B]" />
              <span>Kembang Api</span>
            </button>
          )}
        </div>
      </footer>

      {/* Customization Drawer */}
      <SettingsDrawer
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        settings={settings}
        onUpdate={handleUpdateSettings}
        onReset={handleReset}
        isMusicPlaying={isMusicPlaying}
        onToggleMusic={handleToggleMusic}
        customAudioName={customAudioName}
        onUploadPhoto={handleUploadPhoto}
        onClearCustomPhoto={handleClearCustomPhoto}
        onUploadAudio={handleUploadAudio}
        onClearCustomAudio={handleClearCustomAudio}
        photoNotice={photoNotice}
        isTestActive={isTestActive}
        onStartTestCountdown={handleStartTestCountdown}
        onPreviewCelebration={handlePreviewCelebration}
        onExitTestMode={handleExitPreview}
        onTestFireworksSalvo={handleTestFireworksSalvo}
      />
    </div>
  );
}
