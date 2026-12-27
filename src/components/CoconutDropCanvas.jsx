// src/components/CoconutDropCanvas.jsx
import { useEffect, useRef } from 'react';

const COCONUT_SHADES = ['#1B4332', '#2D6A4F', '#40916C', '#74C69D'];
const HIGHLIGHT_COLOR = 'rgba(216, 243, 220, 0.42)';
const MAX_DURATION_SEC = 6.5;
const MIN_DURATION_SEC = 0.8;

function computeEffectiveRate(totalUnits, requestedRate) {
  if (totalUnits <= 0) return requestedRate;
  const duration = totalUnits / requestedRate;
  if (duration > MAX_DURATION_SEC) {
    return Math.ceil(totalUnits / MAX_DURATION_SEC);
  }
  if (duration < MIN_DURATION_SEC) {
    return Math.max(1, totalUnits / MIN_DURATION_SEC);
  }
  return requestedRate;
}

function stampCoconut(ctx, x, y, r, shadeIndex) {
  ctx.fillStyle = COCONUT_SHADES[shadeIndex];
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();

  if (r >= 2.5) {
    ctx.fillStyle = HIGHLIGHT_COLOR;
    ctx.beginPath();
    ctx.arc(x - r * 0.3, y - r * 0.3, r * 0.28, 0, Math.PI * 2);
    ctx.fill();
  }
}

export default function CoconutDropCanvas({
  totalUnits = 0,
  ratePerSecond = 10000,
  replayKey = 0,
  onCountUpdate,
}) {
  const canvasRef = useRef(null);
  const onCountUpdateRef = useRef(onCountUpdate);

  useEffect(() => {
    onCountUpdateRef.current = onCountUpdate;
  }, [onCountUpdate]);

  const safeUnits = Math.max(0, Math.round(Number(totalUnits) || 0));
  const effectiveRate = computeEffectiveRate(safeUnits, Math.max(1, ratePerSecond));
  const rateLabel = Math.round(effectiveRate).toLocaleString('th-TH');

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || safeUnits === 0) return undefined;

    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    const logicalWidth = Math.max(200, canvas.clientWidth || 320);
    const logicalHeight = Math.max(120, canvas.clientHeight || 168);
    const dpr = window.devicePixelRatio || 1;

    canvas.width = Math.floor(logicalWidth * dpr);
    canvas.height = Math.floor(logicalHeight * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Offscreen baked layer for all settled coconuts
    const settledCanvas = document.createElement('canvas');
    settledCanvas.width = canvas.width;
    settledCanvas.height = canvas.height;
    const settledCtx = settledCanvas.getContext('2d');
    if (!settledCtx) return undefined;
    settledCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Auto-scaled radius targeting ~52% area coverage
    const radius = Math.max(
      1.1,
      Math.min(
        6.5,
        Math.sqrt((logicalWidth * logicalHeight * 0.52) / Math.max(1, safeUnits * Math.PI))
      )
    );

    const cols = Math.ceil(logicalWidth);
    const heightMap = new Float32Array(cols);
    const maxPileHeight = logicalHeight - radius * 2.2;

    // Calibrated area per coconut so pile visibly rises bottom-to-top to ~60-65% max height
    const rawArea = Math.PI * radius * radius * 1.15;
    const targetFillArea = logicalWidth * maxPileHeight * 0.72;
    const areaPerCoconut = Math.min(rawArea, targetFillArea / Math.max(1, safeUnits));
    const spread = Math.max(1, Math.round(radius * 1.2));

    const settleAt = (rawX, shadeIndex) => {
      let col = Math.max(0, Math.min(cols - 1, Math.round(rawX)));

      // 1-step natural slope roll check
      if (col > 0 && heightMap[col - 1] < heightMap[col] - radius) {
        col -= 1;
      } else if (col + 1 < cols && heightMap[col + 1] < heightMap[col] - radius) {
        col += 1;
      }

      const currentH = heightMap[col];
      const settleY = Math.max(radius, logicalHeight - currentH - radius * 0.5);
      stampCoconut(settledCtx, col, settleY, radius, shadeIndex);

      const start = Math.max(0, col - spread);
      const end = Math.min(cols - 1, col + spread);
      const span = end - start + 1;
      const dh = areaPerCoconut / span;

      for (let c = start; c <= end; c += 1) {
        const nextH = heightMap[c] + dh;
        heightMap[c] = nextH > maxPileHeight ? maxPileHeight : nextH;
      }
    };

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion) {
      for (let i = 0; i < safeUnits; i += 1) {
        const x = ((i * 2654435761) >>> 0) % cols;
        const shade = i & 3;
        settleAt(x, shade);
      }
      ctx.clearRect(0, 0, logicalWidth, logicalHeight);
      ctx.drawImage(settledCanvas, 0, 0, logicalWidth, logicalHeight);
      onCountUpdateRef.current?.(safeUnits);
      return undefined;
    }

    // Flat typed-array particle pool (O(1) swap-remove, zero GC churn)
    const maxPool = Math.min(14000, Math.max(2000, Math.ceil(effectiveRate * 0.55) + 500));
    const px = new Float32Array(maxPool);
    const py = new Float32Array(maxPool);
    const pvx = new Float32Array(maxPool);
    const pvy = new Float32Array(maxPool);
    const pshade = new Uint8Array(maxPool);

    let activeCount = 0;
    let spawnedCount = 0;
    let spawnCarry = 0;
    let lastTime = performance.now();
    let lastEmitTime = 0;
    let rng = (replayKey + 1) * 1664525 + 1013904223;
    let rafId = null;

    const nextRand = () => {
      rng = (Math.imul(rng, 1664525) + 1013904223) >>> 0;
      return rng / 4294967296;
    };

    const gravity = 1900; // px/s^2 for crisp ~0.42s fall across ~168px canvas
    const twoPi = Math.PI * 2;

    onCountUpdateRef.current?.(0);

    const step = (now) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      // Spawn exact quota for this frame
      if (spawnedCount < safeUnits) {
        spawnCarry += effectiveRate * dt;
        const toSpawn = Math.min(
          safeUnits - spawnedCount,
          Math.floor(spawnCarry)
        );
        spawnCarry -= toSpawn;

        for (let s = 0; s < toSpawn; s += 1) {
          const shade = (spawnedCount + s) & 3;
          const x = radius + nextRand() * (logicalWidth - radius * 2);

          if (activeCount < maxPool) {
            px[activeCount] = x;
            py[activeCount] = -radius - nextRand() * 28;
            pvx[activeCount] = (nextRand() - 0.5) * 40;
            pvy[activeCount] = 120 + nextRand() * 140;
            pshade[activeCount] = shade;
            activeCount += 1;
          } else {
            // Safety overflow: settle directly onto baked layer so 1:1 count is always exact
            settleAt(x, shade);
          }
        }
        spawnedCount += toSpawn;
      }

      // Advance active falling particles & bake landed ones onto settledCanvas
      let i = 0;
      while (i < activeCount) {
        let x = px[i] + pvx[i] * dt;
        const vy = pvy[i] + gravity * dt;
        const y = py[i] + vy * dt;

        if (x < radius) {
          x = radius;
          pvx[i] = Math.abs(pvx[i]) * 0.5;
        } else if (x > logicalWidth - radius) {
          x = logicalWidth - radius;
          pvx[i] = -Math.abs(pvx[i]) * 0.5;
        }

        const col = Math.max(0, Math.min(cols - 1, Math.round(x)));
        const floorY = logicalHeight - heightMap[col] - radius;

        if (y >= floorY) {
          settleAt(x, pshade[i]);
          // O(1) swap-remove with last active particle
          const last = activeCount - 1;
          if (i !== last) {
            px[i] = px[last];
            py[i] = py[last];
            pvx[i] = pvx[last];
            pvy[i] = pvy[last];
            pshade[i] = pshade[last];
          }
          activeCount -= 1;
        } else {
          px[i] = x;
          py[i] = y;
          pvy[i] = vy;
          i += 1;
        }
      }

      // Render: 1 blit of settledCanvas + 4 batched shade fills for active falling particles
      ctx.clearRect(0, 0, logicalWidth, logicalHeight);
      ctx.drawImage(settledCanvas, 0, 0, logicalWidth, logicalHeight);

      if (activeCount > 0) {
        for (let shadeIdx = 0; shadeIdx < 4; shadeIdx += 1) {
          ctx.fillStyle = COCONUT_SHADES[shadeIdx];
          ctx.beginPath();
          for (let j = 0; j < activeCount; j += 1) {
            if (pshade[j] === shadeIdx) {
              const x = px[j];
              const y = py[j];
              ctx.moveTo(x + radius, y);
              ctx.arc(x, y, radius, 0, twoPi);
            }
          }
          ctx.fill();
        }
      }

      // Emit exact spawned count throttled to ~30fps + guaranteed final emission
      if (spawnedCount === safeUnits || now - lastEmitTime >= 32) {
        lastEmitTime = now;
        onCountUpdateRef.current?.(spawnedCount);
      }

      if (spawnedCount < safeUnits || activeCount > 0) {
        rafId = window.requestAnimationFrame(step);
      } else {
        onCountUpdateRef.current?.(safeUnits);
        rafId = null;
      }
    };

    rafId = window.requestAnimationFrame(step);
    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, [safeUnits, effectiveRate, replayKey]);

  if (safeUnits === 0) return null;

  return (
    <div className="w-full">
      <canvas
        ref={canvasRef}
        className="w-full h-[168px] rounded-2xl bg-white/5 border border-white/10 block"
        aria-label={`ภาพจำลองมะพร้าวจริง ${safeUnits.toLocaleString('th-TH')} ลูก`}
      />
      <p className="mt-3 text-xs text-emerald-200/85 text-center tabular-nums">
        จำนวนมะพร้าวจริง 1:1 ครบ {safeUnits.toLocaleString('th-TH')} ลูก (ความเร็ว {rateLabel} ลูก/วินาที)
      </p>
    </div>
  );
}
