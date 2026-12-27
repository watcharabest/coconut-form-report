// src/components/CoconutWrappedModal.jsx
import { useState, useRef, useEffect, useCallback } from 'react';
import { toPng } from 'html-to-image';
import confetti from 'canvas-confetti';
import {
  X,
  ChevronLeft,
  ChevronRight,
  Truck,
  Scale,
  Building2,
  Route,
  Circle,
  Droplet,
  Users,
  Car,
  Trophy,
  CalendarDays,
  Download,
  Check,
  TrendingUp,
  RotateCcw,
} from 'lucide-react';
import CoconutDropCanvas from './CoconutDropCanvas';
import { getDynamicScalePair } from '../lib/storyAnalytics';

const TOTAL_SLIDES = 4;

const SCALE_ICONS = {
  truck: Truck,
  scale: Scale,
  building: Building2,
  route: Route,
  circle: Circle,
  droplet: Droplet,
  users: Users,
  car: Car,
};

function formatInt(num) {
  return Math.round(num || 0).toLocaleString('th-TH');
}

function formatScaleValue(item) {
  return item.value.toLocaleString('th-TH', {
    minimumFractionDigits: item.decimals,
    maximumFractionDigits: item.decimals,
  });
}

/**
 * Smooth constant-rate (linear) count-up using requestAnimationFrame.
 * Returns { value, done } and only updates state inside rAF callbacks.
 */
function useConstantRateCounter(target, durationMs, active, triggerKey) {
  const key = `${triggerKey}:${target}:${durationMs}:${active}`;
  const [state, setState] = useState({ key, value: 0, done: false });

  useEffect(() => {
    if (!active) return undefined;
    const safeTarget = Number(target) || 0;
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let rafId = null;
    const startTime = performance.now();

    const tick = (now) => {
      if (prefersReducedMotion || durationMs <= 0 || safeTarget === 0) {
        setState({ key, value: safeTarget, done: true });
        return;
      }
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      setState({ key, value: safeTarget * progress, done: progress >= 1 });
      if (progress < 1) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, [key, target, durationMs, active]);

  return state.key === key
    ? { value: state.value, done: state.done }
    : { value: 0, done: false };
}

export default function CoconutWrappedModal({
  isOpen,
  onClose,
  storyData,
  scalePair,
  scaleOffset = 0,
}) {
  const [slide, setSlide] = useState(0);
  const [slide1Count, setSlide1Count] = useState(0);
  const [dropReplayKey, setDropReplayKey] = useState(0);
  const [exportState, setExportState] = useState('idle'); // 'idle' | 'saving' | 'saved' | 'error'
  const touchStartXRef = useRef(null);
  const cardRef = useRef(null);

  const handleCountUpdate = useCallback((count) => {
    setSlide1Count(count);
  }, []);

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') setSlide((s) => Math.min(TOTAL_SLIDES - 1, s + 1));
      if (e.key === 'ArrowLeft') setSlide((s) => Math.max(0, s - 1));
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  const totalUnits = storyData?.totalUnits ?? 0;
  const totalProfit = storyData?.totalProfit ?? 0;
  const activeDays = storyData?.activeDays ?? 0;
  const avgUnitsPerDay = storyData?.avgUnitsPerDay ?? 0;
  const bestDay = storyData?.bestDay ?? null;
  const bestMonth = storyData?.bestMonth ?? null;

  // Slide 2: ~1.8s smooth linear count-up
  const bestDayUnitsCounter = useConstantRateCounter(bestDay?.units ?? 0, 1800, isOpen && slide === 1, slide);
  const bestDayProfitCounter = useConstantRateCounter(bestDay?.profit ?? 0, 1800, isOpen && slide === 1, slide);
  const bestMonthUnitsCounter = useConstantRateCounter(bestMonth?.units ?? 0, 1800, isOpen && slide === 1, slide);
  const bestMonthProfitCounter = useConstantRateCounter(bestMonth?.profit ?? 0, 1800, isOpen && slide === 1, slide);

  // Slide 3: activeDays ~1.5s, profit ~280,000 THB/second
  const profitDurationMs = Math.max(1200, Math.min(6000, Math.round((Math.abs(totalProfit) / 280000) * 1000)));
  const activeDaysCounter = useConstantRateCounter(activeDays, 1500, isOpen && slide === 2, slide);
  const avgUnitsCounter = useConstantRateCounter(avgUnitsPerDay, 1500, isOpen && slide === 2, slide);
  const totalProfitCounter = useConstantRateCounter(totalProfit, profitDurationMs, isOpen && slide === 2, slide);
  const profitFinished = isOpen && slide === 2 && totalProfitCounter.done;

  // Automatically fire canvas-confetti once per Slide 3 completion
  useEffect(() => {
    if (!profitFinished) return undefined;
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) return undefined;

    const colors = ['#FBBF24', '#FDE68A', '#34D399', '#FEFCE8'];
    const fireVolley = (particleCount) => {
      confetti({
        particleCount,
        angle: 60,
        spread: 58,
        origin: { x: 0.12, y: 0.85 },
        colors,
        zIndex: 200,
      });
      confetti({
        particleCount,
        angle: 120,
        spread: 58,
        origin: { x: 0.88, y: 0.85 },
        colors,
        zIndex: 200,
      });
    };

    fireVolley(55);
    const timer = window.setTimeout(() => fireVolley(35), 260);

    return () => {
      window.clearTimeout(timer);
      confetti.reset();
    };
  }, [profitFinished]);

  if (!isOpen || !storyData) return null;

  const { buddhistYear } = storyData;

  const finalScalePair =
    Array.isArray(scalePair) && scalePair.length === 2
      ? scalePair
      : getDynamicScalePair(totalUnits, scaleOffset);

  // 100% synced dynamic comparisons (both value and detail subtitle update together!)
  const liveScalePair = getDynamicScalePair(slide1Count, scaleOffset);

  const goToSlide = (nextSlide) => {
    if (nextSlide === 0 && slide !== 0) {
      setSlide1Count(0);
    }
    setSlide(nextSlide);
  };

  const handleClose = () => {
    setSlide(0);
    setSlide1Count(0);
    setExportState('idle');
    onClose();
  };

  const handleReplay = () => {
    setSlide1Count(0);
    setDropReplayKey((k) => k + 1);
  };

  const handleTouchStart = (e) => {
    touchStartXRef.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e) => {
    if (touchStartXRef.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartXRef.current;
    const deltaX = endX - touchStartXRef.current;
    touchStartXRef.current = null;
    if (deltaX < -50 && slide < TOTAL_SLIDES - 1) {
      goToSlide(slide + 1);
    } else if (deltaX > 50 && slide > 0) {
      goToSlide(slide - 1);
    }
  };

  const handleDownloadPng = async () => {
    if (!cardRef.current || exportState === 'saving') return;
    setExportState('saving');
    try {
      const dataUrl = await toPng(cardRef.current, {
        pixelRatio: 2,
        cacheBust: true,
        backgroundColor: '#0B291C',
      });
      const link = document.createElement('a');
      link.download = `coconut-wrapped-${buddhistYear}.png`;
      link.href = dataUrl;
      link.click();
      setExportState('saved');
    } catch (err) {
      console.error('Failed to export wrapped PNG:', err);
      setExportState('error');
    }
  };

  return (
    <div
      className="fixed inset-0 z-[100] bg-[#0B291C] text-white flex flex-col justify-between p-4 sm:p-6 overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label={`สรุปผลงานปี ${buddhistYear}`}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {/* Top Progress Bars & Close */}
      <div className="relative z-10 max-w-md w-full mx-auto space-y-3">
        <div className="grid grid-cols-4 gap-1.5">
          {Array.from({ length: TOTAL_SLIDES }).map((_, idx) => (
            <div
              key={idx}
              className="h-1.5 rounded-full bg-white/15 overflow-hidden"
            >
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  idx <= slide ? 'w-full bg-emerald-300' : 'w-0'
                }`}
              />
            </div>
          ))}
        </div>

        <div className="flex items-center justify-between">
          <span className="text-sm font-semibold text-emerald-200 tracking-wide">
            สรุปผลงานปี {buddhistYear}
          </span>
          <button
            type="button"
            onClick={handleClose}
            aria-label="ปิดหน้าต่างสรุปผลงาน"
            className="w-11 h-11 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors cursor-pointer"
          >
            <X size={22} />
          </button>
        </div>
      </div>

      {/* Slide Content */}
      <div className="relative z-10 flex-1 flex items-center justify-center max-w-md w-full mx-auto py-3 overflow-y-auto">
        {slide === 0 && (
          <div className="w-full space-y-4 text-center">
            <div className="space-y-1">
              <p className="text-sm sm:text-base text-emerald-200 font-medium">
                ยอดขายมะพร้าวตลอดปี {buddhistYear}
              </p>
              <div
                data-testid="wrapped-slide1-count"
                className="text-4xl sm:text-5xl font-bold tracking-tight tabular-nums text-white"
              >
                {formatInt(slide1Count)} ลูก
              </div>
            </div>

            <div className="space-y-2.5">
              <CoconutDropCanvas
                totalUnits={totalUnits}
                ratePerSecond={10000}
                replayKey={dropReplayKey}
                onCountUpdate={handleCountUpdate}
              />
              <button
                type="button"
                onClick={handleReplay}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-200 hover:text-white px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/15 transition-colors cursor-pointer"
              >
                <RotateCcw size={13} />
                <span>ดูหล่นซ้ำ</span>
              </button>
            </div>

            {/* Distinct label/value layout so "ตึกใบหยก 2" never collides with "20.6 เท่า" */}
            <div className="grid grid-cols-1 gap-2 text-left">
              {liveScalePair.map((item) => {
                const IconComp = SCALE_ICONS[item.icon] || Truck;
                return (
                  <div
                    key={item.id}
                    data-testid={`wrapped-scale-${item.id}`}
                    className="bg-white/8 border border-white/12 rounded-2xl px-4 py-3 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <IconComp size={20} className="text-emerald-300 shrink-0" />
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-emerald-100 truncate">
                          {item.label}
                        </p>
                        <p className="text-xs text-emerald-200/75 tabular-nums">
                          {item.detail}
                        </p>
                      </div>
                    </div>
                    <div className="text-right shrink-0 tabular-nums">
                      <p className="text-base sm:text-lg font-bold text-white leading-tight">
                        {formatScaleValue(item)}
                      </p>
                      <p className="text-xs text-emerald-200/80">{item.unit}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {slide === 1 && (
          <div className="w-full space-y-5">
            <h2 className="text-2xl sm:text-3xl font-bold text-center text-white">
              สถิติวันและเดือนที่ขายมากสุด
            </h2>

            <div className="bg-white/10 border border-white/15 rounded-2xl p-5 space-y-2">
              <div className="flex items-center gap-2 text-emerald-300 text-sm font-semibold">
                <Trophy size={18} />
                <span>วันขายมากสุด</span>
              </div>
              {bestDay ? (
                <>
                  <p className="text-2xl font-bold text-white tabular-nums">
                    {bestDay.dateLabel}
                  </p>
                  <p className="text-base text-emerald-100 tabular-nums">
                    ขายได้ {formatInt(bestDayUnitsCounter.value)} ลูก | กำไร ฿{formatInt(bestDayProfitCounter.value)}
                  </p>
                </>
              ) : (
                <p className="text-base text-emerald-100">ยังไม่มีข้อมูล</p>
              )}
            </div>

            <div className="bg-white/10 border border-white/15 rounded-2xl p-5 space-y-2">
              <div className="flex items-center gap-2 text-emerald-300 text-sm font-semibold">
                <CalendarDays size={18} />
                <span>เดือนขายมากสุด</span>
              </div>
              {bestMonth ? (
                <>
                  <p className="text-2xl font-bold text-white tabular-nums">
                    {bestMonth.monthLabel}
                  </p>
                  <p className="text-base text-emerald-100 tabular-nums">
                    ขายได้ {formatInt(bestMonthUnitsCounter.value)} ลูก | กำไร ฿{formatInt(bestMonthProfitCounter.value)}
                  </p>
                </>
              ) : (
                <p className="text-base text-emerald-100">ยังไม่มีข้อมูล</p>
              )}
            </div>
          </div>
        )}

        {slide === 2 && (
          <div className="w-full space-y-5 text-center">
            <h2 className="text-2xl sm:text-3xl font-bold text-white">
              ความสม่ำเสมอและกำไรรวม
            </h2>

            <div className="bg-white/10 border border-white/15 rounded-2xl p-5 space-y-1.5">
              <p className="text-sm text-emerald-200 font-medium">จำนวนวันที่เปิดขาย</p>
              <div className="text-4xl font-bold text-white tabular-nums">
                {formatInt(activeDaysCounter.value)} วัน
              </div>
              <p className="text-base text-emerald-100 tabular-nums">
                เฉลี่ยวันละ {formatInt(avgUnitsCounter.value)} ลูก
              </p>
            </div>

            <div
              data-testid="wrapped-slide3-card"
              className={`bg-[#113525]/95 rounded-2xl p-5 space-y-1.5 border transition-all duration-500 ${
                profitFinished
                  ? 'border-amber-300/60 shadow-[0_0_30px_rgba(251,191,36,0.25)]'
                  : 'border-white/15'
              }`}
            >
              <div className="inline-flex items-center gap-1.5 text-sm text-emerald-200 font-medium">
                <TrendingUp size={16} />
                <span>กำไรสุทธิทั้งปี</span>
              </div>
              <div
                data-testid="wrapped-slide3-profit"
                className={`text-4xl font-bold tabular-nums transition-colors duration-500 ${
                  profitFinished ? 'text-amber-200' : 'text-emerald-300'
                }`}
              >
                ฿{formatInt(totalProfitCounter.value)}
              </div>
            </div>
          </div>
        )}

        {slide === 3 && (
          <div className="w-full space-y-4">
            {/* Self-contained inline-hex poster card for reliable html-to-image PNG export */}
            <div
              ref={cardRef}
              style={{
                background: 'linear-gradient(160deg, #14532d 0%, #0b291c 65%, #061b12 100%)',
                color: '#ffffff',
                borderRadius: '20px',
                padding: '24px',
                border: '1px solid rgba(167, 243, 208, 0.25)',
                fontFamily: '"IBM Plex Sans Thai", system-ui, -apple-system, sans-serif',
              }}
            >
              <div style={{ fontSize: '13px', color: '#a7f3d0', fontWeight: 600, marginBottom: '4px' }}>
                สรุปผลงานยอดขายมะพร้าว
              </div>
              <div style={{ fontSize: '26px', fontWeight: 700, marginBottom: '16px', color: '#ffffff' }}>
                ประจำปี {buddhistYear}
              </div>

              <div
                style={{
                  backgroundColor: 'rgba(255, 255, 255, 0.09)',
                  borderRadius: '14px',
                  padding: '14px 16px',
                  marginBottom: '10px',
                }}
              >
                <div style={{ fontSize: '13px', color: '#d1fae5' }}>ขายได้ทั้งหมด</div>
                <div style={{ fontSize: '30px', fontWeight: 700, color: '#ffffff', fontVariantNumeric: 'tabular-nums' }}>
                  {formatInt(totalUnits)} ลูก
                </div>
                <div style={{ fontSize: '12px', color: '#a7f3d0', marginTop: '6px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  {finalScalePair.map((item) => (
                    <div
                      key={item.id}
                      style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '8px' }}
                    >
                      <span>{item.label}</span>
                      <span style={{ fontWeight: 700, color: '#ffffff', fontVariantNumeric: 'tabular-nums' }}>
                        {formatScaleValue(item)} {item.unit}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div
                style={{
                  backgroundColor: 'rgba(255, 255, 255, 0.09)',
                  borderRadius: '14px',
                  padding: '14px 16px',
                  marginBottom: '10px',
                }}
              >
                <div style={{ fontSize: '13px', color: '#d1fae5' }}>กำไรสุทธิทั้งปี</div>
                <div style={{ fontSize: '28px', fontWeight: 700, color: '#86efac', fontVariantNumeric: 'tabular-nums' }}>
                  ฿{formatInt(totalProfit)}
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div
                  style={{
                    backgroundColor: 'rgba(255, 255, 255, 0.07)',
                    borderRadius: '12px',
                    padding: '12px',
                  }}
                >
                  <div style={{ fontSize: '12px', color: '#a7f3d0' }}>วันขายมากสุด</div>
                  <div style={{ fontSize: '15px', fontWeight: 700, marginTop: '2px', color: '#ffffff' }}>
                    {bestDay ? bestDay.dateLabel : '-'}
                  </div>
                  <div style={{ fontSize: '12px', color: '#d1fae5', marginTop: '2px' }}>
                    {bestDay ? `${formatInt(bestDay.units)} ลูก` : '-'}
                  </div>
                </div>
                <div
                  style={{
                    backgroundColor: 'rgba(255, 255, 255, 0.07)',
                    borderRadius: '12px',
                    padding: '12px',
                  }}
                >
                  <div style={{ fontSize: '12px', color: '#a7f3d0' }}>เดือนขายมากสุด</div>
                  <div style={{ fontSize: '15px', fontWeight: 700, marginTop: '2px', color: '#ffffff' }}>
                    {bestMonth ? bestMonth.monthLabel : '-'}
                  </div>
                  <div style={{ fontSize: '12px', color: '#d1fae5', marginTop: '2px' }}>
                    {bestMonth ? `${formatInt(bestMonth.units)} ลูก` : '-'}
                  </div>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={handleDownloadPng}
              disabled={exportState === 'saving'}
              className="w-full min-h-[50px] rounded-xl bg-white text-[#0B291C] hover:bg-stone-100 font-semibold text-base flex items-center justify-center gap-2 transition-colors disabled:opacity-60 cursor-pointer"
            >
              {exportState === 'saved' ? (
                <>
                  <Check size={20} />
                  <span>บันทึกรูปเรียบร้อย</span>
                </>
              ) : exportState === 'saving' ? (
                <span>กำลังสร้างรูปภาพ...</span>
              ) : (
                <>
                  <Download size={20} />
                  <span>บันทึกรูปแชร์ลง LINE</span>
                </>
              )}
            </button>

            {exportState === 'error' && (
              <p className="text-center text-sm text-rose-300">
                ไม่สามารถสร้างรูปภาพได้ กรุณาลองใหม่อีกครั้ง
              </p>
            )}
          </div>
        )}
      </div>

      {/* Bottom Prev / Next Navigation */}
      <div className="relative z-10 max-w-md w-full mx-auto flex items-center gap-3">
        <button
          type="button"
          onClick={() => goToSlide(Math.max(0, slide - 1))}
          disabled={slide === 0}
          className="flex-1 min-h-[48px] rounded-xl bg-white/10 hover:bg-white/20 disabled:opacity-30 text-white font-semibold text-base flex items-center justify-center gap-1 transition-colors cursor-pointer disabled:cursor-not-allowed"
        >
          <ChevronLeft size={20} />
          <span>ย้อนกลับ</span>
        </button>

        {slide < TOTAL_SLIDES - 1 ? (
          <button
            type="button"
            onClick={() => goToSlide(Math.min(TOTAL_SLIDES - 1, slide + 1))}
            className="flex-1 min-h-[48px] rounded-xl bg-white text-[#0B291C] hover:bg-stone-100 font-semibold text-base flex items-center justify-center gap-1 transition-colors cursor-pointer"
          >
            <span>ถัดไป</span>
            <ChevronRight size={20} />
          </button>
        ) : (
          <button
            type="button"
            onClick={handleClose}
            className="flex-1 min-h-[48px] rounded-xl bg-white/20 hover:bg-white/30 text-white font-semibold text-base flex items-center justify-center transition-colors cursor-pointer"
          >
            <span>ปิด</span>
          </button>
        )}
      </div>
    </div>
  );
}
