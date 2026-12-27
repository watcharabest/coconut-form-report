// src/components/CoconutWrappedModal.jsx
import { useState, useRef, useEffect } from 'react';
import { toPng } from 'html-to-image';
import {
  X,
  ChevronLeft,
  ChevronRight,
  Truck,
  Building2,
  Trophy,
  CalendarDays,
  Download,
  Check,
  TrendingUp,
} from 'lucide-react';

const TOTAL_SLIDES = 4;

function formatInt(num) {
  return Math.round(num || 0).toLocaleString('th-TH');
}

export default function CoconutWrappedModal({ isOpen, onClose, storyData }) {
  const [slide, setSlide] = useState(0);
  const [exportState, setExportState] = useState('idle'); // 'idle' | 'saving' | 'saved' | 'error'
  const touchStartXRef = useRef(null);
  const cardRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') setSlide((s) => Math.min(TOTAL_SLIDES - 1, s + 1));
      if (e.key === 'ArrowLeft') setSlide((s) => Math.max(0, s - 1));
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen || !storyData) return null;

  const {
    buddhistYear,
    totalUnits,
    totalProfit,
    activeDays,
    avgUnitsPerDay,
    bestDay,
    bestMonth,
    tangibleScale,
  } = storyData;

  const handleClose = () => {
    setSlide(0);
    setExportState('idle');
    onClose();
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
      setSlide((s) => s + 1);
    } else if (deltaX > 50 && slide > 0) {
      setSlide((s) => s - 1);
    }
  };

  const handleDownloadPng = async () => {
    if (!cardRef.current || exportState === 'saving') return;
    setExportState('saving');
    try {
      const dataUrl = await toPng(cardRef.current, {
        pixelRatio: 2,
        cacheBust: true,
        backgroundColor: '#064e3b',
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
      className="fixed inset-0 z-[100] bg-emerald-950/95 text-white flex flex-col justify-between p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={`สรุปผลงานปี ${buddhistYear}`}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {/* Top Progress Bars & Close */}
      <div className="max-w-md w-full mx-auto space-y-3">
        <div className="grid grid-cols-4 gap-1.5">
          {Array.from({ length: TOTAL_SLIDES }).map((_, idx) => (
            <div
              key={idx}
              className="h-1.5 rounded-full bg-white/20 overflow-hidden"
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
      <div className="flex-1 flex items-center justify-center max-w-md w-full mx-auto py-4 overflow-y-auto">
        {slide === 0 && (
          <div className="w-full space-y-6 text-center">
            <div className="space-y-2">
              <p className="text-base text-emerald-200 font-medium">
                ยอดขายมะพร้าวตลอดปี {buddhistYear}
              </p>
              <h2 className="text-4xl sm:text-5xl font-bold tracking-tight tabular-nums text-white">
                {formatInt(totalUnits)} ลูก
              </h2>
            </div>

            <div className="space-y-3 text-left">
              <div className="bg-white/10 border border-white/15 rounded-2xl p-4 flex items-start gap-3">
                <Truck size={24} className="text-emerald-300 shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <p className="text-base font-semibold text-white tabular-nums">
                    น้ำหนักรวม ~{tangibleScale.totalTons.toLocaleString('th-TH')} ตัน
                  </p>
                  <p className="text-sm text-emerald-100 tabular-nums">
                    เทียบเท่ารถกระบะบรรทุกเต็มคัน {formatInt(tangibleScale.pickupTrucks)} คัน
                  </p>
                </div>
              </div>

              <div className="bg-white/10 border border-white/15 rounded-2xl p-4 flex items-start gap-3">
                <Building2 size={24} className="text-emerald-300 shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <p className="text-base font-semibold text-white tabular-nums">
                    เรียงซ้อนกันสูง {tangibleScale.heightKm.toLocaleString('th-TH')} กม.
                  </p>
                  <p className="text-sm text-emerald-100 tabular-nums">
                    สูงกว่าตึกใบหยก 2 ถึง {tangibleScale.baiyokeMultiples.toLocaleString('th-TH')} เท่า
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {slide === 1 && (
          <div className="w-full space-y-5">
            <h2 className="text-2xl sm:text-3xl font-bold text-center text-white">
              สถิติวันและเดือนที่ขายดีที่สุด
            </h2>

            <div className="bg-white/10 border border-white/15 rounded-2xl p-5 space-y-2">
              <div className="flex items-center gap-2 text-emerald-300 text-sm font-semibold">
                <Trophy size={18} />
                <span>วันขายดีที่สุด</span>
              </div>
              {bestDay ? (
                <>
                  <p className="text-2xl font-bold text-white tabular-nums">
                    {bestDay.dateLabel}
                  </p>
                  <p className="text-base text-emerald-100 tabular-nums">
                    ขายได้ {formatInt(bestDay.units)} ลูก | กำไร ฿{formatInt(bestDay.profit)}
                  </p>
                </>
              ) : (
                <p className="text-base text-emerald-100">ยังไม่มีข้อมูล</p>
              )}
            </div>

            <div className="bg-white/10 border border-white/15 rounded-2xl p-5 space-y-2">
              <div className="flex items-center gap-2 text-emerald-300 text-sm font-semibold">
                <CalendarDays size={18} />
                <span>เดือนขายดีที่สุด</span>
              </div>
              {bestMonth ? (
                <>
                  <p className="text-2xl font-bold text-white tabular-nums">
                    {bestMonth.monthLabel}
                  </p>
                  <p className="text-base text-emerald-100 tabular-nums">
                    ขายได้ {formatInt(bestMonth.units)} ลูก | กำไร ฿{formatInt(bestMonth.profit)}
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
              <p className="text-4xl font-bold text-white tabular-nums">
                {formatInt(activeDays)} วัน
              </p>
              <p className="text-base text-emerald-100 tabular-nums">
                เฉลี่ยวันละ {formatInt(avgUnitsPerDay)} ลูก
              </p>
            </div>

            <div className="bg-white/10 border border-white/15 rounded-2xl p-5 space-y-1.5">
              <div className="inline-flex items-center gap-1.5 text-sm text-emerald-200 font-medium">
                <TrendingUp size={16} />
                <span>กำไรสุทธิทั้งปี</span>
              </div>
              <p className="text-4xl font-bold text-emerald-300 tabular-nums">
                ฿{formatInt(totalProfit)}
              </p>
            </div>
          </div>
        )}

        {slide === 3 && (
          <div className="w-full space-y-4">
            {/* Self-contained inline-hex poster card for reliable html-to-image PNG export */}
            <div
              ref={cardRef}
              style={{
                background: 'linear-gradient(160deg, #065f46 0%, #064e3b 60%, #022c22 100%)',
                color: '#ffffff',
                borderRadius: '20px',
                padding: '24px',
                border: '1px solid rgba(167, 243, 208, 0.25)',
                fontFamily: 'system-ui, -apple-system, sans-serif',
              }}
            >
              <div style={{ fontSize: '13px', color: '#a7f3d0', fontWeight: 600, marginBottom: '6px' }}>
                สรุปผลงานยอดขายมะพร้าว
              </div>
              <div style={{ fontSize: '26px', fontWeight: 800, marginBottom: '18px', color: '#ffffff' }}>
                ประจำปี {buddhistYear}
              </div>

              <div
                style={{
                  backgroundColor: 'rgba(255, 255, 255, 0.1)',
                  borderRadius: '14px',
                  padding: '14px 16px',
                  marginBottom: '12px',
                }}
              >
                <div style={{ fontSize: '13px', color: '#d1fae5' }}>ขายได้ทั้งหมด</div>
                <div style={{ fontSize: '30px', fontWeight: 800, color: '#ffffff', fontVariantNumeric: 'tabular-nums' }}>
                  {formatInt(totalUnits)} ลูก
                </div>
                <div style={{ fontSize: '13px', color: '#a7f3d0', marginTop: '2px' }}>
                  เทียบเท่ารถกระบะบรรทุกเต็มคัน {formatInt(tangibleScale.pickupTrucks)} คัน
                </div>
              </div>

              <div
                style={{
                  backgroundColor: 'rgba(255, 255, 255, 0.1)',
                  borderRadius: '14px',
                  padding: '14px 16px',
                  marginBottom: '12px',
                }}
              >
                <div style={{ fontSize: '13px', color: '#d1fae5' }}>กำไรสุทธิทั้งปี</div>
                <div style={{ fontSize: '28px', fontWeight: 800, color: '#6ee7b7', fontVariantNumeric: 'tabular-nums' }}>
                  ฿{formatInt(totalProfit)}
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div
                  style={{
                    backgroundColor: 'rgba(255, 255, 255, 0.08)',
                    borderRadius: '12px',
                    padding: '12px',
                  }}
                >
                  <div style={{ fontSize: '12px', color: '#a7f3d0' }}>วันขายดีที่สุด</div>
                  <div style={{ fontSize: '15px', fontWeight: 700, marginTop: '2px', color: '#ffffff' }}>
                    {bestDay ? bestDay.dateLabel : '-'}
                  </div>
                  <div style={{ fontSize: '12px', color: '#d1fae5', marginTop: '2px' }}>
                    {bestDay ? `${formatInt(bestDay.units)} ลูก` : '-'}
                  </div>
                </div>
                <div
                  style={{
                    backgroundColor: 'rgba(255, 255, 255, 0.08)',
                    borderRadius: '12px',
                    padding: '12px',
                  }}
                >
                  <div style={{ fontSize: '12px', color: '#a7f3d0' }}>เดือนขายดีที่สุด</div>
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
              className="w-full min-h-[50px] rounded-xl bg-emerald-400 hover:bg-emerald-300 text-emerald-950 font-bold text-base flex items-center justify-center gap-2 transition-colors disabled:opacity-60 cursor-pointer"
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
      <div className="max-w-md w-full mx-auto flex items-center gap-3">
        <button
          type="button"
          onClick={() => setSlide((s) => Math.max(0, s - 1))}
          disabled={slide === 0}
          className="flex-1 min-h-[48px] rounded-xl bg-white/10 hover:bg-white/20 disabled:opacity-30 text-white font-semibold text-base flex items-center justify-center gap-1 transition-colors cursor-pointer disabled:cursor-not-allowed"
        >
          <ChevronLeft size={20} />
          <span>ย้อนกลับ</span>
        </button>

        {slide < TOTAL_SLIDES - 1 ? (
          <button
            type="button"
            onClick={() => setSlide((s) => Math.min(TOTAL_SLIDES - 1, s + 1))}
            className="flex-1 min-h-[48px] rounded-xl bg-white text-emerald-950 hover:bg-emerald-50 font-semibold text-base flex items-center justify-center gap-1 transition-colors cursor-pointer"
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
