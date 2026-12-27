import type { FireworkIntensity } from '../data/presets';

type ShellStyle = 'chrysanthemum' | 'willow' | 'peony' | 'brocade' | 'doubleRing';

interface SparkPalette {
  name: string;
  primary: string;
  secondary: string;
  core: string;
  glowRgb: string;
}

const GALA_PALETTES: SparkPalette[] = [
  {
    name: 'champagne',
    primary: '#F3DC99',
    secondary: '#D4AF37',
    core: '#FFFBF0',
    glowRgb: '229, 198, 120',
  },
  {
    name: 'ivoryGold',
    primary: '#FFF6E0',
    secondary: '#E6B86A',
    core: '#FFFFFF',
    glowRgb: '245, 224, 178',
  },
  {
    name: 'roseGold',
    primary: '#F5C4B8',
    secondary: '#D98A7C',
    core: '#FFF5F2',
    glowRgb: '235, 168, 152',
  },
  {
    name: 'amberRuby',
    primary: '#F7A972',
    secondary: '#C95A49',
    core: '#FFF2E6',
    glowRgb: '225, 128, 92',
  },
  {
    name: 'starlightSilver',
    primary: '#E8EDF5',
    secondary: '#A8B9D6',
    core: '#FFFFFF',
    glowRgb: '188, 206, 232',
  },
];

interface Rocket {
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetY: number;
  palette: SparkPalette;
  style: ShellStyle;
  trail: Array<{ x: number; y: number }>;
  exploded: boolean;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  drag: number;
  gravity: number;
  alpha: number;
  decay: number;
  size: number;
  color: string;
  coreColor: string;
  twinkle: boolean;
  twinklePhase: number;
  trail: Array<{ x: number; y: number }>;
  maxTrail: number;
}

interface SkyFlash {
  x: number;
  y: number;
  radius: number;
  alpha: number;
  rgb: string;
}

interface Shockwave {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
  color: string;
}

interface AmbientMote {
  x: number;
  y: number;
  vy: number;
  vx: number;
  size: number;
  alpha: number;
  phase: number;
}

interface ConfettiPiece {
  x: number;
  y: number;
  vx: number;
  vy: number;
  width: number;
  height: number;
  rotation: number;
  rotationSpeed: number;
  swayPhase: number;
  swaySpeed: number;
  color: string;
  alpha: number;
}

const CONFETTI_COLORS = ['#F3DC99', '#D4AF37', '#FFF6E0', '#E8B87D', '#E6B8A2', '#F8F4EC'];

export interface FireworksControllerOptions {
  onBurst?: (intensity: number) => void;
}

const INTENSITY_CONFIG: Record<FireworkIntensity, { intervalMin: number; intervalMax: number; maxActiveRockets: number }> = {
  tenang: { intervalMin: 1850, intervalMax: 3400, maxActiveRockets: 2 },
  meriah: { intervalMin: 950, intervalMax: 1900, maxActiveRockets: 4 },
  puncak: { intervalMin: 460, intervalMax: 980, maxActiveRockets: 7 },
};

const MAX_PARTICLES = 760;

export class FireworksEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private width = 1;
  private height = 1;
  private dpr = 1;
  private rafId: number | null = null;
  private lastTime = 0;
  private nextLaunchAt = 0;
  private intensity: FireworkIntensity = 'meriah';
  private isCelebration = false;
  private isFinalTen = false;
  private reducedMotion = false;
  private onBurst?: (intensity: number) => void;

  private rockets: Rocket[] = [];
  private particles: Particle[] = [];
  private flashes: SkyFlash[] = [];
  private shockwaves: Shockwave[] = [];
  private motes: AmbientMote[] = [];
  private confetti: ConfettiPiece[] = [];
  private activeBurstCount = 0;
  private pendingTimers: number[] = [];

  constructor(canvas: HTMLCanvasElement, options: FireworksControllerOptions = {}) {
    this.canvas = canvas;
    const context = canvas.getContext('2d', { alpha: true });
    if (!context) {
      throw new Error('Canvas 2D context is not available');
    }
    this.ctx = context;
    this.onBurst = options.onBurst;
    this.reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    this.resize();
    this.initAmbientMotes();
  }

  public getBurstCount(): number {
    return this.activeBurstCount;
  }

  public setIntensity(intensity: FireworkIntensity): void {
    this.intensity = intensity;
  }

  public setMode(isCelebration: boolean, isFinalTen: boolean): void {
    const enteringCelebration = isCelebration && !this.isCelebration;
    this.isCelebration = isCelebration;
    this.isFinalTen = isFinalTen;
    if (enteringCelebration) {
      this.spawnConfettiWave(68);
      this.launchSalvo(6);
    } else if (!isCelebration && this.confetti.length > 0) {
      this.confetti = [];
    }
  }

  public resize(): void {
    const rect = this.canvas.getBoundingClientRect();
    this.width = Math.max(1, rect.width || window.innerWidth);
    this.height = Math.max(1, rect.height || window.innerHeight);
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  private schedule(fn: () => void, delayMs: number): void {
    const id = window.setTimeout(() => {
      this.pendingTimers = this.pendingTimers.filter((t) => t !== id);
      if (this.rafId !== null) fn();
    }, delayMs);
    this.pendingTimers.push(id);
  }

  public start(): void {
    if (this.rafId !== null) return;
    this.lastTime = performance.now();
    this.nextLaunchAt = this.lastTime + 450;

    // Launch an inviting opening pair in the upper sky flanking the hotel tower
    if (!this.reducedMotion) {
      this.launchTo(this.width * 0.19, this.height * 0.22);
      this.schedule(() => this.launchTo(this.width * 0.80, this.height * 0.18), 280);
      this.schedule(() => this.launchTo(this.width * 0.56, this.height * 0.15), 720);
    }

    const tick = (now: number) => {
      const dt = Math.min((now - this.lastTime) / 1000, 0.05);
      this.lastTime = now;
      this.update(now, dt);
      this.render();
      this.rafId = window.requestAnimationFrame(tick);
    };

    this.rafId = window.requestAnimationFrame(tick);
  }

  public stop(): void {
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    for (const id of this.pendingTimers) {
      window.clearTimeout(id);
    }
    this.pendingTimers = [];
  }

  public launchAt(targetX: number, targetY: number): void {
    const clampedY = Math.min(Math.max(targetY, this.height * 0.1), this.height * 0.65);
    this.launchTo(targetX, clampedY);
  }

  public launchSalvo(count = 3): void {
    const safeCount = Math.min(Math.max(1, count), 7);
    for (let i = 0; i < safeCount; i++) {
      const spread = safeCount === 1 ? 0.5 : 0.14 + (i / (safeCount - 1)) * 0.72;
      const jitterX = (Math.random() - 0.5) * this.width * 0.08;
      const targetX = this.width * spread + jitterX;
      const targetY = this.height * (0.14 + Math.random() * 0.28);
      this.schedule(() => this.launchTo(targetX, targetY), i * 160);
    }
  }

  private initAmbientMotes(): void {
    this.motes = [];
    const count = 26;
    for (let i = 0; i < count; i++) {
      this.motes.push({
        x: Math.random() * this.width,
        y: Math.random() * this.height,
        vx: (Math.random() - 0.5) * 8,
        vy: -4 - Math.random() * 9,
        size: 0.9 + Math.random() * 1.4,
        alpha: 0.15 + Math.random() * 0.35,
        phase: Math.random() * Math.PI * 2,
      });
    }
  }

  private spawnConfettiWave(count: number): void {
    if (this.reducedMotion) return;
    const cap = 96;
    for (let i = 0; i < count && this.confetti.length < cap; i++) {
      this.confetti.push({
        x: Math.random() * this.width,
        y: -20 - Math.random() * this.height * 0.65,
        vx: (Math.random() - 0.5) * 28,
        vy: 42 + Math.random() * 58,
        width: 4 + Math.random() * 5,
        height: 8 + Math.random() * 7,
        rotation: Math.random() * Math.PI * 2,
        rotationSpeed: (Math.random() - 0.5) * 4.2,
        swayPhase: Math.random() * Math.PI * 2,
        swaySpeed: 1.6 + Math.random() * 1.8,
        color: CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)],
        alpha: 0.72 + Math.random() * 0.25,
      });
    }
  }

  private pickPalette(): SparkPalette {
    // Heavily favor champagne gold and ivory so the aesthetic stays regal and cohesive
    const roll = Math.random();
    if (roll < 0.36) return GALA_PALETTES[0];
    if (roll < 0.60) return GALA_PALETTES[1];
    if (roll < 0.76) return GALA_PALETTES[2];
    if (roll < 0.89) return GALA_PALETTES[3];
    return GALA_PALETTES[4];
  }

  private pickStyle(): ShellStyle {
    const styles: ShellStyle[] = ['chrysanthemum', 'willow', 'peony', 'brocade', 'doubleRing'];
    return styles[Math.floor(Math.random() * styles.length)];
  }

  private launchTo(targetX: number, targetY: number): void {
    const startX = targetX + (Math.random() - 0.5) * 110;
    const startY = this.height + 10;
    const gravity = 280;
    const dy = Math.max(80, startY - targetY);
    const vy = -Math.sqrt(2 * gravity * dy);
    const flightTime = Math.abs(vy) / gravity;
    const vx = (targetX - startX) / Math.max(0.35, flightTime);

    this.rockets.push({
      x: startX,
      y: startY,
      vx,
      vy,
      targetY,
      palette: this.pickPalette(),
      style: this.pickStyle(),
      trail: [],
      exploded: false,
    });
  }

  private explode(rocket: Rocket): void {
    this.activeBurstCount += 1;
    const { x, y, palette, style } = rocket;

    this.flashes.push({
      x,
      y,
      radius: 170 + Math.random() * 90,
      alpha: 0.24,
      rgb: palette.glowRgb,
    });

    this.shockwaves.push({
      x,
      y,
      radius: 6,
      maxRadius: style === 'willow' ? 115 : 88,
      alpha: 0.32,
      color: palette.primary,
    });

    if (this.onBurst) {
      this.onBurst(style === 'brocade' || style === 'willow' ? 0.9 : 0.65);
    }

    const available = MAX_PARTICLES - this.particles.length;
    if (available <= 0) return;

    const pushSpark = (
      angle: number,
      speed: number,
      overrides: Partial<Particle> = {}
    ) => {
      if (this.particles.length >= MAX_PARTICLES) return;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        drag: 0.968,
        gravity: 96,
        alpha: 1,
        decay: 0.42 + Math.random() * 0.28,
        size: 1.7 + Math.random() * 1.1,
        color: palette.primary,
        coreColor: palette.core,
        twinkle: Math.random() < 0.45,
        twinklePhase: Math.random() * Math.PI * 2,
        trail: [],
        maxTrail: 5,
        ...overrides,
      });
    };

    const baseScale = Math.min(this.width, this.height) < 600 ? 0.72 : 1;

    switch (style) {
      case 'chrysanthemum': {
        const count = Math.min(available, 78);
        for (let i = 0; i < count; i++) {
          const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.08;
          const speed = (155 + Math.random() * 75) * baseScale;
          pushSpark(angle, speed, {
            drag: 0.965,
            gravity: 88,
            decay: 0.48 + Math.random() * 0.24,
            maxTrail: 6,
            color: i % 3 === 0 ? palette.secondary : palette.primary,
          });
        }
        break;
      }
      case 'willow': {
        const count = Math.min(available, 68);
        for (let i = 0; i < count; i++) {
          const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.14;
          const speed = (115 + Math.random() * 68) * baseScale;
          pushSpark(angle, speed, {
            drag: 0.955,
            gravity: 118,
            decay: 0.30 + Math.random() * 0.16,
            size: 1.5 + Math.random() * 0.9,
            maxTrail: 8,
            twinkle: true,
            color: palette.secondary,
          });
        }
        break;
      }
      case 'doubleRing': {
        const outer = Math.min(available, 46);
        for (let i = 0; i < outer; i++) {
          const angle = (Math.PI * 2 * i) / outer;
          pushSpark(angle, 195 * baseScale, {
            drag: 0.967,
            gravity: 72,
            decay: 0.52,
            maxTrail: 5,
            color: palette.primary,
          });
        }
        const inner = Math.min(MAX_PARTICLES - this.particles.length, 28);
        for (let i = 0; i < inner; i++) {
          const angle = (Math.PI * 2 * i) / inner + 0.06;
          pushSpark(angle, 112 * baseScale, {
            drag: 0.964,
            gravity: 76,
            decay: 0.62,
            maxTrail: 4,
            color: palette.core,
          });
        }
        break;
      }
      case 'brocade': {
        const count = Math.min(available, 86);
        for (let i = 0; i < count; i++) {
          const angle = Math.random() * Math.PI * 2;
          const speed = (60 + Math.random() * 195) * baseScale;
          pushSpark(angle, speed, {
            drag: 0.958,
            gravity: 108,
            decay: 0.36 + Math.random() * 0.25,
            size: 1.6 + Math.random() * 1.4,
            maxTrail: 6,
            twinkle: true,
            color: i % 2 === 0 ? '#F7DE99' : palette.secondary,
          });
        }
        break;
      }
      case 'peony':
      default: {
        const count = Math.min(available, 64);
        for (let i = 0; i < count; i++) {
          const angle = Math.random() * Math.PI * 2;
          const speed = (85 + Math.random() * 135) * baseScale;
          pushSpark(angle, speed, {
            drag: 0.97,
            gravity: 92,
            decay: 0.52 + Math.random() * 0.28,
            maxTrail: 4,
            color: Math.random() < 0.3 ? palette.core : palette.primary,
          });
        }
        break;
      }
    }
  }

  private update(now: number, dt: number): void {
    // Update ambient golden dust motes
    for (const mote of this.motes) {
      mote.x += mote.vx * dt;
      mote.y += mote.vy * dt;
      mote.phase += dt * 1.4;
      if (mote.y < -10) {
        mote.y = this.height + 10;
        mote.x = Math.random() * this.width;
      }
      if (mote.x < -10) mote.x = this.width + 10;
      if (mote.x > this.width + 10) mote.x = -10;
    }

    // Update falling golden confetti exclusively in celebration mode
    if (this.isCelebration && !this.reducedMotion) {
      if (this.confetti.length < 72) {
        this.spawnConfettiWave(1);
      }
      for (let i = this.confetti.length - 1; i >= 0; i--) {
        const c = this.confetti[i];
        c.swayPhase += c.swaySpeed * dt;
        c.x += (c.vx + Math.sin(c.swayPhase) * 26) * dt;
        c.y += c.vy * dt;
        c.rotation += c.rotationSpeed * dt;
        if (c.y > this.height + 24) {
          c.y = -18 - Math.random() * 40;
          c.x = Math.random() * this.width;
        }
      }
    }

    // Automatic shell scheduling
    if (!this.reducedMotion && now >= this.nextLaunchAt) {
      const cfg = INTENSITY_CONFIG[this.intensity];
      const multiplier = this.isCelebration ? 0.52 : this.isFinalTen ? 0.65 : 1;
      const cap = this.isCelebration
        ? Math.max(cfg.maxActiveRockets, 6)
        : cfg.maxActiveRockets;

      if (this.rockets.length < cap) {
        // Favor left and right sky flanks in the upper third so bursts frame the countdown elegantly
        const zone = Math.random();
        const x =
          zone < 0.42
            ? this.width * (0.1 + Math.random() * 0.24)
            : zone < 0.84
              ? this.width * (0.66 + Math.random() * 0.24)
              : this.width * (0.36 + Math.random() * 0.28);
        const y = this.height * (0.1 + Math.random() * 0.2);
        this.launchTo(x, y);
        if (this.isCelebration && Math.random() < 0.5) {
          this.launchTo(this.width * (0.12 + Math.random() * 0.76), this.height * (0.1 + Math.random() * 0.22));
        }
      }

      const span = (cfg.intervalMax - cfg.intervalMin) * multiplier;
      this.nextLaunchAt = now + cfg.intervalMin * multiplier + Math.random() * span;
    }

    // Update rockets
    const rocketGravity = 280;
    for (let i = this.rockets.length - 1; i >= 0; i--) {
      const r = this.rockets[i];
      r.trail.push({ x: r.x, y: r.y });
      if (r.trail.length > 10) r.trail.shift();

      r.x += r.vx * dt;
      r.y += r.vy * dt;
      r.vy += rocketGravity * dt;

      if (r.vy >= -12 || r.y <= r.targetY) {
        r.exploded = true;
        this.explode(r);
        this.rockets.splice(i, 1);
      }
    }

    // Update particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.trail.push({ x: p.x, y: p.y });
      if (p.trail.length > p.maxTrail) p.trail.shift();

      const dragStep = Math.pow(p.drag, dt * 60);
      p.vx *= dragStep;
      p.vy *= dragStep;
      p.vy += p.gravity * dt;

      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.alpha -= p.decay * dt;
      p.twinklePhase += dt * 18;

      if (p.alpha <= 0.015 || p.y > this.height + 40) {
        this.particles.splice(i, 1);
      }
    }

    // Update sky flashes
    for (let i = this.flashes.length - 1; i >= 0; i--) {
      const f = this.flashes[i];
      f.alpha -= dt * 0.65;
      if (f.alpha <= 0.01) {
        this.flashes.splice(i, 1);
      }
    }

    // Update shockwaves
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const s = this.shockwaves[i];
      s.radius += (s.maxRadius - s.radius) * Math.min(1, dt * 5.2);
      s.alpha -= dt * 0.85;
      if (s.alpha <= 0.01) {
        this.shockwaves.splice(i, 1);
      }
    }
  }

  private render(): void {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);

    // Subtle rising golden motes
    ctx.save();
    for (const mote of this.motes) {
      const pulse = 0.65 + 0.35 * Math.sin(mote.phase);
      ctx.globalAlpha = mote.alpha * pulse;
      ctx.fillStyle = '#F3DC99';
      ctx.beginPath();
      ctx.arc(mote.x, mote.y, mote.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    // Sky ambient bloom from shell bursts
    for (const flash of this.flashes) {
      if (flash.alpha < 0.03) continue;
      const gradient = ctx.createRadialGradient(
        flash.x,
        flash.y,
        0,
        flash.x,
        flash.y,
        flash.radius
      );
      gradient.addColorStop(0, `rgba(${flash.rgb}, ${(flash.alpha * 1.15).toFixed(3)})`);
      gradient.addColorStop(1, `rgba(${flash.rgb}, 0)`);
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(flash.x, flash.y, flash.radius, 0, Math.PI * 2);
      ctx.fill();
    }

    // Faint expanding shockwave halos
    for (const wave of this.shockwaves) {
      ctx.globalAlpha = Math.max(0, wave.alpha);
      ctx.strokeStyle = wave.color;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.arc(wave.x, wave.y, wave.radius, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Rocket ascent trails
    ctx.lineCap = 'round';
    for (const r of this.rockets) {
      if (r.trail.length > 1) {
        ctx.beginPath();
        ctx.moveTo(r.trail[0].x, r.trail[0].y);
        for (let i = 1; i < r.trail.length; i++) {
          ctx.lineTo(r.trail[i].x, r.trail[i].y);
        }
        ctx.strokeStyle = 'rgba(243, 220, 153, 0.55)';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      ctx.fillStyle = '#FFF9E8';
      ctx.beginPath();
      ctx.arc(r.x, r.y, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Burst sparks & shimmering tails
    for (const p of this.particles) {
      const shimmer = p.twinkle ? 0.55 + 0.45 * Math.sin(p.twinklePhase) : 1;
      const alpha = Math.max(0, p.alpha * shimmer);
      if (alpha < 0.02) continue;

      if (p.trail.length > 1) {
        ctx.globalAlpha = alpha * 0.58;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = Math.max(0.8, p.size * 0.72);
        ctx.beginPath();
        ctx.moveTo(p.trail[0].x, p.trail[0].y);
        for (let i = 1; i < p.trail.length; i++) {
          ctx.lineTo(p.trail[i].x, p.trail[i].y);
        }
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
      }

      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.coreColor;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * 0.78, 0, Math.PI * 2);
      ctx.fill();

      ctx.globalAlpha = alpha * 0.42;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * 2.1, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();

    // Cascading golden metallic confetti ribbons during midnight celebration
    if (this.confetti.length > 0) {
      ctx.save();
      for (const c of this.confetti) {
        const flipScale = Math.cos(c.swayPhase * 1.6);
        ctx.save();
        ctx.translate(c.x, c.y);
        ctx.rotate(c.rotation);
        ctx.scale(1, Math.max(0.22, Math.abs(flipScale)));
        ctx.globalAlpha = c.alpha * (0.65 + 0.35 * Math.abs(flipScale));
        ctx.fillStyle = c.color;
        ctx.fillRect(-c.width / 2, -c.height / 2, c.width, c.height);
        ctx.restore();
      }
      ctx.restore();
    }
  }
}
