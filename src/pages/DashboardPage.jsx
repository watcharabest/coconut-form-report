// src/pages/DashboardPage.jsx
import { cloneElement, useState, useEffect, useMemo, useRef } from 'react';
import axios from 'axios';
import NumberFlow from '@number-flow/react';
import { ActivityCalendar } from 'react-activity-calendar';
import {
  LineChart,
  Line,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  ComposedChart,
} from 'recharts';
import {
  LayoutDashboard,
  TrendingUp,
  Filter,
  Trophy,
  CalendarDays,
  BarChart3,
  Sparkles,
  Truck,
  Scale,
  Building2,
  Route,
  Circle,
  Droplet,
  Users,
  Car,
  History,
  RefreshCw,
} from 'lucide-react';
import { buildHeatmapDataset, formatThaiShortDate, resolveHeatmapYear } from '../lib/heatmapAnalytics';
import {
  buildWrappedStoryData,
  computeNearRoundMilestone,
  computeOnThisDay,
  getDynamicScalePair,
} from '../lib/storyAnalytics';
import CoconutWrappedModal from '../components/CoconutWrappedModal';

const HEATMAP_THEME = {
  light: ['#f5f5f4', '#dcfce7', '#86efac', '#15803d', '#14532d'],
};

const CALENDAR_LABELS = {
  months: ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'],
  weekdays: ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'],
  legend: {
    less: 'น้อย',
    more: 'ขายดีมาก',
  },
};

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

export default function DashboardPage() {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedYear, setSelectedYear] = useState(() => new Date().getFullYear().toString());
  const [selectedMonth, setSelectedMonth] = useState('All');
  const [heatmapMetric, setHeatmapMetric] = useState('units');
  const [selectedHeatmapDate, setSelectedHeatmapDate] = useState(null);
  const [wrappedOpen, setWrappedOpen] = useState(false);
  const [scaleOffset, setScaleOffset] = useState(0);
  const heatmapScrollRef = useRef(null);

  const thaiMonths = [
    { id: 1, name: 'มกราคม' }, { id: 2, name: 'กุมภาพันธ์' }, { id: 3, name: 'มีนาคม' },
    { id: 4, name: 'เมษายน' }, { id: 5, name: 'พฤษภาคม' }, { id: 6, name: 'มิถุนายน' },
    { id: 7, name: 'กรกฎาคม' }, { id: 8, name: 'สิงหาคม' }, { id: 9, name: 'กันยายน' },
    { id: 10, name: 'ตุลาคม' }, { id: 11, name: 'พฤศจิกายน' }, { id: 12, name: 'ธันวาคม' },
  ];

  useEffect(() => {
    const fetchData = async () => {
      try {
        const response = await axios.get('/api/transactions');
        const sortedData = response.data.sort((a, b) => new Date(a['วันที่']) - new Date(b['วันที่']));
        setData(sortedData);
      } catch (error) {
        console.error('Error:', error);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  const availableYears = useMemo(() => {
    const currentYearNum = new Date().getFullYear();
    const years = [...new Set(data.map((item) => new Date(item['วันที่']).getFullYear()))];
    if (!years.includes(currentYearNum)) {
      years.push(currentYearNum);
    }
    return years.sort((a, b) => b - a);
  }, [data]);

  const filteredData = useMemo(() => {
    return data.filter((item) => {
      const date = new Date(item['วันที่']);
      const matchYear = selectedYear === 'All' || date.getFullYear() === parseInt(selectedYear, 10);
      const matchMonth = selectedMonth === 'All' || (date.getMonth() + 1) === parseInt(selectedMonth, 10);
      return matchYear && matchMonth;
    });
  }, [data, selectedYear, selectedMonth]);

  // --- Price Trend Line Chart ---
  const lineChartData = useMemo(() => {
    return filteredData.map((item) => ({
      date: new Date(item['วันที่']).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: '2-digit' }),
      fullDate: new Date(item['วันที่']).toLocaleDateString('th-TH', { day: 'numeric', month: 'long', year: '2-digit' }),
      buyPrice: item['ราคาซื้อมะพร้าว'],
      sellPrice: item['ราคาขายมะพร้าว'],
      profitPerUnit: item['ราคาขายมะพร้าว'] - item['ราคาซื้อมะพร้าว'],
    }));
  }, [filteredData]);

  // --- Monthly Summary Chart ---
  const monthlyData = useMemo(() => {
    const grouped = {};
    filteredData.forEach((item) => {
      const date = new Date(item['วันที่']);
      const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
      const monthName = date.toLocaleDateString('th-TH', { month: 'short', year: '2-digit' });
      if (!grouped[monthKey]) {
        grouped[monthKey] = {
          name: monthName,
          totalQty: 0,
          totalCost: 0,
          totalRevenue: 0,
          netProfit: 0,
          rawSort: date.getTime(),
        };
      }
      const qty = Number(item['จำนวนขายมะพร้าว']) || 0;
      const cost = qty * (Number(item['ราคาซื้อมะพร้าว']) || 0);
      const revenue = qty * (Number(item['ราคาขายมะพร้าว']) || 0);
      grouped[monthKey].totalQty += qty;
      grouped[monthKey].totalCost += cost;
      grouped[monthKey].totalRevenue += revenue;
      grouped[monthKey].netProfit += revenue - cost;
    });
    return Object.values(grouped).sort((a, b) => a.rawSort - b.rawSort);
  }, [filteredData]);

  // --- KPI Summary ---
  const summary = useMemo(() => {
    const totalRevenue = filteredData.reduce(
      (acc, item) => acc + (Number(item['จำนวนขายมะพร้าว']) || 0) * (Number(item['ราคาขายมะพร้าว']) || 0),
      0
    );
    const totalCost = filteredData.reduce(
      (acc, item) => acc + (Number(item['จำนวนขายมะพร้าว']) || 0) * (Number(item['ราคาซื้อมะพร้าว']) || 0),
      0
    );
    const totalProfit = totalRevenue - totalCost;
    const totalQty = filteredData.reduce((acc, item) => acc + (Number(item['จำนวนขายมะพร้าว']) || 0), 0);
    const avgProfitPerUnit = totalQty > 0 ? totalProfit / totalQty : 0;
    const marginPct = totalRevenue > 0 ? (totalProfit / totalRevenue) * 100 : 0;
    return { totalRevenue, totalProfit, totalQty, avgProfitPerUnit, marginPct };
  }, [filteredData]);

  // --- GitHub-Style Sales Heatmap ---
  const heatmapYear = useMemo(() => resolveHeatmapYear(data, selectedYear), [data, selectedYear]);

  const heatmapData = useMemo(
    () => buildHeatmapDataset(data, selectedYear, heatmapMetric),
    [data, selectedYear, heatmapMetric]
  );

  const heatmapMap = useMemo(() => {
    const map = new Map();
    heatmapData.forEach((entry) => map.set(entry.date, entry));
    return map;
  }, [heatmapData]);

  const latestActiveDate = useMemo(() => {
    for (let i = heatmapData.length - 1; i >= 0; i -= 1) {
      if (heatmapData[i].units > 0) return heatmapData[i].date;
    }
    return heatmapData[heatmapData.length - 1]?.date || null;
  }, [heatmapData]);

  const inspectedDate =
    selectedHeatmapDate && heatmapMap.has(selectedHeatmapDate)
      ? selectedHeatmapDate
      : latestActiveDate;
  const inspectedEntry = inspectedDate ? heatmapMap.get(inspectedDate) : null;

  useEffect(() => {
    const el = heatmapScrollRef.current;
    if (el) {
      el.scrollLeft = el.scrollWidth;
    }
  }, [heatmapYear, loading]);

  // --- Best Day & Best Month (consistent with CoconutWrappedModal: ranked by units sold) ---
  const bestDay = useMemo(() => {
    if (filteredData.length === 0) return null;
    const dailyMap = {};
    filteredData.forEach((item) => {
      const date = new Date(item['วันที่']);
      const dateKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
      if (!dailyMap[dateKey]) {
        dailyMap[dateKey] = { dateTH: formatThaiShortDate(dateKey), qty: 0, profit: 0 };
      }
      const qty = Number(item['จำนวนขายมะพร้าว']) || 0;
      const buy = Number(item['ราคาซื้อมะพร้าว']) || 0;
      const sell = Number(item['ราคาขายมะพร้าว']) || 0;
      dailyMap[dateKey].qty += qty;
      dailyMap[dateKey].profit += qty * (sell - buy);
    });
    const days = Object.values(dailyMap).filter((d) => d.qty > 0);
    if (days.length === 0) return null;
    return days.reduce((a, b) => {
      if (b.qty !== a.qty) return b.qty > a.qty ? b : a;
      return b.profit > a.profit ? b : a;
    });
  }, [filteredData]);

  const bestMonth = useMemo(() => {
    if (monthlyData.length === 0) return null;
    return monthlyData.reduce((a, b) => {
      if (b.totalQty !== a.totalQty) return b.totalQty > a.totalQty ? b : a;
      return b.netProfit > a.netProfit ? b : a;
    });
  }, [monthlyData]);

  // --- Profit Margin % Monthly ---
  const marginData = useMemo(() => {
    return monthlyData.map((m) => ({
      name: m.name,
      margin: m.totalRevenue > 0 ? parseFloat(((m.netProfit / m.totalRevenue) * 100).toFixed(1)) : 0,
      avgProfitPerUnit: m.totalQty > 0 ? parseFloat((m.netProfit / m.totalQty).toFixed(1)) : 0,
    }));
  }, [monthlyData]);

  // --- Top 5 Months BarList ---
  const topMonths = useMemo(() => {
    const yearFiltered = data.filter((item) => {
      if (selectedYear === 'All') return true;
      return new Date(item['วันที่']).getFullYear() === parseInt(selectedYear, 10);
    });
    const grouped = {};
    yearFiltered.forEach((item) => {
      const date = new Date(item['วันที่']);
      const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
      const name = date.toLocaleDateString('th-TH', { month: 'short', year: '2-digit' });
      if (!grouped[monthKey]) {
        grouped[monthKey] = { monthKey, name, totalQty: 0, netProfit: 0 };
      }
      const qty = Number(item['จำนวนขายมะพร้าว']) || 0;
      const cost = qty * (Number(item['ราคาซื้อมะพร้าว']) || 0);
      const revenue = qty * (Number(item['ราคาขายมะพร้าว']) || 0);
      grouped[monthKey].totalQty += qty;
      grouped[monthKey].netProfit += revenue - cost;
    });

    const sorted = Object.values(grouped)
      .sort((a, b) => (b.totalQty !== a.totalQty ? b.totalQty - a.totalQty : b.netProfit - a.netProfit))
      .slice(0, 5);
    const maxQty = sorted.length > 0 ? sorted[0].totalQty : 0;
    return sorted.map((m) => ({
      ...m,
      widthPct: maxQty > 0 ? Math.max(8, (m.totalQty / maxQty) * 100) : 0,
    }));
  }, [data, selectedYear]);

  // --- Story, Dynamic Scale, On This Day & Near Round Milestone ---
  const scalePair = useMemo(
    () => getDynamicScalePair(summary.totalQty, scaleOffset),
    [summary.totalQty, scaleOffset]
  );

  const nearMilestone = useMemo(
    () => computeNearRoundMilestone(summary.totalQty, summary.totalProfit, summary.avgProfitPerUnit),
    [summary.totalQty, summary.totalProfit, summary.avgProfitPerUnit]
  );

  const onThisDay = useMemo(() => computeOnThisDay(data), [data]);

  const wrappedData = useMemo(
    () => buildWrappedStoryData(data, selectedYear),
    [data, selectedYear]
  );

  const wrappedScalePair = useMemo(
    () => getDynamicScalePair(wrappedData.totalUnits, scaleOffset),
    [wrappedData.totalUnits, scaleOffset]
  );

  const formatNumber = (num) => (num || 0).toLocaleString('th-TH', { maximumFractionDigits: 0 });
  const formatDecimal = (num) => (num || 0).toLocaleString('th-TH', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const formatCompactBaht = (num) => {
    if (!num) return '฿0';
    const abs = Math.abs(num);
    const sign = num < 0 ? '-' : '';
    if (abs >= 1000000) return `${sign}฿${(abs / 1000000).toFixed(1).replace(/\.0$/, '')}M`;
    if (abs >= 1000) return `${sign}฿${(abs / 1000).toFixed(1).replace(/\.0$/, '')}k`;
    return `${sign}฿${Math.round(abs)}`;
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-stone-50 p-10 text-center text-stone-500">
        กำลังโหลดภาพรวมธุรกิจ...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-stone-50">
      <div className="p-4 pb-28 max-w-5xl mx-auto space-y-4">
        {/* Header & Filters */}
        <div className="flex flex-col gap-3">
          <h1 className="text-xl font-bold text-stone-900 flex items-center gap-2">
            <LayoutDashboard className="text-emerald-800" size={22} /> ภาพรวมธุรกิจ
          </h1>
          <div className="flex items-center gap-2 bg-white p-2 rounded-2xl shadow-xs border border-stone-200/80">
            <Filter size={16} className="text-stone-400 ml-1" />
            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(e.target.value)}
              className="text-sm border-none focus:ring-0 text-stone-800 font-medium cursor-pointer outline-none bg-transparent flex-1"
            >
              <option value="All">ทุกปี</option>
              {availableYears.map((year) => (
                <option key={year} value={year}>
                  {year + 543}
                </option>
              ))}
            </select>
            <span className="text-stone-200">|</span>
            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="text-sm border-none focus:ring-0 text-stone-800 font-medium cursor-pointer outline-none bg-transparent flex-1"
            >
              <option value="All">ทุกเดือน</option>
              {thaiMonths.map((month) => (
                <option key={month.id} value={month.id}>
                  {month.name}
                </option>
              ))}
            </select>
          </div>

          {/* Wrapped Entry Button (Deep Forest Green) */}
          {wrappedData.totalUnits > 0 && (
            <button
              type="button"
              onClick={() => setWrappedOpen(true)}
              className="w-full min-h-[44px] bg-emerald-900 hover:bg-emerald-800 text-white text-sm sm:text-base font-semibold px-4 py-2.5 rounded-xl shadow-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Sparkles size={18} className="text-emerald-200" />
              <span>ดูสรุปผลงานปี {wrappedData.buddhistYear} (Wrapped)</span>
            </button>
          )}
        </div>

        {/* --- KPI Cards (Clean Unified Botanical White/Stone) --- */}
        <div className="grid grid-cols-2 gap-3">
          <div className="bg-white p-4 rounded-2xl shadow-xs border border-stone-200/80">
            <p className="text-xs font-medium text-stone-500 mb-1">กำไรสุทธิ</p>
            <h3 className="text-lg sm:text-xl font-bold text-emerald-700 tabular-nums">
              <NumberFlow
                value={Math.round(summary.totalProfit)}
                locales="th-TH"
                format={{ style: 'currency', currency: 'THB', maximumFractionDigits: 0 }}
              />
            </h3>
          </div>
          <div className="bg-white p-4 rounded-2xl shadow-xs border border-stone-200/80">
            <p className="text-xs font-medium text-stone-500 mb-1">รายได้รวม</p>
            <h3 className="text-lg sm:text-xl font-bold text-stone-900 tabular-nums">
              <NumberFlow
                value={Math.round(summary.totalRevenue)}
                locales="th-TH"
                format={{ style: 'currency', currency: 'THB', maximumFractionDigits: 0 }}
              />
            </h3>
          </div>
          <div className="bg-white p-4 rounded-2xl shadow-xs border border-stone-200/80">
            <p className="text-xs font-medium text-stone-500 mb-1">ขายได้</p>
            <h3 className="text-lg sm:text-xl font-bold text-stone-900 tabular-nums">
              <NumberFlow
                value={Math.round(summary.totalQty)}
                locales="th-TH"
                format={{ maximumFractionDigits: 0 }}
                suffix=" ลูก"
              />
            </h3>
          </div>
          <div className="bg-white p-4 rounded-2xl shadow-xs border border-stone-200/80">
            <p className="text-xs font-medium text-stone-500 mb-1">กำไรเฉลี่ย/ลูก</p>
            <h3 className="text-lg sm:text-xl font-bold text-stone-900 tabular-nums">
              <NumberFlow
                value={summary.avgProfitPerUnit}
                locales="th-TH"
                format={{
                  style: 'currency',
                  currency: 'THB',
                  minimumFractionDigits: 1,
                  maximumFractionDigits: 1,
                }}
              />
            </h3>
          </div>
        </div>

        {/* --- Near Round Milestone Banner (Sleek White/Stone + Subtle Emerald Bar) --- */}
        {nearMilestone && (
          <div className="bg-white p-4 rounded-2xl border border-stone-200/80 shadow-xs space-y-2.5">
            <div className="flex items-start gap-2.5">
              <Sparkles size={18} className="text-emerald-700 shrink-0 mt-0.5" />
              <p className="text-sm sm:text-base font-medium text-stone-800 leading-snug tabular-nums">
                {nearMilestone.type === 'profit' ? (
                  <>
                    ใกล้ถึงเป้าหมายใหญ่แล้ว: อีกเพียง{' '}
                    <span className="font-bold text-emerald-800">
                      <NumberFlow
                        value={Math.round(nearMilestone.remaining)}
                        locales="th-TH"
                        format={{ style: 'currency', currency: 'THB', maximumFractionDigits: 0 }}
                      />
                    </span>{' '}
                    (ประมาณ{' '}
                    <span className="font-bold text-stone-900">
                      <NumberFlow
                        value={Math.round(nearMilestone.estimatedUnitsNeeded)}
                        locales="th-TH"
                        format={{ maximumFractionDigits: 0 }}
                      />
                    </span>{' '}
                    ลูก) กำไรจะแตะ ฿{formatNumber(nearMilestone.target)}
                  </>
                ) : (
                  <>
                    ใกล้ถึงเป้าหมายใหญ่แล้ว: อีกเพียง{' '}
                    <span className="font-bold text-emerald-800">
                      <NumberFlow
                        value={Math.round(nearMilestone.remaining)}
                        locales="th-TH"
                        format={{ maximumFractionDigits: 0 }}
                      />
                    </span>{' '}
                    ลูก ยอดขายจะแตะ {formatNumber(nearMilestone.target)} ลูก
                  </>
                )}
              </p>
            </div>
            <div className="w-full h-2 bg-stone-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-emerald-700 rounded-full transition-all duration-500"
                style={{ width: `${nearMilestone.progressPct}%` }}
              />
            </div>
            <p className="text-xs text-stone-500 text-right tabular-nums font-medium">
              ความคืบหน้า {nearMilestone.progressPct}%
            </p>
          </div>
        )}

        {/* --- Dynamic Rotating Tangible Scale Card --- */}
        {summary.totalQty > 0 && (
          <div className="bg-white p-4 rounded-2xl shadow-xs border border-stone-200/80 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm sm:text-base font-bold text-stone-900">ยอดขายนี้ใหญ่แค่ไหน</h2>
              <button
                type="button"
                onClick={() => setScaleOffset((prev) => prev + 1)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-800 hover:text-emerald-900 bg-stone-50 hover:bg-stone-100 border border-stone-200/80 px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer"
              >
                <RefreshCw size={13} />
                <span>สุ่มเทียบแบบอื่น</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {scalePair.map((item) => {
                const IconComp = SCALE_ICONS[item.icon] || Truck;
                return (
                  <div
                    key={item.id}
                    className="bg-stone-50/80 border border-stone-200/70 rounded-xl p-3 flex items-start gap-3"
                  >
                    <div className="p-2 rounded-lg bg-emerald-50 text-emerald-800 shrink-0">
                      <IconComp size={18} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-stone-500">{item.label}</p>
                      <p className="text-base font-bold text-stone-900 tabular-nums leading-snug mt-0.5">
                        <NumberFlow
                          value={item.value}
                          locales="th-TH"
                          format={{
                            minimumFractionDigits: item.decimals,
                            maximumFractionDigits: item.decimals,
                          }}
                        />{' '}
                        {item.unit}
                      </p>
                      <p className="text-xs text-stone-500 tabular-nums">{item.detail}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* --- GitHub-Style Sales Heatmap --- */}
        <div className="bg-white p-4 rounded-2xl shadow-xs border border-stone-200/80 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm sm:text-base font-bold text-stone-900 flex items-center gap-2">
              <CalendarDays size={18} className="text-emerald-800 shrink-0" />
              <span>ปฏิทินยอดขายรายปี {heatmapYear + 543}</span>
            </h2>
            <div className="inline-flex bg-stone-100 p-1 rounded-lg border border-stone-200/70">
              <button
                type="button"
                onClick={() => setHeatmapMetric('units')}
                className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  heatmapMetric === 'units'
                    ? 'bg-emerald-900 text-white shadow-xs'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                จำนวนลูก
              </button>
              <button
                type="button"
                onClick={() => setHeatmapMetric('profit')}
                className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  heatmapMetric === 'profit'
                    ? 'bg-emerald-900 text-white shadow-xs'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                กำไร (฿)
              </button>
            </div>
          </div>

          <div ref={heatmapScrollRef} className="overflow-x-auto pb-1 flex justify-start md:justify-center">
            <div className="min-w-[820px] md:min-w-0 shrink-0">
              <ActivityCalendar
                data={heatmapData}
                colorScheme="light"
                theme={HEATMAP_THEME}
                labels={CALENDAR_LABELS}
                blockSize={13}
                blockMargin={3}
                blockRadius={3}
                fontSize={12}
                showTotalCount={false}
                showColorLegend
                showMonthLabels
                renderBlock={(block, activity) =>
                  cloneElement(block, {
                    onClick: () => setSelectedHeatmapDate(activity.date),
                    style: { cursor: 'pointer' },
                    stroke: inspectedDate === activity.date ? '#14532d' : undefined,
                    strokeWidth: inspectedDate === activity.date ? 2 : undefined,
                  })
                }
              />
            </div>
          </div>

          <div className="bg-stone-50 border border-stone-200/80 rounded-xl px-3.5 py-2.5 text-sm sm:text-base font-medium text-stone-800 tabular-nums">
            {inspectedEntry ? (
              inspectedEntry.units > 0 ? (
                <p>
                  {formatThaiShortDate(inspectedEntry.date)} | ขาย {formatNumber(inspectedEntry.units)} ลูก | ทุน ฿{formatDecimal(inspectedEntry.avgCost)} | ขาย ฿{formatDecimal(inspectedEntry.avgSell)} | กำไร{' '}
                  <span className="font-bold text-emerald-700">฿{formatNumber(inspectedEntry.profit)}</span>
                </p>
              ) : (
                <p className="text-stone-500">
                  {formatThaiShortDate(inspectedEntry.date)} | ไม่มีรายการขาย
                </p>
              )
            ) : (
              <p className="text-stone-500">แตะช่องวันในปฏิทินเพื่อดูรายละเอียดยอดขาย</p>
            )}
          </div>
        </div>

        {/* --- Best Day & Best Month (Unified White/Stone, Ranked by Units Sold) --- */}
        <div className="grid grid-cols-2 gap-3">
          {bestDay && (
            <div className="bg-white p-4 rounded-2xl shadow-xs border border-stone-200/80">
              <div className="flex items-center gap-1.5 mb-2">
                <Trophy size={15} className="text-emerald-800" />
                <p className="text-xs font-semibold text-stone-600">วันขายมากสุด</p>
              </div>
              <p className="text-sm sm:text-base font-bold text-stone-900 tabular-nums">{bestDay.dateTH}</p>
              <p className="text-xs sm:text-sm text-stone-800 font-medium tabular-nums mt-0.5">
                {formatNumber(bestDay.qty)} ลูก
              </p>
              <p className="text-xs text-emerald-700 tabular-nums">กำไร ฿{formatNumber(bestDay.profit)}</p>
            </div>
          )}
          {bestMonth && (
            <div className="bg-white p-4 rounded-2xl shadow-xs border border-stone-200/80">
              <div className="flex items-center gap-1.5 mb-2">
                <TrendingUp size={15} className="text-amber-700" />
                <p className="text-xs font-semibold text-stone-600">เดือนขายมากสุด</p>
              </div>
              <p className="text-sm sm:text-base font-bold text-stone-900 tabular-nums">{bestMonth.name}</p>
              <p className="text-xs sm:text-sm text-stone-800 font-medium tabular-nums mt-0.5">
                {formatNumber(bestMonth.totalQty)} ลูก
              </p>
              <p className="text-xs text-emerald-700 tabular-nums">กำไร ฿{formatNumber(bestMonth.netProfit)}</p>
            </div>
          )}
        </div>

        {/* --- On This Day Card --- */}
        {onThisDay && (
          <div className="bg-white p-4 rounded-2xl shadow-xs border border-stone-200/80 space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <History size={18} className="text-emerald-800 shrink-0" />
                <h2 className="text-sm sm:text-base font-bold text-stone-900">วันนี้เมื่อปีที่แล้ว</h2>
                {!onThisDay.isToday && (
                  <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-stone-100 text-stone-600 border border-stone-200">
                    ข้อมูลล่าสุด
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1.5 flex-wrap tabular-nums">
                <span
                  className={`text-xs font-semibold px-2.5 py-0.5 rounded-full border ${
                    onThisDay.unitsDiff > 0
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                      : onThisDay.unitsDiff < 0
                      ? 'bg-amber-50 text-amber-800 border-amber-200'
                      : 'bg-stone-100 text-stone-700 border-stone-200'
                  }`}
                >
                  {onThisDay.unitsDiff > 0
                    ? `มากกว่าปีก่อน +${formatNumber(onThisDay.unitsDiff)} ลูก`
                    : onThisDay.unitsDiff < 0
                    ? `น้อยกว่าปีก่อน -${formatNumber(Math.abs(onThisDay.unitsDiff))} ลูก`
                    : 'เท่ากับปีก่อน'}
                </span>
                <span
                  className={`text-xs font-semibold px-2.5 py-0.5 rounded-full border ${
                    onThisDay.profitDiff >= 0
                      ? 'bg-stone-50 text-emerald-800 border-stone-200'
                      : 'bg-stone-50 text-amber-800 border-stone-200'
                  }`}
                >
                  {onThisDay.profitDiff >= 0 ? '+' : '-'}฿{formatNumber(Math.abs(onThisDay.profitDiff))}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 tabular-nums">
              <div className="bg-stone-50 border border-stone-200/80 rounded-xl p-3">
                <p className="text-xs text-stone-500">{onThisDay.prevDateLabel}</p>
                <p className="text-base font-bold text-stone-800 mt-0.5">{formatNumber(onThisDay.prevUnits)} ลูก</p>
                <p className="text-xs text-stone-600">กำไร ฿{formatNumber(onThisDay.prevProfit)}</p>
              </div>
              <div className="bg-emerald-50/60 border border-emerald-200/80 rounded-xl p-3">
                <p className="text-xs text-emerald-800 font-medium">{onThisDay.currentDateLabel}</p>
                <p className="text-base font-bold text-stone-900 mt-0.5">{formatNumber(onThisDay.currentUnits)} ลูก</p>
                <p className="text-xs text-emerald-700 font-medium">กำไร ฿{formatNumber(onThisDay.currentProfit)}</p>
              </div>
            </div>
          </div>
        )}

        {/* --- Tremor-Style Top Months BarList --- */}
        {topMonths.length > 0 && (
          <div className="bg-white p-4 rounded-2xl shadow-xs border border-stone-200/80 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm sm:text-base font-bold text-stone-900 flex items-center gap-2">
                <BarChart3 size={18} className="text-emerald-800 shrink-0" />
                <span>อันดับเดือนขายดีที่สุด</span>
              </h2>
              <span className="text-xs text-stone-500">
                {selectedYear === 'All' ? 'ทุกปี' : `ปี ${parseInt(selectedYear, 10) + 543}`}
              </span>
            </div>
            <div className="space-y-2">
              {topMonths.map((item) => (
                <div
                  key={item.monthKey}
                  className="relative flex items-center justify-between gap-2 min-h-[40px] px-3 py-1.5 rounded-lg bg-stone-50 overflow-hidden"
                >
                  <div
                    className="absolute inset-y-0 left-0 bg-emerald-100/80 rounded-lg transition-all duration-300"
                    style={{ width: `${item.widthPct}%` }}
                  />
                  <span className="relative z-10 text-sm sm:text-base font-medium text-stone-800">
                    {item.name}
                  </span>
                  <span className="relative z-10 text-sm sm:text-base font-semibold text-stone-900 tabular-nums shrink-0">
                    {formatNumber(item.totalQty)} ลูก{' '}
                    <span className="text-emerald-800 font-medium">(฿{formatNumber(item.netProfit)})</span>
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* --- Chart 1: Monthly Summary (Calm 3-Tone Botanical Palette) --- */}
        <div className="bg-white p-4 rounded-2xl shadow-xs border border-stone-200/80">
          <h2 className="text-sm sm:text-base font-bold text-stone-900 mb-3">
            สรุปยอด {selectedYear === 'All' ? 'ทุกปี' : `ปี ${parseInt(selectedYear, 10) + 543}`}
            {selectedMonth !== 'All' && ` เดือน${thaiMonths.find((m) => m.id == selectedMonth)?.name}`}
          </h2>
          <div className="h-[280px] w-full text-xs min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={monthlyData} margin={{ top: 16, right: 0, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e7e5e4" />
                <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#78716c' }} axisLine={{ stroke: '#d6d3d1' }} tickLine={false} />
                <YAxis
                  yAxisId="left"
                  orientation="left"
                  stroke="#78716c"
                  tick={{ fontSize: 10, fill: '#78716c' }}
                  tickFormatter={formatCompactBaht}
                  width={52}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  stroke="#78716c"
                  tick={{ fontSize: 10, fill: '#78716c' }}
                  width={36}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  formatter={(value, name) => [
                    name === 'จำนวน (ลูก)' ? `${formatNumber(value)} ลูก` : `฿${formatNumber(value)}`,
                    name,
                  ]}
                  labelStyle={{ color: '#1c1917', fontWeight: 600 }}
                  contentStyle={{ borderRadius: '10px', borderColor: '#d6d3d1' }}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar yAxisId="left" dataKey="totalCost" name="ต้นทุน" fill="#94a3b8" radius={[4, 4, 0, 0]} barSize={16} />
                <Bar yAxisId="left" dataKey="netProfit" name="กำไร" fill="#15803d" radius={[4, 4, 0, 0]} barSize={16} />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="totalQty"
                  name="จำนวน (ลูก)"
                  stroke="#d97706"
                  strokeWidth={2.5}
                  dot={{ r: 3.5, fill: '#d97706', stroke: '#ffffff', strokeWidth: 1.5 }}
                  activeDot={{ r: 5 }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* --- Chart 2: Profit Margin % Monthly --- */}
        {marginData.length > 1 && (
          <div className="bg-white p-4 rounded-2xl shadow-xs border border-stone-200/80">
            <h2 className="text-sm sm:text-base font-bold text-stone-900 mb-1">% Profit Margin & กำไร/ลูก รายเดือน</h2>
            <p className="text-xs text-stone-500 mb-3">ดูว่าต้นทุนกินกำไรมากขึ้นไหม</p>
            <div className="h-[220px] w-full text-xs min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={marginData} margin={{ top: 10, right: 0, left: -10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e7e5e4" />
                  <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#78716c' }} axisLine={{ stroke: '#d6d3d1' }} tickLine={false} />
                  <YAxis yAxisId="left" orientation="left" tick={{ fontSize: 10, fill: '#78716c' }} unit="%" axisLine={false} tickLine={false} />
                  <YAxis
                    yAxisId="right"
                    orientation="right"
                    tick={{ fontSize: 10, fill: '#78716c' }}
                    tickFormatter={(v) => `฿${v}`}
                    width={42}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    formatter={(value, name) => [name === 'Margin %' ? `${value}%` : `฿${value}`, name]}
                    labelStyle={{ color: '#1c1917', fontWeight: 600 }}
                    contentStyle={{ borderRadius: '10px', borderColor: '#d6d3d1' }}
                  />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar yAxisId="left" dataKey="margin" name="Margin %" fill="#15803d" radius={[4, 4, 0, 0]} barSize={10} />
                  <Line yAxisId="right" type="monotone" dataKey="avgProfitPerUnit" name="กำไร/ลูก (฿)" stroke="#b45309" strokeWidth={2} dot={{ r: 3 }} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {/* --- Chart 3: Price Trend --- */}
        <div className="bg-white p-4 rounded-2xl shadow-xs border border-stone-200/80">
          <h2 className="text-sm sm:text-base font-bold text-stone-900 mb-3">แนวโน้มราคาซื้อ-ขาย</h2>
          <div className="h-[250px] w-full text-xs min-w-0">
            <ResponsiveContainer>
              <LineChart data={lineChartData} margin={{ top: 10, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e7e5e4" />
                <XAxis
                  dataKey="date"
                  tick={{ fontSize: 10, fill: '#78716c' }}
                  minTickGap={45}
                  interval="preserveStartEnd"
                  axisLine={{ stroke: '#d6d3d1' }}
                  tickLine={false}
                />
                <YAxis
                  domain={['auto', 'auto']}
                  tick={{ fontSize: 10, fill: '#78716c' }}
                  tickFormatter={(v) => `฿${v}`}
                  width={44}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  labelFormatter={(label, payload) => payload[0]?.payload.fullDate || label}
                  contentStyle={{ borderRadius: '10px', borderColor: '#d6d3d1' }}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Line type="monotone" dataKey="sellPrice" name="ราคาขาย" stroke="#15803d" strokeWidth={1.75} dot={{ r: 0 }} />
                <Line type="monotone" dataKey="buyPrice" name="ราคาซื้อ" stroke="#b45309" strokeWidth={1.75} dot={{ r: 0 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <CoconutWrappedModal
          isOpen={wrappedOpen}
          onClose={() => setWrappedOpen(false)}
          storyData={wrappedData}
          scalePair={wrappedScalePair}
          scaleOffset={scaleOffset}
        />
      </div>
    </div>
  );
}
