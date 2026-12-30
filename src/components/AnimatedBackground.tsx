import { useEffect, useRef } from 'react';
import type { BgSpeed, BgTheme } from '../types';

interface ThemeConfig {
  label: string;
  base: string;
  blobA: string;
  blobB: string;
  blobC: string;
  particleColor: string;
  lineColor: string;
  waveColor: string;
  gridColor: string;
  isDark: boolean;
}

export const BG_THEMES: Record<BgTheme, ThemeConfig> = {
  aurora: {
    label: 'Samudra Aurora',
    base: 'linear-gradient(135deg, #091124 0%, #0f1e3d 48%, #0a2433 100%)',
    blobA: 'radial-gradient(circle, rgba(14, 165, 233, 0.52) 0%, rgba(14, 165, 233, 0) 68%)',
    blobB: 'radial-gradient(circle, rgba(16, 185, 129, 0.44) 0%, rgba(16, 185, 129, 0) 68%)',
    blobC: 'radial-gradient(circle, rgba(245, 158, 11, 0.32) 0%, rgba(245, 158, 11, 0) 68%)',
    particleColor: 'rgba(186, 230, 253, 0.72)',
    lineColor: 'rgba(56, 189, 248, 0.22)',
    waveColor: 'rgba(45, 212, 191, 0.16)',
    gridColor: 'rgba(255, 255, 255, 0.04)',
    isDark: true,
  },
  senja: {
    label: 'Senja Cendekia',
    base: 'linear-gradient(135deg, #160f2b 0%, #241438 50%, #2e1824 100%)',
    blobA: 'radial-gradient(circle, rgba(244, 63, 94, 0.46) 0%, rgba(244, 63, 94, 0) 68%)',
    blobB: 'radial-gradient(circle, rgba(245, 158, 11, 0.42) 0%, rgba(245, 158, 11, 0) 68%)',
    blobC: 'radial-gradient(circle, rgba(99, 102, 241, 0.48) 0%, rgba(99, 102, 241, 0) 68%)',
    particleColor: 'rgba(254, 215, 170, 0.72)',
    lineColor: 'rgba(251, 113, 133, 0.22)',
    waveColor: 'rgba(251, 191, 36, 0.14)',
    gridColor: 'rgba(255, 255, 255, 0.04)',
    isDark: true,
  },
  botani: {
    label: 'Botani Terang',
    base: 'linear-gradient(135deg, #eef4fb 0%, #e6f6f3 50%, #fef6e8 100%)',
    blobA: 'radial-gradient(circle, rgba(2, 132, 199, 0.30) 0%, rgba(2, 132, 199, 0) 68%)',
    blobB: 'radial-gradient(circle, rgba(5, 150, 105, 0.28) 0%, rgba(5, 150, 105, 0) 68%)',
    blobC: 'radial-gradient(circle, rgba(217, 119, 6, 0.24) 0%, rgba(217, 119, 6, 0) 68%)',
    particleColor: 'rgba(15, 118, 110, 0.42)',
    lineColor: 'rgba(2, 132, 199, 0.18)',
    waveColor: 'rgba(5, 150, 105, 0.11)',
    gridColor: 'rgba(15, 23, 42, 0.045)',
    isDark: false,
  },
  zamrud: {
    label: 'Zamrud Malam',
    base: 'linear-gradient(135deg, #061b1c 0%, #0a2a29 50%, #0c2238 100%)',
    blobA: 'radial-gradient(circle, rgba(16, 185, 129, 0.48) 0%, rgba(16, 185, 129, 0) 68%)',
    blobB: 'radial-gradient(circle, rgba(14, 165, 233, 0.42) 0%, rgba(14, 165, 233, 0) 68%)',
    blobC: 'radial-gradient(circle, rgba(234, 179, 8, 0.30) 0%, rgba(234, 179, 8, 0) 68%)',
    particleColor: 'rgba(167, 243, 208, 0.7)',
    lineColor: 'rgba(52, 211, 153, 0.22)',
    waveColor: 'rgba(14, 165, 233, 0.16)',
    gridColor: 'rgba(255, 255, 255, 0.04)',
    isDark: true,
  },
};

interface Props {
  theme: BgTheme;
  speed: BgSpeed;
}

interface NodeParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
}

export function AnimatedBackground({ theme, speed }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const cfg = BG_THEMES[theme] ?? BG_THEMES.aurora;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const isPaused = speed === 'jeda' || prefersReduced;
    const speedFactor = speed === 'aktif' ? 1.75 : 0.9;

    let width = 0;
    let height = 0;
    let rafId = 0;
    let phase = 0;
    const nodes: NodeParticle[] = [];

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const targetCount = Math.max(24, Math.min(54, Math.floor((width * height) / 28000)));
      nodes.length = 0;
      for (let i = 0; i < targetCount; i++) {
        nodes.push({
          x: Math.random() * width,
          y: Math.random() * height,
          vx: (Math.random() - 0.5) * 0.45 * speedFactor,
          vy: (Math.random() - 0.5) * 0.45 * speedFactor,
          r: 1.6 + Math.random() * 2.4,
        });
      }
    };

    const drawWaves = () => {
      const waveCount = 2;
      for (let w = 0; w < waveCount; w++) {
        ctx.beginPath();
        const baseY = height * (0.64 + w * 0.14);
        const amp = 26 + w * 14;
        const freq = 0.0022 + w * 0.0009;
        ctx.moveTo(0, height);
        for (let x = 0; x <= width + 32; x += 32) {
          const y = baseY + Math.sin(x * freq + phase * (0.8 + w * 0.45)) * amp;
          ctx.lineTo(x, y);
        }
        ctx.lineTo(width, height);
        ctx.closePath();
        ctx.fillStyle = cfg.waveColor;
        ctx.fill();
      }
    };

    const renderFrame = () => {
      ctx.clearRect(0, 0, width, height);
      drawWaves();

      const maxDist = 148;
      for (let i = 0; i < nodes.length; i++) {
        const a = nodes[i];
        if (!isPaused) {
          a.x += a.vx;
          a.y += a.vy;
          if (a.x < -10) a.x = width + 10;
          if (a.x > width + 10) a.x = -10;
          if (a.y < -10) a.y = height + 10;
          if (a.y > height + 10) a.y = -10;
        }

        for (let j = i + 1; j < nodes.length; j++) {
          const b = nodes[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const dist = Math.hypot(dx, dy);
          if (dist < maxDist) {
            const alpha = (1 - dist / maxDist) * 0.85;
            ctx.strokeStyle = cfg.lineColor;
            ctx.globalAlpha = alpha;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
        }
      }

      ctx.globalAlpha = 1;
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        ctx.beginPath();
        ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
        ctx.fillStyle = cfg.particleColor;
        ctx.fill();
      }

      if (!isPaused) {
        phase += 0.011 * speedFactor;
        rafId = window.requestAnimationFrame(renderFrame);
      }
    };

    resize();
    renderFrame();
    window.addEventListener('resize', resize);

    return () => {
      window.removeEventListener('resize', resize);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [cfg, speed]);

  const speedClass =
    speed === 'aktif' ? 'aurora-speed-aktif' : speed === 'jeda' ? 'aurora-paused' : '';

  return (
    <div
      aria-hidden="true"
      className={`fixed inset-0 -z-10 overflow-hidden pointer-events-none no-print ${speedClass}`}
      style={{ background: cfg.base }}
    >
      {/* Drifting high-contrast aurora fields */}
      <div
        className="aurora-blob-a absolute -top-36 -left-32 w-[62vw] h-[62vw] max-w-[820px] max-h-[820px] rounded-full blur-3xl opacity-90"
        style={{ background: cfg.blobA }}
      />
      <div
        className="aurora-blob-b absolute top-1/4 -right-36 w-[56vw] h-[56vw] max-w-[760px] max-h-[760px] rounded-full blur-3xl opacity-90"
        style={{ background: cfg.blobB }}
      />
      <div
        className="aurora-blob-c absolute -bottom-44 left-1/4 w-[60vw] h-[60vw] max-w-[780px] max-h-[780px] rounded-full blur-3xl opacity-85"
        style={{ background: cfg.blobC }}
      />

      {/* Subtle architectural grid texture */}
      <div
        className="absolute inset-0"
        style={{
          backgroundImage: `linear-gradient(to right, ${cfg.gridColor} 1px, transparent 1px), linear-gradient(to bottom, ${cfg.gridColor} 1px, transparent 1px)`,
          backgroundSize: '48px 48px',
        }}
      />

      {/* Animated canvas constellation & flowing wave ribbons */}
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />
    </div>
  );
}
