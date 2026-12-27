import { useEffect, useImperativeHandle, useRef, forwardRef } from 'react';
import type { FireworkIntensity } from '../data/presets';
import { FireworksEngine } from '../utils/fireworksEngine';

export interface FireworksCanvasHandle {
  launchAt: (x: number, y: number) => void;
  launchSalvo: (count?: number) => void;
}

interface FireworksCanvasProps {
  intensity: FireworkIntensity;
  isCelebration: boolean;
  isFinalTen: boolean;
  onBurst?: (intensity: number) => void;
}

export const FireworksCanvas = forwardRef<FireworksCanvasHandle, FireworksCanvasProps>(
  function FireworksCanvas({ intensity, isCelebration, isFinalTen, onBurst }, ref) {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const engineRef = useRef<FireworksEngine | null>(null);
    const onBurstRef = useRef(onBurst);

    useEffect(() => {
      onBurstRef.current = onBurst;
    }, [onBurst]);

    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;

      const engine = new FireworksEngine(canvas, {
        onBurst: (strength) => {
          onBurstRef.current?.(strength);
        },
      });
      engineRef.current = engine;
      engine.setIntensity(intensity);
      engine.setMode(isCelebration, isFinalTen);
      engine.start();

      const handleResize = () => {
        engine.resize();
      };
      window.addEventListener('resize', handleResize);

      return () => {
        window.removeEventListener('resize', handleResize);
        engine.stop();
        engineRef.current = null;
      };
      // Mount once so React state changes never reset active fireworks
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(() => {
      engineRef.current?.setIntensity(intensity);
    }, [intensity]);

    useEffect(() => {
      engineRef.current?.setMode(isCelebration, isFinalTen);
    }, [isCelebration, isFinalTen]);

    useImperativeHandle(ref, () => ({
      launchAt: (x: number, y: number) => {
        engineRef.current?.launchAt(x, y);
      },
      launchSalvo: (count = 4) => {
        engineRef.current?.launchSalvo(count);
      },
    }));

    return (
      <canvas
        ref={canvasRef}
        data-testid="fireworks-canvas"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-10 h-full w-full"
      />
    );
  }
);
