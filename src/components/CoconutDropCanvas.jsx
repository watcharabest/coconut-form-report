// src/components/CoconutDropCanvas.jsx
import { useEffect, useRef } from 'react';

const MAX_VISUAL_COCONUTS = 65;

function createParticles(count, width, height, settled = false) {
  const radius = Math.max(8, Math.min(12.5, width / 30));
  const particles = [];

  for (let i = 0; i < count; i += 1) {
    const cols = Math.max(1, Math.floor((width - radius * 2) / (radius * 2.05)));
    const row = Math.floor(i / cols);
    const col = i % cols;
    const rowShift = row % 2 === 1 ? radius * 0.95 : 0;
    const seededJitter = Math.sin(i * 12.9898) * radius * 0.45;
    const xBase = radius + col * radius * 2.05 + rowShift + seededJitter;
    const x = Math.max(radius, Math.min(width - radius, xBase));

    const targetY = height - radius - row * (radius * 1.72);
    const y = settled
      ? Math.max(radius, targetY)
      : -radius * 2 - (i % 9) * radius * 1.4 - Math.floor(i / 9) * radius * 3.8;

    particles.push({
      x,
      y,
      vx: settled ? 0 : Math.cos(i * 78.233) * 0.65,
      vy: settled ? 0 : 0.4,
      r: radius * (0.94 + ((i * 17) % 11) * 0.012),
      rot: ((i * 37) % 360) * (Math.PI / 180),
      vrot: settled ? 0 : ((i % 2 === 0 ? 1 : -1) * 0.03),
      delayFrames: settled ? 0 : Math.floor((i / count) * 58),
    });
  }

  return particles;
}

function drawCoconut(ctx, p) {
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.rot);

  // Organic husk body
  ctx.beginPath();
  ctx.arc(0, 0, p.r, 0, Math.PI * 2);
  ctx.fillStyle = '#2D6A4F';
  ctx.fill();

  // Subtle darker contour
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = '#1B4332';
  ctx.stroke();

  // Soft cream highlight
  ctx.beginPath();
  ctx.arc(-p.r * 0.32, -p.r * 0.32, p.r * 0.28, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(216, 243, 220, 0.38)';
  ctx.fill();

  // Three minimalist coconut pores
  ctx.fillStyle = '#1B4332';
  const poreR = Math.max(1.1, p.r * 0.12);
  ctx.beginPath();
  ctx.arc(p.r * 0.18, p.r * 0.12, poreR, 0, Math.PI * 2);
  ctx.arc(p.r * 0.38, p.r * 0.28, poreR, 0, Math.PI * 2);
  ctx.arc(p.r * 0.12, p.r * 0.36, poreR, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

export default function CoconutDropCanvas({ totalUnits = 0, replayKey = 0 }) {
  const canvasRef = useRef(null);

  const safeUnits = Math.max(0, Math.round(Number(totalUnits) || 0));
  const visualCount =
    safeUnits <= 0 ? 0 : Math.min(MAX_VISUAL_COCONUTS, Math.max(12, safeUnits));
  const unitsPerVisual =
    visualCount > 0 ? Math.max(1, Math.round(safeUnits / visualCount)) : 0;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || visualCount === 0) return undefined;

    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    const width = canvas.clientWidth || 320;
    const height = canvas.clientHeight || 168;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const particles = createParticles(visualCount, width, height, prefersReducedMotion);

    const render = () => {
      ctx.clearRect(0, 0, width, height);
      for (let i = 0; i < particles.length; i += 1) {
        drawCoconut(ctx, particles[i]);
      }
    };

    if (prefersReducedMotion) {
      render();
      return undefined;
    }

    let rafId = null;
    let frame = 0;
    const gravity = 0.42;
    const damping = 0.28;
    const maxFrames = 175; // ~2.9s max to guarantee idle battery stop

    const step = () => {
      frame += 1;
      let totalKinetic = 0;

      for (let i = 0; i < particles.length; i += 1) {
        const p = particles[i];
        if (frame < p.delayFrames) continue;

        p.vy += gravity;
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vrot;

        // Walls
        if (p.x - p.r < 0) {
          p.x = p.r;
          p.vx = Math.abs(p.vx) * 0.45;
        } else if (p.x + p.r > width) {
          p.x = width - p.r;
          p.vx = -Math.abs(p.vx) * 0.45;
        }

        // Floor
        if (p.y + p.r > height) {
          p.y = height - p.r;
          if (Math.abs(p.vy) > 0.7) {
            p.vy = -p.vy * damping;
          } else {
            p.vy = 0;
          }
          p.vx *= 0.78;
          p.vrot *= 0.72;
        }

        totalKinetic += Math.abs(p.vx) + Math.abs(p.vy);
      }

      // Pairwise collision stacking (2 gentle passes for crisp pile)
      for (let pass = 0; pass < 2; pass += 1) {
        for (let i = 0; i < particles.length; i += 1) {
          const a = particles[i];
          if (frame < a.delayFrames) continue;
          for (let j = i + 1; j < particles.length; j += 1) {
            const b = particles[j];
            if (frame < b.delayFrames) continue;
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const distSq = dx * dx + dy * dy;
            const minDist = a.r + b.r;
            if (distSq > 0 && distSq < minDist * minDist) {
              const dist = Math.sqrt(distSq);
              const nx = dx / dist;
              const ny = dy / dist;
              const overlap = (minDist - dist) * 0.5;
              a.x -= nx * overlap;
              a.y -= ny * overlap;
              b.x += nx * overlap;
              b.y += ny * overlap;

              // Clamp floor/walls after push
              if (a.y + a.r > height) a.y = height - a.r;
              if (b.y + b.r > height) b.y = height - b.r;
              if (a.x - a.r < 0) a.x = a.r;
              if (a.x + a.r > width) a.x = width - a.r;
              if (b.x - b.r < 0) b.x = b.r;
              if (b.x + b.r > width) b.x = width - b.r;

              const rvx = b.vx - a.vx;
              const rvy = b.vy - a.vy;
              const velAlongNormal = rvx * nx + rvy * ny;
              if (velAlongNormal < 0) {
                const imp = velAlongNormal * 0.55;
                a.vx += imp * nx * 0.7;
                a.vy += imp * ny * 0.7;
                b.vx -= imp * nx * 0.7;
                b.vy -= imp * ny * 0.7;
              }
            }
          }
        }
      }

      render();

      const allStarted = frame > 62;
      if (!allStarted || (totalKinetic > 4.5 && frame < maxFrames)) {
        rafId = window.requestAnimationFrame(step);
      }
    };

    rafId = window.requestAnimationFrame(step);
    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, [visualCount, replayKey]);

  if (visualCount === 0) return null;

  return (
    <div className="w-full space-y-1.5">
      <canvas
        ref={canvasRef}
        className="w-full h-[156px] rounded-2xl bg-white/5 border border-white/10 block"
        aria-label={`ภาพจำลองมะพร้าว ${visualCount} ลูก`}
      />
      <p className="text-xs text-emerald-200/80 text-center tabular-nums">
        มะพร้าว 1 ลูกในภาพ = ~{unitsPerVisual.toLocaleString('th-TH')} ลูกจริง
      </p>
    </div>
  );
}
