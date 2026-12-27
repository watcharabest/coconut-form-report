// src/components/CoconutDropCanvas.jsx
import { useEffect, useRef } from 'react';

const SHADE_PALETTES = [
  { body: '#1B4332', mid: '#2D6A4F', highlight: '#A7F3D0', shadow: '#0B291C' },
  { body: '#2D6A4F', mid: '#40916C', highlight: '#D8F3DC', shadow: '#123325' },
  { body: '#357A5B', mid: '#40916C', highlight: '#D8F3DC', shadow: '#143828' },
  { body: '#245842', mid: '#3A8261', highlight: '#A7F3D0', shadow: '#0E2E20' },
];

const MAX_DURATION_SEC = 6.5;
const MIN_DURATION_SEC = 0.8;
const HERO_COUNT_TARGET = 32;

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

/**
 * Pre-render a shaded 3D oval coconut sprite onto an offscreen canvas.
 */
function createOvalSprite(rx, ry, palette, withStemCap = false) {
  const pad = 2;
  const c = document.createElement('canvas');
  c.width = Math.ceil((rx + pad) * 2);
  c.height = Math.ceil((ry + pad) * 2);
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const cx = c.width / 2;
  const cy = c.height / 2;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(1, ry / rx);

  // Radial 3D husk shading
  const grad = ctx.createRadialGradient(-rx * 0.34, -rx * 0.34, rx * 0.1, 0, 0, rx);
  grad.addColorStop(0, palette.highlight);
  grad.addColorStop(0.28, palette.mid);
  grad.addColorStop(0.75, palette.body);
  grad.addColorStop(1, palette.shadow);

  ctx.beginPath();
  ctx.arc(0, 0, rx, 0, Math.PI * 2);
  ctx.fillStyle = grad;
  ctx.fill();

  if (withStemCap) {
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(11, 41, 28, 0.7)';
    ctx.stroke();

    // Subtle 3-point stem cap detail
    ctx.fillStyle = '#0B291C';
    const dotR = Math.max(1.1, rx * 0.11);
    ctx.beginPath();
    ctx.arc(rx * 0.14, rx * 0.08, dotR, 0, Math.PI * 2);
    ctx.arc(rx * 0.34, rx * 0.2, dotR * 0.9, 0, Math.PI * 2);
    ctx.arc(rx * 0.12, rx * 0.3, dotR * 0.9, 0, Math.PI * 2);
    ctx.fill();

    // Subtle crisp top-left gleam
    ctx.beginPath();
    ctx.arc(-rx * 0.32, -rx * 0.32, rx * 0.22, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(216, 243, 220, 0.38)';
    ctx.fill();
  }

  ctx.restore();
  return c;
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

    const logicalWidth = Math.max(220, canvas.clientWidth || 320);
    const logicalHeight = Math.max(140, canvas.clientHeight || 176);
    const dpr = Math.min(2, window.devicePixelRatio || 1);

    canvas.width = Math.floor(logicalWidth * dpr);
    canvas.height = Math.floor(logicalHeight * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Offscreen baked layers: 1:1 granular mound + settled foreground hero coconuts
    const settledCanvas = document.createElement('canvas');
    settledCanvas.width = canvas.width;
    settledCanvas.height = canvas.height;
    const settledCtx = settledCanvas.getContext('2d');
    if (!settledCtx) return undefined;
    settledCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const settledHeroCanvas = document.createElement('canvas');
    settledHeroCanvas.width = canvas.width;
    settledHeroCanvas.height = canvas.height;
    const settledHeroCtx = settledHeroCanvas.getContext('2d');
    if (!settledHeroCtx) return undefined;
    settledHeroCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Subtle grounded floor contact shadow on the settled base layer
    const shadowGrad = settledCtx.createLinearGradient(0, logicalHeight - 16, 0, logicalHeight);
    shadowGrad.addColorStop(0, 'rgba(6, 27, 18, 0)');
    shadowGrad.addColorStop(1, 'rgba(6, 27, 18, 0.55)');
    settledCtx.fillStyle = shadowGrad;
    settledCtx.fillRect(0, logicalHeight - 16, logicalWidth, 16);

    // Auto-scaled granular radius targeting ~52% coverage
    const radius = Math.max(
      1.3,
      Math.min(
        5.5,
        Math.sqrt((logicalWidth * logicalHeight * 0.5) / Math.max(1, safeUnits * Math.PI))
      )
    );
    const rx = radius * 1.15;
    const ry = radius * 0.96;

    // Pre-render 4 small shaded oval sprites & 3 foreground hero coconut sprites
    const smallSprites = SHADE_PALETTES.map((pal) => createOvalSprite(rx, ry, pal, false));
    const heroRadii = [8.5, 10, 11.5];
    const heroSprites = heroRadii.map((hr, idx) =>
      createOvalSprite(hr * 1.08, hr * 0.94, SHADE_PALETTES[idx % SHADE_PALETTES.length], true)
    );

    const cols = Math.ceil(logicalWidth);
    const heightMap = new Float32Array(cols);
    const maxPileHeight = logicalHeight * 0.62;
    const maxSlope = 0.72;

    // Target organic hill area so center peak sits around ~55-60% height
    const rawArea = Math.PI * rx * ry * 1.1;
    const targetFillArea = logicalWidth * maxPileHeight * 0.56;
    const areaPerCoconut = Math.min(rawArea, targetFillArea / Math.max(1, safeUnits));
    const spread = Math.max(2, Math.round(radius * 2.2));

    let rng = (replayKey + 1) * 1664525 + 1013904223;
    const nextRand = () => {
      rng = (Math.imul(rng, 1664525) + 1013904223) >>> 0;
      return rng / 4294967296;
    };

    // Center-weighted Box-Muller Gaussian X coordinate for natural mound silhouette
    const padding = Math.max(10, radius * 2);
    const nextGaussianX = () => {
      const u1 = Math.max(0.0001, nextRand());
      const u2 = nextRand();
      const z = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
      const mean = logicalWidth * 0.5;
      const stdDev = logicalWidth * 0.24;
      return Math.max(padding, Math.min(logicalWidth - padding, mean + z * stdDev));
    };

    // Settle a 1:1 granular coconut with iterative angle-of-repose relaxation
    const settleGranular = (rawX, shadeIndex) => {
      let col = Math.max(0, Math.min(cols - 1, Math.round(rawX)));

      for (let step = 0; step < 12; step += 1) {
        const cur = heightMap[col];
        const left = col > 0 ? heightMap[col - 1] : cur;
        const right = col < cols - 1 ? heightMap[col + 1] : cur;
        const dropL = cur - left;
        const dropR = cur - right;

        if (dropL > maxSlope && dropL >= dropR) {
          col -= 1;
        } else if (dropR > maxSlope) {
          col += 1;
        } else {
          break;
        }
      }

      const currentH = heightMap[col];
      const settleY = Math.max(ry, logicalHeight - currentH - ry * 0.45);
      const sprite = smallSprites[shadeIndex];
      settledCtx.drawImage(sprite, col - sprite.width / 2, settleY - sprite.height / 2);

      // Triangular smoothing deposit avoids spiky vertical columns
      const start = Math.max(0, col - spread);
      const end = Math.min(cols - 1, col + spread);
      let weightSum = 0;
      for (let c = start; c <= end; c += 1) {
        weightSum += spread + 1 - Math.abs(c - col);
      }
      const unitArea = areaPerCoconut / weightSum;
      for (let c = start; c <= end; c += 1) {
        const w = spread + 1 - Math.abs(c - col);
        const nextH = heightMap[c] + unitArea * w;
        heightMap[c] = nextH > maxPileHeight ? maxPileHeight : nextH;
      }
    };

    const drawHero = (targetCtx, x, y, rot, spriteIdx) => {
      const sprite = heroSprites[spriteIdx];
      targetCtx.save();
      targetCtx.translate(x, y);
      targetCtx.rotate(rot);
      targetCtx.drawImage(sprite, -sprite.width / 2, -sprite.height / 2);
      targetCtx.restore();
    };

    const heroTargetCount = Math.min(HERO_COUNT_TARGET, Math.max(8, Math.min(safeUnits, HERO_COUNT_TARGET)));

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion) {
      for (let i = 0; i < safeUnits; i += 1) {
        settleGranular(nextGaussianX(), i & 3);
      }
      for (let h = 0; h < heroTargetCount; h += 1) {
        const hx = nextGaussianX();
        const col = Math.max(0, Math.min(cols - 1, Math.round(hx)));
        const spriteIdx = h % heroSprites.length;
        const hr = heroRadii[spriteIdx];
        const hy = Math.max(hr, logicalHeight - heightMap[col] - hr * 0.55);
        drawHero(settledHeroCtx, hx, hy, (nextRand() - 0.5) * 1.4, spriteIdx);
      }
      ctx.clearRect(0, 0, logicalWidth, logicalHeight);
      ctx.drawImage(settledCanvas, 0, 0, logicalWidth, logicalHeight);
      ctx.drawImage(settledHeroCanvas, 0, 0, logicalWidth, logicalHeight);
      onCountUpdateRef.current?.(safeUnits);
      return undefined;
    }

    // Flat typed-array particle pool for 1:1 granular coconuts (O(1) swap-remove)
    const maxPool = Math.min(12000, Math.max(2000, Math.ceil(effectiveRate * 0.55) + 500));
    const px = new Float32Array(maxPool);
    const py = new Float32Array(maxPool);
    const pvx = new Float32Array(maxPool);
    const pvy = new Float32Array(maxPool);
    const pshade = new Uint8Array(maxPool);

    // Foreground tumbling hero coconuts
    const heroActive = [];
    const heroInterval = safeUnits / Math.max(1, heroTargetCount);
    let heroSpawned = 0;

    let activeCount = 0;
    let spawnedCount = 0;
    let spawnCarry = 0;
    let lastTime = performance.now();
    let lastEmitTime = 0;
    let rafId = null;

    const gravity = 1850;
    const heroGravity = 1350;

    onCountUpdateRef.current?.(0);

    const step = (now) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      // Spawn exact 1:1 granular quota
      if (spawnedCount < safeUnits) {
        spawnCarry += effectiveRate * dt;
        const toSpawn = Math.min(safeUnits - spawnedCount, Math.floor(spawnCarry));
        spawnCarry -= toSpawn;

        for (let s = 0; s < toSpawn; s += 1) {
          const shade = (spawnedCount + s) & 3;
          const x = nextGaussianX();

          if (activeCount < maxPool) {
            px[activeCount] = x;
            py[activeCount] = -ry - nextRand() * 34;
            pvx[activeCount] = (nextRand() - 0.5) * 32;
            pvy[activeCount] = 110 + nextRand() * 140;
            pshade[activeCount] = shade;
            activeCount += 1;
          } else {
            settleGranular(x, shade);
          }
        }
        spawnedCount += toSpawn;

        // Spawn staggered hero coconuts synced with progress
        while (heroSpawned < heroTargetCount && spawnedCount >= Math.floor((heroSpawned + 0.35) * heroInterval)) {
          const spriteIdx = heroSpawned % heroSprites.length;
          const hr = heroRadii[spriteIdx];
          heroActive.push({
            x: nextGaussianX(),
            y: -hr - nextRand() * 18,
            vx: (nextRand() - 0.5) * 48,
            vy: 80 + nextRand() * 70,
            rot: nextRand() * Math.PI * 2,
            vrot: (nextRand() - 0.5) * 5.2,
            bounces: 0,
            spriteIdx,
            r: hr,
          });
          heroSpawned += 1;
        }
      }

      // Advance 1:1 granular particles
      let i = 0;
      while (i < activeCount) {
        let x = px[i] + pvx[i] * dt;
        const vy = pvy[i] + gravity * dt;
        const y = py[i] + vy * dt;

        if (x < rx) {
          x = rx;
          pvx[i] = Math.abs(pvx[i]) * 0.4;
        } else if (x > logicalWidth - rx) {
          x = logicalWidth - rx;
          pvx[i] = -Math.abs(pvx[i]) * 0.4;
        }

        const col = Math.max(0, Math.min(cols - 1, Math.round(x)));
        const floorY = logicalHeight - heightMap[col] - ry;

        if (y >= floorY) {
          settleGranular(x, pshade[i]);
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

      // Advance foreground tumbling hero coconuts with gentle crest bounce
      let hIdx = 0;
      while (hIdx < heroActive.length) {
        const h = heroActive[hIdx];
        h.vy += heroGravity * dt;
        h.x += h.vx * dt;
        h.y += h.vy * dt;
        h.rot += h.vrot * dt;

        if (h.x < h.r) {
          h.x = h.r;
          h.vx = Math.abs(h.vx) * 0.45;
        } else if (h.x > logicalWidth - h.r) {
          h.x = logicalWidth - h.r;
          h.vx = -Math.abs(h.vx) * 0.45;
        }

        const col = Math.max(0, Math.min(cols - 1, Math.round(h.x)));
        const floorY = logicalHeight - heightMap[col] - h.r * 0.55;

        if (h.y >= floorY) {
          h.y = floorY;
          if (h.bounces < 2 && Math.abs(h.vy) > 95) {
            // Roll slightly downhill along the mound slope
            const slope =
              (col < cols - 2 ? heightMap[col + 2] : heightMap[col]) -
              (col > 1 ? heightMap[col - 2] : heightMap[col]);
            h.vy = -Math.abs(h.vy) * 0.34;
            h.vx = h.vx * 0.55 - slope * 28;
            h.vrot *= 0.6;
            h.bounces += 1;
            hIdx += 1;
          } else {
            drawHero(settledHeroCtx, h.x, h.y, h.rot, h.spriteIdx);
            const last = heroActive.length - 1;
            if (hIdx !== last) heroActive[hIdx] = heroActive[last];
            heroActive.pop();
          }
        } else {
          hIdx += 1;
        }
      }

      // Composite layers: baked granular mound -> active falling grains -> baked heroes -> active tumbling heroes
      ctx.clearRect(0, 0, logicalWidth, logicalHeight);
      ctx.drawImage(settledCanvas, 0, 0, logicalWidth, logicalHeight);

      for (let j = 0; j < activeCount; j += 1) {
        const sp = smallSprites[pshade[j]];
        ctx.drawImage(sp, px[j] - sp.width / 2, py[j] - sp.height / 2);
      }

      ctx.drawImage(settledHeroCanvas, 0, 0, logicalWidth, logicalHeight);

      for (let j = 0; j < heroActive.length; j += 1) {
        const h = heroActive[j];
        drawHero(ctx, h.x, h.y, h.rot, h.spriteIdx);
      }

      if (spawnedCount === safeUnits || now - lastEmitTime >= 32) {
        lastEmitTime = now;
        onCountUpdateRef.current?.(spawnedCount);
      }

      if (spawnedCount < safeUnits || activeCount > 0 || heroActive.length > 0) {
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
        className="w-full h-[176px] rounded-2xl bg-white/5 border border-white/10 block"
        aria-label={`ภาพจำลองมะพร้าวจริง ${safeUnits.toLocaleString('th-TH')} ลูก`}
      />
      <p className="mt-3 text-xs text-emerald-200/85 text-center tabular-nums">
        จำนวนมะพร้าวจริง 1:1 ครบ {safeUnits.toLocaleString('th-TH')} ลูก (ความเร็ว {rateLabel} ลูก/วินาที)
      </p>
    </div>
  );
}
