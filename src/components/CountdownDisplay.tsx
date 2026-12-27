import { Sparkles } from 'lucide-react';
import { formatEventSubtitle, padTwoDigits, type CountdownSnapshot } from '../utils/countdown';

interface CountdownDisplayProps {
  headline: string;
  targetYear: number;
  zoneShortLabel: string;
  celebrationTitle: string;
  celebrationSubtitle: string;
  snapshot: CountdownSnapshot;
  isCelebration: boolean;
  isPreviewMode?: boolean;
  isTestMode?: boolean;
  onExitPreview?: () => void;
  onLaunchFinale: () => void;
}

interface TimeSegmentProps {
  value: string;
  label: string;
  isEmphasized?: boolean;
}

function TimeSegment({ value, label, isEmphasized = false }: TimeSegmentProps) {
  return (
    <div className="flex min-w-[68px] flex-col items-center sm:min-w-[112px] md:min-w-[144px] lg:min-w-[172px]">
      <span
        className={`font-display tabular-nums-lining digit-shadow block leading-none font-medium tracking-[-0.02em] transition-colors duration-300 ${
          isEmphasized
            ? 'text-[#F3DC99] celebration-glow'
            : 'text-[#F8F4EC]'
        } text-[clamp(3.25rem,11vw,8.75rem)]`}
      >
        {value}
      </span>
      <span className="mt-2 text-xs font-medium tracking-[0.06em] text-[#E5DFD2]/90 sm:mt-3 sm:text-sm">
        {label}
      </span>
    </div>
  );
}

export function CountdownDisplay({
  headline,
  targetYear,
  zoneShortLabel,
  celebrationTitle,
  celebrationSubtitle,
  snapshot,
  isCelebration,
  isPreviewMode = false,
  isTestMode = false,
  onExitPreview,
  onLaunchFinale,
}: CountdownDisplayProps) {
  const subtitle = formatEventSubtitle(targetYear, zoneShortLabel);

  if (isCelebration) {
    return (
      <div
        className="animate-celebration-enter relative z-20 flex w-full max-w-5xl flex-col items-center px-5 text-center select-none sm:px-8"
        data-testid="celebration-view"
        role="status"
        aria-live="polite"
      >
        {/* Top midnight date crest */}
        <div className="mb-4 flex items-center justify-center gap-3 sm:mb-5">
          <span className="h-px w-8 bg-gradient-to-r from-transparent to-[#E5C87B]/85 sm:w-14" aria-hidden="true" />
          <p className="whitespace-nowrap text-xs font-medium tracking-[0.14em] text-[#F3DC99] sm:text-sm">
            1 Januari {targetYear} · 00:00 {zoneShortLabel}
          </p>
          <span className="h-px w-8 bg-gradient-to-l from-transparent to-[#E5C87B]/85 sm:w-14" aria-hidden="true" />
        </div>

        {/* Full-screen gala "Happy New Year" headline */}
        <h1 className="font-display celebration-gold-text max-w-5xl text-[clamp(3.2rem,10.5vw,8.25rem)] leading-[0.98] font-semibold italic tracking-[-0.01em] [text-wrap:balance]">
          {celebrationTitle}
        </h1>

        {/* Monumental golden year centerpiece */}
        <div
          className="font-display tabular-nums-lining celebration-glow mt-1 text-[clamp(4.4rem,15vw,10.75rem)] leading-[0.9] font-semibold tracking-[0.06em] text-[#F8F4EC] sm:mt-2"
          aria-label={`Tahun ${targetYear}`}
        >
          {targetYear}
        </div>

        {/* Ornate gala hairline divider */}
        <div className="my-5 flex w-44 items-center justify-center gap-3 sm:my-7 sm:w-64" aria-hidden="true">
          <span className="h-px flex-1 bg-gradient-to-r from-transparent to-[#F3DC99]/80" />
          <span className="h-2 w-2 rotate-45 bg-[#E5C87B]" />
          <span className="h-px flex-1 bg-gradient-to-l from-transparent to-[#F3DC99]/80" />
        </div>

        <p className="max-w-xl text-sm leading-relaxed text-[#F3EFE6]/95 sm:text-base">
          {celebrationSubtitle}
        </p>

        {/* Celebratory actions */}
        <div className="mt-7 flex flex-wrap items-center justify-center gap-3 sm:mt-8">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onLaunchFinale();
            }}
            className="flex min-h-[44px] cursor-pointer items-center gap-2 whitespace-nowrap rounded-sm border border-[#F3DC99]/80 bg-[#D4AF37]/25 px-7 py-2.5 text-sm font-medium tracking-[0.02em] text-[#FFFBF0] transition-colors duration-200 hover:bg-[#D4AF37]/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F3DC99]"
          >
            <Sparkles className="h-4 w-4 text-[#F3DC99]" />
            <span>Luncurkan Kembang Api</span>
          </button>

          {isPreviewMode && onExitPreview && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onExitPreview();
              }}
              className="min-h-[44px] cursor-pointer whitespace-nowrap rounded-sm border border-[#F8F4EC]/30 bg-[#050811]/65 px-5 py-2.5 text-sm font-medium text-[#F8F4EC] transition-colors duration-200 hover:border-[#F8F4EC]/60 hover:bg-[#050811]/85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E5C87B]"
            >
              Kembali ke Hitungan Mundur
            </button>
          )}
        </div>
      </div>
    );
  }

  const isFinalTen = snapshot.phase === 'final-ten';
  const showSingleHeroSecond = isFinalTen && snapshot.days === 0 && snapshot.hours === 0 && snapshot.minutes === 0;

  return (
    <div
      className="relative z-20 flex w-full max-w-6xl flex-col items-center px-4 text-center select-none sm:px-8"
      data-testid="countdown-view"
    >
      <h1 className="font-display digit-shadow max-w-3xl text-[clamp(2.1rem,4.6vw,3.9rem)] leading-[1.08] font-medium tracking-[-0.01em] text-[#F8F4EC] [text-wrap:balance]">
        {headline} {targetYear}
      </h1>

      <p className="mt-2.5 text-xs font-normal tracking-[0.03em] text-[#E5DFD2]/90 sm:mt-3 sm:text-sm">
        {subtitle}
      </p>

      {/* Hairline ornamental divider echoing classic grand hotel stationery */}
      <div className="my-6 flex w-32 items-center justify-center gap-3 sm:my-8 sm:w-44" aria-hidden="true">
        <span className="h-px flex-1 bg-gradient-to-r from-transparent to-[#E5C87B]/70" />
        <span className="h-1.5 w-1.5 rotate-45 border border-[#E5C87B]/85" />
        <span className="h-px flex-1 bg-gradient-to-l from-transparent to-[#E5C87B]/70" />
      </div>

      {showSingleHeroSecond ? (
        <div className="flex flex-col items-center" role="timer" aria-live="assertive" data-testid="final-ten-view">
          <span className="font-display tabular-nums-lining celebration-glow text-[clamp(7rem,22vw,14rem)] leading-none font-semibold text-[#F3DC99]">
            {padTwoDigits(snapshot.seconds)}
          </span>
          <span className="mt-2 text-sm font-medium tracking-[0.08em] text-[#E5DFD2]/90">
            Detik menuju {targetYear}
          </span>
          {(isTestMode || isPreviewMode) && onExitPreview && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onExitPreview();
              }}
              className="mt-6 min-h-[40px] cursor-pointer whitespace-nowrap rounded-sm border border-[#F8F4EC]/30 bg-[#050811]/65 px-5 py-2 text-xs font-medium text-[#F8F4EC] transition-colors duration-200 hover:border-[#E5C87B]/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E5C87B] sm:text-sm"
            >
              Hentikan Tes
            </button>
          )}
        </div>
      ) : (
        <div
          className="flex w-full items-start justify-center gap-1.5 sm:gap-5 md:gap-8"
          role="timer"
          aria-label={`Sisa waktu ${snapshot.days} hari, ${snapshot.hours} jam, ${snapshot.minutes} menit, ${snapshot.seconds} detik`}
        >
          <TimeSegment
            value={padTwoDigits(snapshot.days)}
            label="Hari"
            isEmphasized={isFinalTen}
          />
          <span
            className="mt-2.5 h-9 w-px shrink-0 bg-[#F8F4EC]/25 sm:mt-6 sm:h-16 md:mt-9 md:h-20"
            aria-hidden="true"
          />
          <TimeSegment
            value={padTwoDigits(snapshot.hours)}
            label="Jam"
            isEmphasized={isFinalTen}
          />
          <span
            className="mt-2.5 h-9 w-px shrink-0 bg-[#F8F4EC]/25 sm:mt-6 sm:h-16 md:mt-9 md:h-20"
            aria-hidden="true"
          />
          <TimeSegment
            value={padTwoDigits(snapshot.minutes)}
            label="Menit"
            isEmphasized={isFinalTen}
          />
          <span
            className="mt-2.5 h-9 w-px shrink-0 bg-[#F8F4EC]/25 sm:mt-6 sm:h-16 md:mt-9 md:h-20"
            aria-hidden="true"
          />
          <TimeSegment
            value={padTwoDigits(snapshot.seconds)}
            label="Detik"
            isEmphasized={snapshot.phase === 'final-minute' || isFinalTen}
          />
        </div>
      )}
    </div>
  );
}
