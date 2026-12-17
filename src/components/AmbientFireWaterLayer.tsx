import React, {useEffect, useRef} from 'react';

interface EmberParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  alpha: number;
  phase: number;
  kind: 'fire' | 'water' | 'ripple';
  len: number;
}

/**
 * Lightweight, GPU-friendly ambient fire & water motion layer.
 * Keeps the artwork 100% crisp while gently animating embers around the fiery rings
 * and serene bioluminescent ripples along the lower waterfall and ocean horizon.
 */
export const AmbientFireWaterLayer: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      return;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 1.5);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    const fireCount = width < 640 ? 14 : 22;
    const waterMistCount = width < 640 ? 10 : 16;
    const rippleCount = width < 640 ? 8 : 14;

    const particles: EmberParticle[] = [];

    const spawnFire = (randomY = false): EmberParticle => ({
      // Concentrate gently around left crystal orb rings (10%-60%) and sunrise horizon (52%-74%)
      x: width * (0.08 + Math.random() * 0.62),
      y: randomY ? height * (0.18 + Math.random() * 0.68) : height * (0.68 + Math.random() * 0.2),
      vx: (Math.random() - 0.45) * 0.14,
      vy: -(0.16 + Math.random() * 0.28),
      r: 1.1 + Math.random() * 1.9,
      alpha: 0.25 + Math.random() * 0.5,
      phase: Math.random() * Math.PI * 2,
      kind: 'fire',
      len: 0,
    });

    const spawnWaterMist = (randomY = false): EmberParticle => ({
      // Waterfall flow zone on lower left/center
      x: width * (0.1 + Math.random() * 0.46),
      y: randomY ? height * (0.6 + Math.random() * 0.36) : height * (0.58 + Math.random() * 0.12),
      vx: (Math.random() - 0.35) * 0.22,
      vy: 0.22 + Math.random() * 0.32,
      r: 1.2 + Math.random() * 1.8,
      alpha: 0.2 + Math.random() * 0.36,
      phase: Math.random() * Math.PI * 2,
      kind: 'water',
      len: 4 + Math.random() * 8,
    });

    const spawnRipple = (): EmberParticle => ({
      x: width * (0.05 + Math.random() * 0.9),
      y: height * (0.78 + Math.random() * 0.2),
      vx: (Math.random() > 0.5 ? 1 : -1) * (0.12 + Math.random() * 0.22),
      vy: 0,
      r: 1 + Math.random() * 1.2,
      alpha: 0.14 + Math.random() * 0.26,
      phase: Math.random() * Math.PI * 2,
      kind: 'ripple',
      len: 26 + Math.random() * 48,
    });

    for (let i = 0; i < fireCount; i++) particles.push(spawnFire(true));
    for (let i = 0; i < waterMistCount; i++) particles.push(spawnWaterMist(true));
    for (let i = 0; i < rippleCount; i++) particles.push(spawnRipple());

    let lastTime = performance.now();

    const frame = (now: number) => {
      rafId = window.requestAnimationFrame(frame);
      if (now - lastTime < 30) return; // Calm 33fps cap for minimal CPU/battery usage
      const dt = Math.min(2.2, (now - lastTime) / 16.667);
      lastTime = now;

      ctx.clearRect(0, 0, width, height);
      const t = now * 0.001;

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];

        if (p.kind === 'fire') {
          p.x += (p.vx + Math.sin(t * 0.9 + p.phase) * 0.14) * dt;
          p.y += p.vy * dt;
          const pulse = 0.55 + 0.45 * Math.sin(t * 1.8 + p.phase);
          const a = p.alpha * pulse;

          const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 3.4);
          grad.addColorStop(0, `rgba(254, 240, 138, ${a.toFixed(3)})`);
          grad.addColorStop(0.45, `rgba(249, 115, 22, ${(a * 0.65).toFixed(3)})`);
          grad.addColorStop(1, 'rgba(249, 115, 22, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r * 3.4, 0, Math.PI * 2);
          ctx.fill();

          if (p.y < height * 0.1 || p.x < 0 || p.x > width) {
            particles[i] = spawnFire(false);
          }
        } else if (p.kind === 'water') {
          p.x += (p.vx + Math.sin(t * 1.1 + p.phase) * 0.12) * dt;
          p.y += p.vy * dt;
          const pulse = 0.55 + 0.45 * Math.cos(t * 1.5 + p.phase);
          const a = p.alpha * pulse;

          ctx.strokeStyle = `rgba(125, 211, 252, ${a.toFixed(3)})`;
          ctx.lineWidth = p.r * 0.75;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x - p.vx * 5, p.y - p.len);
          ctx.stroke();

          if (p.y > height * 0.96) {
            particles[i] = spawnWaterMist(false);
          }
        } else {
          p.x += p.vx * dt;
          if (p.x < -80) p.x = width + 40;
          if (p.x > width + 80) p.x = -40;
          const wave = 0.45 + 0.55 * Math.sin(t * 1.2 + p.phase);
          const a = p.alpha * wave;
          const isWarm = p.x > width * 0.42 && p.x < width * 0.78;
          const grad = ctx.createLinearGradient(p.x - p.len * 0.5, p.y, p.x + p.len * 0.5, p.y);
          grad.addColorStop(0, 'rgba(56, 189, 248, 0)');
          grad.addColorStop(
            0.5,
            isWarm ? `rgba(253, 224, 71, ${a.toFixed(3)})` : `rgba(125, 211, 252, ${a.toFixed(3)})`,
          );
          grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
          ctx.strokeStyle = grad;
          ctx.lineWidth = p.r;
          ctx.beginPath();
          ctx.moveTo(p.x - p.len * 0.5, p.y);
          ctx.lineTo(p.x + p.len * 0.5, p.y + Math.sin(t + p.phase) * 1.4);
          ctx.stroke();
        }
      }
    };

    rafId = window.requestAnimationFrame(frame);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[1] w-full h-full mix-blend-screen opacity-85"
    />
  );
};
