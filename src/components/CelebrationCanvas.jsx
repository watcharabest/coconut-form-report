// src/components/CelebrationCanvas.jsx
import { useEffect, useRef } from 'react';

const FIREWORK_COLORS = ['#FBBF24', '#FDE68A', '#FEFCE8', '#34D399'];

export default function CelebrationCanvas({ active = false, replayKey = 0 }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!active || !canvas) return undefined;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) return undefined;

    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    const width = canvas.clientWidth || 390;
    const height = canvas.clientHeight || 720;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // 4 staggered launches from bottom-left and bottom-right corners
    const launches = [
      { delay: 0.0, sx: width * 0.14, tx: width * 0.24, ty: height * 0.24, color: FIREWORK_COLORS[0] },
      { delay: 0.22, sx: width * 0.86, tx: width * 0.76, ty: height * 0.22, color: FIREWORK_COLORS[3] },
      { delay: 0.58, sx: width * 0.2, tx: width * 0.3, ty: height * 0.34, color: FIREWORK_COLORS[1] },
      { delay: 0.82, sx: width * 0.8, tx: width * 0.72, ty: height * 0.3, color: FIREWORK_COLORS[2] },
    ].map((l) => ({ ...l, launched: false, burst: false, x: l.sx, y: height + 10, trail: [] }));

    const sparks = [];
    const startTime = performance.now();
    let lastTime = startTime;
    let rafId = null;

    const spawnBurst = (bx, by, primaryColor) => {
      const count = 42;
      for (let i = 0; i < count; i += 1) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.16;
        const speed = 65 + Math.random() * 145;
        const color = i % 3 === 0 ? FIREWORK_COLORS[i % FIREWORK_COLORS.length] : primaryColor;
        sparks.push({
          x: bx,
          y: by,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          size: 1.5 + Math.random() * 1.8,
          alpha: 1,
          decay: 0.58 + Math.random() * 0.42,
          color,
          twinkle: Math.random() * Math.PI * 2,
        });
      }
    };

    const step = (now) => {
      const elapsed = (now - startTime) / 1000;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      ctx.clearRect(0, 0, width, height);

      let anyActive = false;

      // Update & draw rising rocket trails
      for (let i = 0; i < launches.length; i += 1) {
        const l = launches[i];
        if (elapsed < l.delay) {
          anyActive = true;
          continue;
        }
        if (l.burst) continue;

        anyActive = true;
        const travelDur = 0.46;
        const t = Math.min(1, (elapsed - l.delay) / travelDur);
        const ease = 1 - Math.pow(1 - t, 2.2);
        l.x = l.sx + (l.tx - l.sx) * ease;
        l.y = height + (l.ty - height) * ease;
        l.trail.push({ x: l.x, y: l.y });
        if (l.trail.length > 8) l.trail.shift();

        // Glowing launch trail
        for (let j = 0; j < l.trail.length; j += 1) {
          const pt = l.trail[j];
          const a = ((j + 1) / l.trail.length) * 0.7;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 1.8 * ((j + 1) / l.trail.length), 0, Math.PI * 2);
          ctx.fillStyle = `rgba(253, 230, 138, ${a})`;
          ctx.fill();
        }

        if (t >= 1) {
          l.burst = true;
          spawnBurst(l.tx, l.ty, l.color);
        }
      }

      // Update & draw radial sparks
      let sIdx = 0;
      while (sIdx < sparks.length) {
        const s = sparks[sIdx];
        s.vx *= 0.965;
        s.vy = s.vy * 0.965 + 150 * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.alpha -= s.decay * dt;
        s.twinkle += dt * 16;

        if (s.alpha <= 0.02) {
          const last = sparks.length - 1;
          if (sIdx !== last) sparks[sIdx] = sparks[last];
          sparks.pop();
          continue;
        }

        anyActive = true;
        const twinkleFactor = 0.72 + 0.28 * Math.sin(s.twinkle);
        ctx.globalAlpha = Math.max(0, s.alpha * twinkleFactor);
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
        ctx.fill();
        sIdx += 1;
      }

      ctx.globalAlpha = 1;

      if (anyActive && elapsed < 3.2) {
        rafId = window.requestAnimationFrame(step);
      } else {
        ctx.clearRect(0, 0, width, height);
        rafId = null;
      }
    };

    rafId = window.requestAnimationFrame(step);
    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, [active, replayKey]);

  if (!active) return null;

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 w-full h-full pointer-events-none z-0"
      aria-hidden="true"
    />
  );
}
