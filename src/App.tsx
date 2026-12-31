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
import { PresentView } from './components/PresentView';
import { PromoSlideOverlay } from './components/PromoSlideOverlay';
import { SettingsDrawer } from './components/SettingsDrawer';
import { YouTubeAudioPlayer, preloadYouTubeIframeApi } from './components/YouTubeAudioPlayer';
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
import { compressImageFile } from './utils/imageCompress';
import {
  buildPresentSnapshot,
  createPresentTransport,
  isPresentModeUrl,
  type PresentStateSnapshot,
  type PresentTransport,
} from './utils/presentSync';
import { parseYouTubeVideo } from './utils/youtube';
import {
  resolveMusicButtonMode,
  shouldAutoStartMusicOnFinalTen,
} from './utils/musicTrigger';
import {
  PROMO_SLIDE_DURATION_MS,
  computePromoSlideState,
} from './utils/promoSlide';

export default function App() {
  const isPresentMode =
    typeof window !== 'undefined' && isPresentModeUrl(window.location.search);

  if (isPresentMode) {
    return <PresentView />;
  }
  return <OperatorApp />;
}

function OperatorApp() {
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
  const [isMusicArmed, setIsMusicArmed] = useState(false);
  const [musicRestartNonce, setMusicRestartNonce] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [customAudioName, setCustomAudioName] = useState<string | null>(null);
  const [failedImageIds, setFailedImageIds] = useState<Record<string, boolean>>({});
  const [photoNotice, setPhotoNotice] = useState<string | null>(null);
  const [isTvConnected, setIsTvConnected] = useState(false);
  const [autoSyncToTv, setAutoSyncToTv] = useState(false);
  const [lastPushNotice, setLastPushNotice] = useState<string | null>(null);
  const [youtubeError, setYoutubeError] = useState<string | null>(null);
  const [promoAnchorMs, setPromoAnchorMs] = useState<number>(() => Date.now());
  const [promoManualUntilMs, setPromoManualUntilMs] = useState<number | null>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('slide') === '1') {
        return Date.now() + PROMO_SLIDE_DURATION_MS;
      }
    }
    return null;
  });

  const fireworksRef = useRef<FireworksCanvasHandle | null>(null);
  const audioRef = useRef<GalaAudioEngine | null>(null);
  const transportRef = useRef<PresentTransport | null>(null);
  const syncSeqRef = useRef(0);
  const lastTvAliveRef = useRef(0);
  const publishedSnapshotRef = useRef<PresentStateSnapshot | null>(null);
  const pushNoticeTimerRef = useRef<number | null>(null);
  const hasAutoStartedForTargetRef = useRef<number | null>(null);

  // Initialize audio engine once
  useEffect(() => {
    const engine = new GalaAudioEngine();
    engine.setVolume(settings.volume);
    engine.setSfxEnabled(settings.fireworkSfx);
    engine.setMood(settings.musicMood);
    engine.setOnEnded(() => {
      setIsMusicPlaying(false);
    });
    audioRef.current = engine;

    return () => {
      engine.setOnEnded(null);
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
    const { persistedOverrides } = saveSettings(settings);
    const hasOverrides = Object.keys(settings.photoOverrides).length > 0;
    if (hasOverrides && !persistedOverrides) {
      setPhotoNotice(
        'Foto pengganti aktif untuk sesi ini. Kapasitas penyimpanan peramban penuh untuk menyimpan seluruh foto.'
      );
    }
  }, [settings]);

  // Dual-screen BroadcastChannel transport for TV Present tab (?mode=present)
  useEffect(() => {
    const transport = createPresentTransport((msg) => {
      if (msg.type === 'TV_ALIVE') {
        lastTvAliveRef.current = Date.now();
        setIsTvConnected(true);
      } else if (msg.type === 'TV_BYE') {
        lastTvAliveRef.current = 0;
        setIsTvConnected(false);
      } else if (msg.type === 'REQUEST_SYNC') {
        lastTvAliveRef.current = Date.now();
        setIsTvConnected(true);
        const snapshotToSend = publishedSnapshotRef.current;
        if (snapshotToSend) {
          transport.post({ type: 'SYNC_STATE', payload: snapshotToSend });
        }
      }
    });
    transportRef.current = transport;

    const statusTimer = window.setInterval(() => {
      if (lastTvAliveRef.current > 0 && Date.now() - lastTvAliveRef.current > 4500) {
        lastTvAliveRef.current = 0;
        setIsTvConnected(false);
      }
    }, 1000);

    return () => {
      window.clearInterval(statusTimer);
      if (pushNoticeTimerRef.current !== null) {
        window.clearTimeout(pushNoticeTimerRef.current);
      }
      transport.close();
      transportRef.current = null;
    };
  }, []);

  const showPushFeedback = useCallback((message: string) => {
    setLastPushNotice(message);
    if (pushNoticeTimerRef.current !== null) {
      window.clearTimeout(pushNoticeTimerRef.current);
    }
    pushNoticeTimerRef.current = window.setTimeout(() => {
      setLastPushNotice(null);
    }, 2800);
  }, []);

  const pushCurrentStateToTv = useCallback(() => {
    syncSeqRef.current += 1;
    const payload = buildPresentSnapshot(
      settings,
      testTargetMs,
      syncSeqRef.current,
      Date.now(),
      { anchorMs: promoAnchorMs, manualUntilMs: promoManualUntilMs }
    );
    publishedSnapshotRef.current = payload;
    transportRef.current?.post({ type: 'SYNC_STATE', payload });
    showPushFeedback(
      isTvConnected
        ? 'Tampilan berhasil dikirim ke layar TV.'
        : 'Tampilan disimpan. Buka Tab Present (TV) untuk menampilkannya.'
    );
  }, [settings, testTargetMs, isTvConnected, showPushFeedback, promoAnchorMs, promoManualUntilMs]);

  const handleFireSalvoOnTv = useCallback(() => {
    if (!isTvConnected) {
      showPushFeedback('Belum ada tab TV yang terhubung.');
      return;
    }
    transportRef.current?.post({ type: 'FIRE_SALVO', count: 6, sentAt: Date.now() });
    showPushFeedback('Kembang api ditembakkan di layar TV.');
  }, [isTvConnected, showPushFeedback]);

  // Seed initial live snapshot once (without test states) so a newly opened TV tab always starts clean
  useEffect(() => {
    if (!publishedSnapshotRef.current) {
      syncSeqRef.current += 1;
      const initial = buildPresentSnapshot(
        { ...settings, previewCelebration: false },
        null,
        syncSeqRef.current,
        Date.now(),
        { anchorMs: promoAnchorMs, manualUntilMs: null }
      );
      publishedSnapshotRef.current = initial;
      transportRef.current?.post({ type: 'SYNC_STATE', payload: initial });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Automatically broadcast operator changes only when autoSyncToTv is enabled
  useEffect(() => {
    if (!autoSyncToTv) return;
    syncSeqRef.current += 1;
    const payload = buildPresentSnapshot(
      settings,
      testTargetMs,
      syncSeqRef.current,
      Date.now(),
      { anchorMs: promoAnchorMs, manualUntilMs: promoManualUntilMs }
    );
    publishedSnapshotRef.current = payload;
    transportRef.current?.post({ type: 'SYNC_STATE', payload });
  }, [autoSyncToTv, settings, testTargetMs, promoAnchorMs, promoManualUntilMs]);

  // Live clock tick every 100ms for crisp second transitions at 10..01 -> 00:00:00
  useEffect(() => {
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 100);
    return () => window.clearInterval(id);
  }, []);

  // Optional auto-cycling through all 3 hotel photo slots (including replaced photos)
  useEffect(() => {
    if (!settings.autoCyclePhotos) return;
    const timer = window.setInterval(() => {
      setSettings((prev) => {
        const currentIndex = HOTEL_PHOTO_PRESETS.findIndex((p) => p.id === prev.photoId);
        const nextIndex = (currentIndex + 1) % HOTEL_PHOTO_PRESETS.length;
        return { ...prev, photoId: HOTEL_PHOTO_PRESETS[nextIndex].id };
      });
    }, 25_000);
    return () => window.clearInterval(timer);
  }, [settings.autoCyclePhotos]);

  // Track browser fullscreen state
  useEffect(() => {
    const onFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', onFullscreenChange);
  }, []);

  // Lock the live target on mount (and whenever timezone changes) so crossing
  // 2027-01-01 00:00:00 WIB enters and STAYS on the Happy New Year 2027 screen
  // instead of immediately rolling over to counting down toward 2028.
  const [liveTarget, setLiveTarget] = useState(() =>
    getNextNewYearTarget(Date.now(), settings.timezone)
  );
  const prevTimezoneRef = useRef(settings.timezone);

  useEffect(() => {
    if (prevTimezoneRef.current !== settings.timezone) {
      prevTimezoneRef.current = settings.timezone;
      setLiveTarget(getNextNewYearTarget(Date.now(), settings.timezone));
    }
  }, [settings.timezone]);

  const target = liveTarget;
  const activeTargetMs = testTargetMs ?? target.targetMs;

  const snapshot = useMemo(
    () => computeCountdown(nowMs, activeTargetMs),
    [nowMs, activeTargetMs]
  );

  const isCelebration = settings.previewCelebration || snapshot.isComplete;
  const isTestActive = testTargetMs !== null || settings.previewCelebration;
  const prevCelebrationRef = useRef(isCelebration);

  const promoSlideState = useMemo(
    () =>
      computePromoSlideState({
        enabled: settings.promoSlideEnabled,
        clockIntervalSeconds: settings.promoSlideIntervalSeconds,
        nowMs,
        activeTargetMs,
        isCelebration,
        cycleAnchorMs: promoAnchorMs,
        manualShowUntilMs: promoManualUntilMs,
      }),
    [
      settings.promoSlideEnabled,
      settings.promoSlideIntervalSeconds,
      nowMs,
      activeTargetMs,
      isCelebration,
      promoAnchorMs,
      promoManualUntilMs,
    ]
  );

  // Clear expired or locked manual slide timestamps cleanly so re-unlocking never resurrects stale state
  useEffect(() => {
    if (promoManualUntilMs === null) return;
    if (promoSlideState.isLockedToClock || nowMs >= promoManualUntilMs) {
      setPromoManualUntilMs(null);
    }
  }, [promoManualUntilMs, promoSlideState.isLockedToClock, nowMs]);

  const parsedYoutube = useMemo(
    () => parseYouTubeVideo(settings.youtubeUrl),
    [settings.youtubeUrl]
  );

  // Pre-warm YouTube IFrame API during the final minute so 23:59:50 starts smoothly
  useEffect(() => {
    if (
      settings.autoStartMusicOnFinalTen &&
      settings.musicMood === 'youtube' &&
      parsedYoutube &&
      (snapshot.phase === 'final-minute' || snapshot.phase === 'final-ten')
    ) {
      preloadYouTubeIframeApi();
    }
  }, [settings.autoStartMusicOnFinalTen, settings.musicMood, parsedYoutube, snapshot.phase]);

  // Automatically start music from 0:00 when entering the final 10 seconds (real 2027 countdown or ?test=10)
  useEffect(() => {
    if (
      shouldAutoStartMusicOnFinalTen({
        enabled: settings.autoStartMusicOnFinalTen,
        phase: snapshot.phase,
        isCelebration,
        isMusicPlaying,
        isMusicArmed,
        activeTargetMs,
        lastTriggeredTargetMs: hasAutoStartedForTargetRef.current,
      })
    ) {
      hasAutoStartedForTargetRef.current = activeTargetMs;
      setIsMusicArmed(false);
      if (settings.musicMood === 'youtube' && !parsedYoutube) {
        setYoutubeError('Tautan YouTube belum valid. Perbaiki di Pengaturan atau pilih Gala Klasik.');
        return;
      }
      setYoutubeError(null);
      setMusicRestartNonce((n) => n + 1);
      audioRef.current?.restartFromStart();
      setIsMusicPlaying(true);
    }
  }, [
    settings.autoStartMusicOnFinalTen,
    settings.musicMood,
    parsedYoutube,
    snapshot.phase,
    isCelebration,
    isMusicPlaying,
    isMusicArmed,
    activeTargetMs,
  ]);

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

  const activeOverrideSrc = settings.photoOverrides[activePreset.id];
  const activePhotoSrc = activeOverrideSrc ?? activePreset.src;
  const isOverriddenSlot = Boolean(activeOverrideSrc);
  const photoFailed = !isOverriddenSlot && Boolean(failedImageIds[activePreset.id]);

  const handleUpdateSettings = useCallback((partial: Partial<CountdownSettings>) => {
    if (partial.autoStartMusicOnFinalTen === false) {
      setIsMusicArmed(false);
    }
    if (partial.promoSlideEnabled === true || typeof partial.promoSlideIntervalSeconds === 'number') {
      setPromoAnchorMs(Date.now());
    }
    setSettings((prev) => ({ ...prev, ...partial }));
  }, []);

  const handleTriggerPromoSlide = useCallback(() => {
    const freshNow = Date.now();
    const realRemaining = activeTargetMs - freshNow;
    if (isCelebration || realRemaining <= 30 * 60 * 1000) return;
    const until = freshNow + PROMO_SLIDE_DURATION_MS;
    setPromoManualUntilMs(until);
    setPromoAnchorMs(until);
    setIsSettingsOpen(false);
  }, [activeTargetMs, isCelebration]);

  const handleDismissPromoSlide = useCallback(() => {
    setPromoManualUntilMs(null);
    setPromoAnchorMs(Date.now());
  }, []);

  const musicButtonMode = resolveMusicButtonMode({
    autoStartEnabled: settings.autoStartMusicOnFinalTen,
    phase: snapshot.phase,
    isCelebration,
    isMusicPlaying,
    isMusicArmed,
  });

  const handlePreviewMusicNow = useCallback(() => {
    const engine = audioRef.current;
    if (!engine) return;
    if (settings.musicMood === 'youtube' && !parsedYoutube) {
      setYoutubeError('Tautan YouTube belum valid. Perbaiki di Pengaturan atau pilih Gala Klasik.');
      setIsSettingsOpen(true);
      return;
    }
    setYoutubeError(null);
    setIsMusicArmed(false);
    setMusicRestartNonce((n) => n + 1);
    engine.restartFromStart();
    setIsMusicPlaying(true);
  }, [settings.musicMood, parsedYoutube]);

  const handleToggleMusic = useCallback(() => {
    const engine = audioRef.current;
    if (!engine) return;

    if (musicButtonMode === 'stop-playing') {
      engine.pause();
      setIsMusicPlaying(false);
      return;
    }

    if (musicButtonMode === 'arm-standby') {
      if (settings.musicMood === 'youtube' && !parsedYoutube) {
        setYoutubeError('Tautan YouTube belum valid. Perbaiki di Pengaturan atau pilih Gala Klasik.');
        setIsSettingsOpen(true);
        return;
      }
      setYoutubeError(null);
      engine.unlock();
      if (settings.musicMood === 'youtube') {
        preloadYouTubeIframeApi();
      }
      setIsMusicArmed(true);
      return;
    }

    if (musicButtonMode === 'cancel-standby') {
      setIsMusicArmed(false);
      return;
    }

    if (settings.musicMood === 'youtube' && !parsedYoutube) {
      setYoutubeError('Tautan YouTube belum valid. Perbaiki di Pengaturan atau pilih Gala Klasik.');
      setIsSettingsOpen(true);
      return;
    }
    setYoutubeError(null);
    setIsMusicArmed(false);
    setMusicRestartNonce((n) => n + 1);
    engine.restartFromStart();
    setIsMusicPlaying(true);
  }, [musicButtonMode, settings.musicMood, parsedYoutube]);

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
    const newTestTarget = computeTestTargetMs(freshNow, 10);
    setNowMs(freshNow);
    setPromoManualUntilMs(null);
    setSettings((prev) => ({ ...prev, previewCelebration: false }));
    setTestTargetMs(newTestTarget);
    setIsSettingsOpen(false);

    if (settings.autoStartMusicOnFinalTen) {
      hasAutoStartedForTargetRef.current = newTestTarget;
      setIsMusicArmed(false);
      if (settings.musicMood === 'youtube' && !parsedYoutube) {
        setYoutubeError('Tautan YouTube belum valid. Perbaiki di Pengaturan atau pilih Gala Klasik.');
      } else {
        setYoutubeError(null);
        // Always restart from 0:02 on every 10-second test click
        setMusicRestartNonce((n) => n + 1);
        audioRef.current?.restartFromStart();
        setIsMusicPlaying(true);
      }
    }
  }, [settings.autoStartMusicOnFinalTen, settings.musicMood, parsedYoutube]);

  const handlePreviewCelebration = useCallback(() => {
    setPromoManualUntilMs(null);
    setTestTargetMs(null);
    setSettings((prev) => ({ ...prev, previewCelebration: true }));
    setIsSettingsOpen(false);
  }, []);

  const handleTestFireworksSalvo = useCallback(() => {
    setIsSettingsOpen(false);
    fireworksRef.current?.launchSalvo(6);
  }, []);

  const handleExitPreview = useCallback(() => {
    hasAutoStartedForTargetRef.current = null;
    setPromoManualUntilMs(null);
    setPromoAnchorMs(Date.now());
    setTestTargetMs(null);
    setSettings((prev) => ({ ...prev, previewCelebration: false }));

    const realSnap = computeCountdown(Date.now(), liveTarget.targetMs);
    if (!realSnap.isComplete && realSnap.phase !== 'final-ten') {
      audioRef.current?.pause();
      setIsMusicPlaying(false);
      setIsMusicArmed(settings.autoStartMusicOnFinalTen);
    }
  }, [liveTarget.targetMs, settings.autoStartMusicOnFinalTen]);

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

  const handleReplacePhotoSlot = useCallback(async (slotId: string, file: File) => {
    if (!file.type.startsWith('image/')) {
      setPhotoNotice('Silakan pilih berkas gambar (JPG, PNG, atau WebP).');
      return;
    }
    try {
      const compressed = await compressImageFile(file);
      setPhotoNotice(null);
      setFailedImageIds((prev) => {
        if (!prev[slotId]) return prev;
        const next = { ...prev };
        delete next[slotId];
        return next;
      });
      setSettings((prev) => ({
        ...prev,
        photoId: slotId,
        photoOverrides: {
          ...prev.photoOverrides,
          [slotId]: compressed,
        },
      }));
    } catch {
      setPhotoNotice('Gagal memuat foto. Silakan coba gambar lain.');
    }
  }, []);

  const handleResetPhotoSlot = useCallback((slotId: string) => {
    setPhotoNotice(null);
    setSettings((prev) => {
      const nextOverrides = { ...prev.photoOverrides };
      delete nextOverrides[slotId];
      return {
        ...prev,
        photoOverrides: nextOverrides,
      };
    });
  }, []);

  const handleUploadAudio = useCallback((file: File) => {
    const engine = audioRef.current;
    if (!engine) return;
    const name = engine.setCustomTrack(file);
    if (name) {
      setCustomAudioName(name);
      setIsMusicArmed(false);
      setSettings((prev) => ({ ...prev, musicMood: 'custom' }));
      if (!engine.getIsPlaying()) {
        engine.restartFromStart();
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
    audioRef.current?.pause();
    audioRef.current?.setCustomTrack(null);
    hasAutoStartedForTargetRef.current = null;
    setPromoManualUntilMs(null);
    setPromoAnchorMs(Date.now());
    setIsMusicPlaying(false);
    setIsMusicArmed(false);
    setCustomAudioName(null);
    setPhotoNotice(null);
    setYoutubeError(null);
    setTestTargetMs(null);
    setLiveTarget(getNextNewYearTarget(Date.now(), DEFAULT_SETTINGS.timezone));
    setSettings(DEFAULT_SETTINGS);
  }, []);

  // Convenient keyboard shortcuts for event operators (M: Music, F: Fullscreen, Space: Fireworks, Escape: Close slide)
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const targetTag = (event.target as HTMLElement | null)?.tagName;
      if (targetTag === 'INPUT' || targetTag === 'TEXTAREA' || targetTag === 'SELECT') return;
      if (isSettingsOpen) return;

      if (event.key === 'Escape' && promoSlideState.isVisible) {
        event.preventDefault();
        handleDismissPromoSlide();
        return;
      }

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
  }, [handleDismissPromoSlide, handleToggleFullscreen, handleToggleMusic, isSettingsOpen, promoSlideState.isVisible]);

  return (
    <div
      className="relative flex h-dvh w-screen flex-col overflow-hidden bg-[#050811] text-[#F8F4EC]"
      data-state={isCelebration ? 'celebration' : 'countdown'}
      data-slide-visible={promoSlideState.isVisible ? 'true' : 'false'}
      data-slide-locked={promoSlideState.isLockedToClock ? 'true' : 'false'}
      onClick={handleStageClick}
    >
      {/* Background Hotel Photography with Zero-Broken-Image fallback */}
      <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden bg-gradient-to-b from-[#040711] via-[#0B1328] to-[#050811]">
        {!photoFailed && (
          <img
            key={activePhotoSrc}
            src={activePhotoSrc}
            alt={`${settings.hotelName} — ${activePreset.label}`}
            referrerPolicy="no-referrer"
            onError={() => {
              if (!isOverriddenSlot) {
                setFailedImageIds((prev) => ({ ...prev, [activePreset.id]: true }));
              }
            }}
            style={{ objectPosition: isOverriddenSlot ? 'center center' : activePreset.position }}
            className="animate-slow-zoom h-full w-full object-cover opacity-95 transition-opacity duration-700"
          />
        )}

        {/* Per-photo nocturnal veil keeps bright daytime/interior photos moody and legible under fireworks */}
        <div
          aria-hidden="true"
          className="absolute inset-0 transition-opacity duration-700"
          style={{
            backgroundColor: '#050811',
            opacity: isOverriddenSlot ? 0.38 : activePreset.nightVeilOpacity,
          }}
        />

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
          {settings.hotelName || 'Hotel Ciputra Jakarta'}
        </span>

        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <button
            type="button"
            onClick={handleToggleMusic}
            aria-pressed={isMusicPlaying || isMusicArmed}
            aria-label={
              isMusicPlaying
                ? 'Matikan musik latar'
                : isMusicArmed
                  ? 'Batalkan siaga musik'
                  : musicButtonMode === 'arm-standby'
                    ? 'Siagakan musik untuk 10 detik terakhir'
                    : 'Putar musik latar'
            }
            title={
              isMusicPlaying
                ? 'Matikan musik latar (M)'
                : isMusicArmed
                  ? 'Standby aktif — akan otomatis berputar saat 10 detik terakhir (M)'
                  : musicButtonMode === 'arm-standby'
                    ? 'Siagakan musik agar otomatis berputar saat 10 detik terakhir (M)'
                    : 'Putar musik latar (M)'
            }
            data-music-playing={isMusicPlaying ? 'true' : 'false'}
            data-music-state={isMusicPlaying ? 'playing' : isMusicArmed ? 'armed' : 'idle'}
            className={`flex min-h-[44px] cursor-pointer items-center gap-2 whitespace-nowrap shrink-0 rounded-sm border px-3.5 py-2 text-xs font-medium transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E5C87B] sm:min-h-[40px] sm:px-4 sm:text-sm ${
              isMusicPlaying || isMusicArmed
                ? 'border-[#E5C87B]/75 bg-[#D4AF37]/20 text-[#F8F4EC]'
                : 'border-[#F8F4EC]/25 bg-[#050811]/55 text-[#F8F4EC] hover:border-[#E5C87B]/60'
            }`}
          >
            {isMusicPlaying || isMusicArmed ? (
              <Volume2 className="h-4 w-4 text-[#E5C87B]" />
            ) : (
              <VolumeX className="h-4 w-4" />
            )}
            <span className="hidden sm:inline">
              {isMusicPlaying
                ? 'Matikan Musik'
                : isMusicArmed
                  ? 'Siaga 10 Detik'
                  : musicButtonMode === 'arm-standby'
                    ? 'Siagakan Musik'
                    : 'Putar Musik'}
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
        />
      </main>

      {/* Restrained Bottom Controls */}
      <footer className="relative z-30 flex flex-col-reverse items-center justify-between gap-3 px-5 pb-5 pt-2 sm:flex-row sm:px-8 sm:py-5">
        <nav
          aria-label="Pilih foto hotel"
          className="flex min-w-0 items-center justify-center gap-4 overflow-x-auto sm:justify-start sm:gap-6"
        >
          {HOTEL_PHOTO_PRESETS.map((preset) => {
            const active = settings.photoId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => handleUpdateSettings({ photoId: preset.id })}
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

      {/* Full-screen 25s Back to School promo slide (auto-locks to clock <= 30m before midnight) */}
      <PromoSlideOverlay
        isVisible={promoSlideState.isVisible}
        remainingSeconds={promoSlideState.remainingSlideSeconds}
        isOperator={true}
        onDismiss={handleDismissPromoSlide}
      />

      {/* Operator-only YouTube background music player (never shown on TV Present view) */}
      {parsedYoutube && (
        <YouTubeAudioPlayer
          active={settings.musicMood === 'youtube'}
          isPlaying={isMusicPlaying}
          videoId={parsedYoutube.videoId}
          volume={settings.volume}
          restartNonce={musicRestartNonce}
          errorMessage={youtubeError}
          onStop={() => {
            audioRef.current?.pause();
            setIsMusicPlaying(false);
          }}
          onError={setYoutubeError}
        />
      )}

      {/* Customization Drawer */}
      <SettingsDrawer
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        settings={settings}
        onUpdate={handleUpdateSettings}
        onReset={handleReset}
        isMusicPlaying={isMusicPlaying}
        isMusicArmed={isMusicArmed}
        musicButtonMode={musicButtonMode}
        onToggleMusic={handleToggleMusic}
        onPreviewMusicNow={handlePreviewMusicNow}
        customAudioName={customAudioName}
        youtubeError={youtubeError}
        onClearYoutubeError={() => setYoutubeError(null)}
        onReplacePhotoSlot={handleReplacePhotoSlot}
        onResetPhotoSlot={handleResetPhotoSlot}
        onUploadAudio={handleUploadAudio}
        onClearCustomAudio={handleClearCustomAudio}
        photoNotice={photoNotice}
        isTestActive={isTestActive}
        onStartTestCountdown={handleStartTestCountdown}
        onPreviewCelebration={handlePreviewCelebration}
        onExitTestMode={handleExitPreview}
        onTestFireworksSalvo={handleTestFireworksSalvo}
        isTvConnected={isTvConnected}
        autoSyncToTv={autoSyncToTv}
        onToggleAutoSyncToTv={setAutoSyncToTv}
        onPushToTv={pushCurrentStateToTv}
        onFireSalvoOnTv={handleFireSalvoOnTv}
        lastPushNotice={lastPushNotice}
        isPromoSlideVisible={promoSlideState.isVisible}
        isPromoLockedToClock={promoSlideState.isLockedToClock}
        promoRemainingSeconds={promoSlideState.remainingSlideSeconds}
        promoNextInSeconds={promoSlideState.nextSlideInSeconds}
        onTriggerPromoSlide={handleTriggerPromoSlide}
        onDismissPromoSlide={handleDismissPromoSlide}
      />
    </div>
  );
}
