import { X } from 'lucide-react';
import { PROMO_SLIDE_ALT, PROMO_SLIDE_SRC } from '../utils/promoSlide';

interface PromoSlideOverlayProps {
  isVisible: boolean;
  remainingSeconds: number;
  /** When true (Operator tab), shows a minimal corner button to return to the clock early. TV Present view stays 100% clean. */
  isOperator?: boolean;
  onDismiss?: () => void;
}

/**
 * Full-screen showcase overlay for the 1920x1080 Back to School — Class of 2027 backdrop.
 * Kept mounted (opacity-0 when hidden) so the PNG is preloaded for zero-flicker transitions.
 */
export function PromoSlideOverlay({
  isVisible,
  remainingSeconds,
  isOperator = false,
  onDismiss,
}: PromoSlideOverlayProps) {
  return (
    <div
      data-testid="promo-slide-overlay"
      data-visible={isVisible ? 'true' : 'false'}
      aria-hidden={!isVisible}
      className={`fixed inset-0 z-35 h-dvh w-screen overflow-hidden bg-[#0B2340] transition-opacity duration-700 ${
        isVisible ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
      }`}
      onClick={(e) => e.stopPropagation()}
    >
      <img
        src={PROMO_SLIDE_SRC}
        alt={PROMO_SLIDE_ALT}
        decoding="async"
        loading="eager"
        className="block h-full w-full select-none object-cover object-center"
        draggable={false}
      />

      {isOperator && isVisible && onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          data-testid="promo-slide-dismiss"
          aria-label="Kembali ke tampilan jam"
          className="fixed top-4 right-4 z-40 flex min-h-[38px] cursor-pointer items-center gap-2 rounded-sm border border-[#F8F4EC]/35 bg-[#050811]/75 px-3 py-1.5 text-xs font-medium text-[#F8F4EC] transition-colors hover:border-[#E5C87B] hover:bg-[#050811]/90 focus-visible:outline-2 focus-visible:outline-[#E5C87B]"
        >
          <span className="tabular-nums-lining text-[#E5C87B]">{remainingSeconds} dtk</span>
          <span className="h-3.5 w-px bg-[#F8F4EC]/25" aria-hidden="true" />
          <span>Kembali ke Jam</span>
          <X className="h-3.5 w-3.5 text-[#F8F4EC]/85" />
        </button>
      )}
    </div>
  );
}
