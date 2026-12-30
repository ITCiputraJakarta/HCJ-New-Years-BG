import { formatEventSubtitle, padTwoDigits, type CountdownSnapshot } from '../utils/countdown';

interface CountdownDisplayProps {
  headline: string;
  targetYear: number;
  zoneShortLabel: string;
  celebrationTitle: string;
  celebrationSubtitle: string;
  snapshot: CountdownSnapshot;
  isCelebration: boolean;
}

interface TimeSegmentProps {
  value: string;
  label: string;
  isEmphasized?: boolean;
}

function TimeSegment({ value, label, isEmphasized = false }: TimeSegmentProps) {
  return (
    <div className="flex min-w-[66px] flex-1 flex-col items-center sm:min-w-[126px] md:min-w-[168px] lg:min-w-[216px] xl:min-w-[252px]">
      <span
        className={`font-display tabular-nums-lining digit-shadow block leading-[0.95] font-medium tracking-[-0.02em] transition-colors duration-300 ${
          isEmphasized
            ? 'text-[#F3DC99] celebration-glow'
            : 'text-[#F8F4EC]'
        } text-[clamp(3.6rem,13vw,12rem)]`}
      >
        {value}
      </span>
      <span className="mt-2 text-xs font-medium tracking-[0.08em] text-[#E5DFD2]/90 sm:mt-3 sm:text-sm md:text-base">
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
}: CountdownDisplayProps) {
  const subtitle = formatEventSubtitle(targetYear, zoneShortLabel);

  if (isCelebration) {
    return (
      <div
        className="animate-celebration-enter relative z-20 flex w-full max-w-[96vw] flex-col items-center px-3 text-center select-none sm:px-6"
        data-testid="celebration-view"
        role="status"
        aria-live="polite"
      >
        {/* Top midnight date crest */}
        <div className="mb-3 flex items-center justify-center gap-3 sm:mb-4">
          <span className="h-px w-10 bg-gradient-to-r from-transparent to-[#E5C87B]/85 sm:w-20" aria-hidden="true" />
          <p className="whitespace-nowrap text-xs font-medium tracking-[0.14em] text-[#F3DC99] sm:text-sm md:text-base">
            1 Januari {targetYear} · 00:00 {zoneShortLabel}
          </p>
          <span className="h-px w-10 bg-gradient-to-l from-transparent to-[#E5C87B]/85 sm:w-20" aria-hidden="true" />
        </div>

        {/* Full-screen gala "Happy New Year" headline */}
        <h1 className="font-display celebration-gold-text max-w-[95vw] text-[clamp(3.5rem,11.6vw,10.5rem)] leading-[0.94] font-semibold italic tracking-[-0.015em] [text-wrap:balance] sm:whitespace-nowrap">
          {celebrationTitle}
        </h1>

        {/* Monumental animated golden year centerpiece */}
        <div
          className="font-display tabular-nums-lining animate-year-2027 mt-1 text-[clamp(5.2rem,18.5vw,15.5rem)] leading-[0.86] font-semibold tracking-[0.06em] sm:mt-2"
          aria-label={`Tahun ${targetYear}`}
        >
          {targetYear}
        </div>

        {/* Ornate gala hairline divider */}
        <div className="my-4 flex w-48 items-center justify-center gap-3 sm:my-6 sm:w-72" aria-hidden="true">
          <span className="h-px flex-1 bg-gradient-to-r from-transparent to-[#F3DC99]/80" />
          <span className="h-2.5 w-2.5 rotate-45 bg-[#E5C87B]" />
          <span className="h-px flex-1 bg-gradient-to-l from-transparent to-[#F3DC99]/80" />
        </div>

        <p className="max-w-2xl text-sm leading-relaxed text-[#F3EFE6]/95 sm:text-base md:text-lg">
          {celebrationSubtitle}
        </p>
      </div>
    );
  }

  const isFinalTen = snapshot.phase === 'final-ten';
  const showSingleHeroSecond = isFinalTen && snapshot.days === 0 && snapshot.hours === 0 && snapshot.minutes === 0;

  return (
    <div
      className="relative z-20 flex w-full max-w-[96vw] flex-col items-center px-3 text-center select-none sm:px-6"
      data-testid="countdown-view"
    >
      <h1 className="font-display digit-shadow max-w-[92vw] text-[clamp(2.35rem,5.4vw,5.25rem)] leading-[1.06] font-medium tracking-[-0.015em] text-[#F8F4EC] [text-wrap:balance]">
        {headline} {targetYear}
      </h1>

      <p className="mt-2.5 text-xs font-normal tracking-[0.04em] text-[#E5DFD2]/90 sm:mt-3 sm:text-sm md:text-base">
        {subtitle}
      </p>

      {/* Hairline ornamental divider echoing classic grand hotel stationery */}
      <div className="my-5 flex w-36 items-center justify-center gap-3 sm:my-7 sm:w-56" aria-hidden="true">
        <span className="h-px flex-1 bg-gradient-to-r from-transparent to-[#E5C87B]/75" />
        <span className="h-2 w-2 rotate-45 border border-[#E5C87B]/85" />
        <span className="h-px flex-1 bg-gradient-to-l from-transparent to-[#E5C87B]/75" />
      </div>

      {showSingleHeroSecond ? (
        <div className="flex flex-col items-center" role="timer" aria-live="assertive" data-testid="final-ten-view">
          <span className="font-display tabular-nums-lining celebration-glow text-[clamp(9.5rem,29vw,21rem)] leading-[0.88] font-semibold text-[#F3DC99]">
            {padTwoDigits(snapshot.seconds)}
          </span>
          <span className="mt-3 text-sm font-medium tracking-[0.08em] text-[#E5DFD2]/90 sm:text-base md:text-lg">
            Detik menuju {targetYear}
          </span>
        </div>
      ) : (
        <div
          className="flex w-full max-w-[94vw] items-start justify-center gap-1 sm:gap-3 md:gap-6 lg:gap-8"
          role="timer"
          aria-label={`Sisa waktu ${snapshot.days} hari, ${snapshot.hours} jam, ${snapshot.minutes} menit, ${snapshot.seconds} detik`}
        >
          <TimeSegment
            value={padTwoDigits(snapshot.days)}
            label="Hari"
            isEmphasized={isFinalTen}
          />
          <span
            className="mt-3 h-10 w-px shrink-0 bg-[#F8F4EC]/25 sm:mt-7 sm:h-20 md:mt-10 md:h-24 lg:h-28"
            aria-hidden="true"
          />
          <TimeSegment
            value={padTwoDigits(snapshot.hours)}
            label="Jam"
            isEmphasized={isFinalTen}
          />
          <span
            className="mt-3 h-10 w-px shrink-0 bg-[#F8F4EC]/25 sm:mt-7 sm:h-20 md:mt-10 md:h-24 lg:h-28"
            aria-hidden="true"
          />
          <TimeSegment
            value={padTwoDigits(snapshot.minutes)}
            label="Menit"
            isEmphasized={isFinalTen}
          />
          <span
            className="mt-3 h-10 w-px shrink-0 bg-[#F8F4EC]/25 sm:mt-7 sm:h-20 md:mt-10 md:h-24 lg:h-28"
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
