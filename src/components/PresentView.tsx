import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CountdownDisplay } from './CountdownDisplay';
import { FireworksCanvas, type FireworksCanvasHandle } from './FireworksCanvas';
import { PromoSlideOverlay } from './PromoSlideOverlay';
import { DEFAULT_SETTINGS, HOTEL_PHOTO_PRESETS } from '../data/presets';
import { computeCountdown, getNextNewYearTarget } from '../utils/countdown';
import {
  buildPresentSnapshot,
  createPresentTransport,
  loadPresentSnapshot,
  shouldAcceptSnapshot,
  type PresentStateSnapshot,
} from '../utils/presentSync';
import {
  DEFAULT_PROMO_CLOCK_INTERVAL_SECONDS,
  computePromoSlideState,
} from '../utils/promoSlide';
import { loadSettings } from '../utils/storage';

/**
 * Pure, button-free fullscreen presentation view (?mode=present) designed
 * for extended TV / LED wall output. Syncs live from the Operator tab via
 * BroadcastChannel while remaining autonomous at midnight 00:00:00.
 */
export function PresentView() {
  const [state, setState] = useState<PresentStateSnapshot>(() => {
    const savedPresent = loadPresentSnapshot();
    if (savedPresent) return savedPresent;
    const base = loadSettings();
    return buildPresentSnapshot(
      { ...DEFAULT_SETTINGS, ...base, previewCelebration: false },
      null,
      0
    );
  });

  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [failedImageIds, setFailedImageIds] = useState<Record<string, boolean>>({});
  const [liveTarget, setLiveTarget] = useState(() =>
    getNextNewYearTarget(Date.now(), state.timezone)
  );

  const fireworksRef = useRef<FireworksCanvasHandle | null>(null);
  const initialAnchorRef = useRef<number>(Date.now());
  const lastUpdatedAtRef = useRef<number>(state.updatedAt);
  const lastSeqRef = useRef<number>(state.seq);
  const prevTimezoneRef = useRef(state.timezone);

  // Sync live target only when timezone changes so crossing midnight locks onto celebration
  useEffect(() => {
    if (prevTimezoneRef.current !== state.timezone) {
      prevTimezoneRef.current = state.timezone;
      setLiveTarget(getNextNewYearTarget(Date.now(), state.timezone));
    }
  }, [state.timezone]);

  // 100ms clock polling for razor-accurate 10..01 -> 00:00:00 transition
  useEffect(() => {
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 100);
    return () => window.clearInterval(id);
  }, []);

  // Optional auto-cycling across all 3 photo slots on TV screen
  useEffect(() => {
    if (!state.autoCyclePhotos) return;
    const timer = window.setInterval(() => {
      setState((prev) => {
        const currentIndex = HOTEL_PHOTO_PRESETS.findIndex((p) => p.id === prev.photoId);
        const nextIndex = (currentIndex + 1) % HOTEL_PHOTO_PRESETS.length;
        return { ...prev, photoId: HOTEL_PHOTO_PRESETS[nextIndex].id };
      });
    }, 25_000);
    return () => window.clearInterval(timer);
  }, [state.autoCyclePhotos]);

  // Real-time BroadcastChannel link to Operator tab
  useEffect(() => {
    const transport = createPresentTransport((msg) => {
      if (msg.type === 'SYNC_STATE') {
        if (shouldAcceptSnapshot(msg.payload, lastUpdatedAtRef.current, lastSeqRef.current)) {
          lastUpdatedAtRef.current = msg.payload.updatedAt;
          lastSeqRef.current = msg.payload.seq;
          setFailedImageIds({});
          setState(msg.payload);
        }
      } else if (msg.type === 'FIRE_SALVO') {
        fireworksRef.current?.launchSalvo(msg.count || 6);
      }
    });

    const sendAlive = () => transport.post({ type: 'TV_ALIVE', sentAt: Date.now() });
    transport.post({ type: 'REQUEST_SYNC', sentAt: Date.now() });
    sendAlive();

    const heartbeat = window.setInterval(sendAlive, 1500);
    const sendBye = () => {
      transport.post({ type: 'TV_BYE', sentAt: Date.now() });
    };
    window.addEventListener('pagehide', sendBye);
    window.addEventListener('beforeunload', sendBye);

    return () => {
      window.clearInterval(heartbeat);
      window.removeEventListener('pagehide', sendBye);
      window.removeEventListener('beforeunload', sendBye);
      sendBye();
      transport.close();
    };
  }, []);

  // Keyboard fullscreen shortcut (F) and manual fireworks burst (Space)
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      if (key === 'f') {
        event.preventDefault();
        try {
          if (!document.fullscreenElement) {
            void document.documentElement.requestFullscreen();
          } else {
            void document.exitFullscreen();
          }
        } catch {
          // Ignore sandbox fullscreen errors
        }
      } else if (event.code === 'Space') {
        event.preventDefault();
        fireworksRef.current?.launchSalvo(6);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const activeTargetMs = state.testTargetMs ?? liveTarget.targetMs;

  const snapshot = useMemo(
    () => computeCountdown(nowMs, activeTargetMs),
    [nowMs, activeTargetMs]
  );

  const isCelebration = state.previewCelebration || snapshot.isComplete;

  const promoSlideState = useMemo(
    () =>
      computePromoSlideState({
        enabled: state.promoSlideEnabled ?? DEFAULT_SETTINGS.promoSlideEnabled,
        clockIntervalSeconds:
          state.promoSlideIntervalSeconds ?? DEFAULT_PROMO_CLOCK_INTERVAL_SECONDS,
        nowMs,
        activeTargetMs,
        isCelebration,
        cycleAnchorMs: state.promoSlideAnchorMs ?? initialAnchorRef.current,
        manualShowUntilMs: state.promoSlideManualUntilMs ?? null,
      }),
    [
      state.promoSlideEnabled,
      state.promoSlideIntervalSeconds,
      state.promoSlideAnchorMs,
      state.promoSlideManualUntilMs,
      nowMs,
      activeTargetMs,
      isCelebration,
    ]
  );

  const activePreset = useMemo(
    () => HOTEL_PHOTO_PRESETS.find((p) => p.id === state.photoId) ?? HOTEL_PHOTO_PRESETS[0],
    [state.photoId]
  );

  const activeOverrideSrc = state.photoOverrides[activePreset.id];
  const activePhotoSrc = activeOverrideSrc ?? activePreset.src;
  const isOverriddenSlot = Boolean(activeOverrideSrc);
  const photoFailed = !isOverriddenSlot && Boolean(failedImageIds[activePreset.id]);

  const handleStageClick = useCallback(
    (event: React.MouseEvent<HTMLElement>) => {
      fireworksRef.current?.launchAt(event.clientX, event.clientY);
      if (isCelebration) {
        const mirrorX = Math.max(80, Math.min(window.innerWidth - 80, window.innerWidth - event.clientX));
        fireworksRef.current?.launchAt(mirrorX, Math.max(90, event.clientY - 40));
      }
    },
    [isCelebration]
  );

  return (
    <div
      className="relative flex h-dvh w-screen cursor-default flex-col overflow-hidden bg-[#050811] text-[#F8F4EC]"
      data-mode="present"
      data-state={isCelebration ? 'celebration' : 'countdown'}
      data-slide-visible={promoSlideState.isVisible ? 'true' : 'false'}
      data-slide-locked={promoSlideState.isLockedToClock ? 'true' : 'false'}
      onClick={handleStageClick}
    >
      {/* Background Hotel Photography */}
      <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden bg-gradient-to-b from-[#040711] via-[#0B1328] to-[#050811]">
        {!photoFailed && (
          <img
            key={activePhotoSrc}
            src={activePhotoSrc}
            alt={`${state.hotelName} — ${activePreset.label}`}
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

        {/* Per-photo nocturnal veil for crisp contrast over daytime/indoor photos */}
        <div
          aria-hidden="true"
          className="absolute inset-0 transition-opacity duration-700"
          style={{
            backgroundColor: '#050811',
            opacity: isOverriddenSlot ? 0.38 : activePreset.nightVeilOpacity,
          }}
        />

        {/* Standard countdown scrim */}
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

        {/* Celebration golden midnight veil */}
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
        intensity={state.fireworkIntensity}
        isCelebration={isCelebration}
        isFinalTen={snapshot.phase === 'final-ten'}
      />

      {/* Ultra-clean wordmark only — zero controls, zero buttons, zero clutter */}
      <header className="relative z-30 flex items-center px-6 py-5 sm:px-10 sm:py-7">
        <span className="font-display whitespace-nowrap shrink-0 text-xl font-medium tracking-[0.04em] text-[#F8F4EC]/95 sm:text-2xl">
          {state.hotelName || 'Hotel Ciputra Jakarta'}
        </span>
      </header>

      {/* Main Focal Stage */}
      <main className="relative z-20 flex flex-1 flex-col items-center justify-center pb-14 sm:pb-16">
        <CountdownDisplay
          headline={state.headline}
          targetYear={liveTarget.targetYear}
          zoneShortLabel={liveTarget.shortLabel}
          celebrationTitle={state.celebrationTitle}
          celebrationSubtitle={state.celebrationSubtitle}
          snapshot={snapshot}
          isCelebration={isCelebration}
        />
      </main>

      {/* Pure full-screen 25s Back to School promo slide (zero buttons/overlays on TV) */}
      <PromoSlideOverlay
        isVisible={promoSlideState.isVisible}
        remainingSeconds={promoSlideState.remainingSlideSeconds}
        isOperator={false}
      />
    </div>
  );
}
