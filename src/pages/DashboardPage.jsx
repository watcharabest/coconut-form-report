// src/pages/DashboardPage.jsx
import { cloneElement, useState, useEffect, useMemo, useRef } from 'react';
import axios from 'axios';
import NumberFlow from '@number-flow/react';
import { ActivityCalendar } from 'react-activity-calendar';
import {
    LineChart, Line, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, ComposedChart, Area
} from 'recharts';
import { LayoutDashboard, TrendingUp, Filter, Trophy, CalendarDays, BarChart3, Sparkles, Truck, Building2, History } from 'lucide-react';
import { buildHeatmapDataset, formatThaiShortDate, resolveHeatmapYear } from '../lib/heatmapAnalytics';
import {
    buildWrappedStoryData,
    computeNearRoundMilestone,
    computeOnThisDay,
    computeTangibleScale,
} from '../lib/storyAnalytics';
import CoconutWrappedModal from '../components/CoconutWrappedModal';

const HEATMAP_THEME = {
    light: ['#f3f4f6', '#dcfce7', '#86efac', '#22c55e', '#15803d'],
};

const CALENDAR_LABELS = {
    months: ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'],
    weekdays: ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'],
    legend: {
        less: 'น้อย',
        more: 'ขายดีมาก',
    },
};

export default function DashboardPage() {
    const [data, setData] = useState([]);
    const [loading, setLoading] = useState(true);
    const [selectedYear, setSelectedYear] = useState(() => new Date().getFullYear().toString());
    const [selectedMonth, setSelectedMonth] = useState('All');
    const [heatmapMetric, setHeatmapMetric] = useState('units');
    const [selectedHeatmapDate, setSelectedHeatmapDate] = useState(null);
    const [wrappedOpen, setWrappedOpen] = useState(false);
    const heatmapScrollRef = useRef(null);

    const thaiMonths = [
        { id: 1, name: 'มกราคม' }, { id: 2, name: 'กุมภาพันธ์' }, { id: 3, name: 'มีนาคม' },
        { id: 4, name: 'เมษายน' }, { id: 5, name: 'พฤษภาคม' }, { id: 6, name: 'มิถุนายน' },
        { id: 7, name: 'กรกฎาคม' }, { id: 8, name: 'สิงหาคม' }, { id: 9, name: 'กันยายน' },
        { id: 10, name: 'ตุลาคม' }, { id: 11, name: 'พฤศจิกายน' }, { id: 12, name: 'ธันวาคม' }
    ];

    useEffect(() => {
        const fetchData = async () => {
            try {
                const response = await axios.get('/api/transactions');
                const sortedData = response.data.sort((a, b) => new Date(a['วันที่']) - new Date(b['วันที่']));
                setData(sortedData);
            } catch (error) {
                console.error("Error:", error);
            } finally {
                setLoading(false);
            }
        };
        fetchData();
    }, []);

    const availableYears = useMemo(() => {
        const currentYearNum = new Date().getFullYear();
        const years = [...new Set(data.map(item => new Date(item['วันที่']).getFullYear()))];
        if (!years.includes(currentYearNum)) {
            years.push(currentYearNum);
        }
        return years.sort((a, b) => b - a);
    }, [data]);

    const filteredData = useMemo(() => {
        return data.filter(item => {
            const date = new Date(item['วันที่']);
            const matchYear = selectedYear === 'All' || date.getFullYear() === parseInt(selectedYear);
            const matchMonth = selectedMonth === 'All' || (date.getMonth() + 1) === parseInt(selectedMonth);
            return matchYear && matchMonth;
        });
    }, [data, selectedYear, selectedMonth]);

    // --- กราฟเส้น Price Trend ---
    const lineChartData = useMemo(() => {
        return filteredData.map(item => ({
            date: new Date(item['วันที่']).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: '2-digit' }),
            fullDate: new Date(item['วันที่']).toLocaleDateString('th-TH', { day: 'numeric', month: 'long', year: '2-digit' }),
            buyPrice: item['ราคาซื้อมะพร้าว'],
            sellPrice: item['ราคาขายมะพร้าว'],
            profitPerUnit: item['ราคาขายมะพร้าว'] - item['ราคาซื้อมะพร้าว']
        }));
    }, [filteredData]);

    // --- กราฟแท่งรายเดือน ---
    const monthlyData = useMemo(() => {
        const grouped = {};
        filteredData.forEach(item => {
            const date = new Date(item['วันที่']);
            const monthKey = `${date.getFullYear()}-${date.getMonth()}`;
            const monthName = date.toLocaleDateString('th-TH', { month: 'short', year: '2-digit' });
            if (!grouped[monthKey]) {
                grouped[monthKey] = { name: monthName, totalQty: 0, totalCost: 0, totalRevenue: 0, netProfit: 0, rawSort: date.getTime() };
            }
            const qty = item['จำนวนขายมะพร้าว'];
            const cost = qty * item['ราคาซื้อมะพร้าว'];
            const revenue = qty * item['ราคาขายมะพร้าว'];
            grouped[monthKey].totalQty += qty;
            grouped[monthKey].totalCost += cost;
            grouped[monthKey].totalRevenue += revenue;
            grouped[monthKey].netProfit += (revenue - cost);
        });
        return Object.values(grouped).sort((a, b) => a.rawSort - b.rawSort);
    }, [filteredData]);

    // --- KPI Summary ---
    const summary = useMemo(() => {
        const totalRevenue = filteredData.reduce((acc, item) => acc + (item['จำนวนขายมะพร้าว'] * item['ราคาขายมะพร้าว']), 0);
        const totalCost = filteredData.reduce((acc, item) => acc + (item['จำนวนขายมะพร้าว'] * item['ราคาซื้อมะพร้าว']), 0);
        const totalProfit = totalRevenue - totalCost;
        const totalQty = filteredData.reduce((acc, item) => acc + item['จำนวนขายมะพร้าว'], 0);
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

    // --- วันขายดีที่สุด ---
    const bestWorstDays = useMemo(() => {
        // กรองข้อมูลตั้งแต่เมษายน 68 (ค.ศ. 2025) เป็นต้นไป
        const validData = filteredData.filter(item => new Date(item['วันที่']) >= new Date('2025-04-01'));
        if (validData.length === 0) return null;
        const dailyMap = {};
        validData.forEach(item => {
            const dateKey = new Date(item['วันที่']).toDateString();
            const dateTH = new Date(item['วันที่']).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: '2-digit' });
            if (!dailyMap[dateKey]) dailyMap[dateKey] = { dateTH, qty: 0, profit: 0 };
            const qty = item['จำนวนขายมะพร้าว'];
            dailyMap[dateKey].qty += qty;
            dailyMap[dateKey].profit += (qty * item['ราคาขายมะพร้าว']) - (qty * item['ราคาซื้อมะพร้าว']);
        });
        const days = Object.values(dailyMap);
        const best = days.reduce((a, b) => a.profit > b.profit ? a : b);
        return { best };
    }, [filteredData]);

    // --- เดือนทำสถิติสูงสุด ---
    const bestMonth = useMemo(() => {
        if (monthlyData.length === 0) return null;
        return monthlyData.reduce((a, b) => a.netProfit > b.netProfit ? a : b);
    }, [monthlyData]);

    // --- Profit Margin % รายเดือน ---
    const marginData = useMemo(() => {
        return monthlyData.map(m => ({
            name: m.name,
            margin: m.totalRevenue > 0 ? parseFloat(((m.netProfit / m.totalRevenue) * 100).toFixed(1)) : 0,
            avgProfitPerUnit: m.totalQty > 0 ? parseFloat((m.netProfit / m.totalQty).toFixed(1)) : 0,
        }));
    }, [monthlyData]);

    // --- Top 5 เดือนขายดีที่สุด (BarList สำหรับปีที่เลือก หรือทุกปี) ---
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

    // --- Story, Scale, On This Day & Near Round Milestone ---
    const tangibleScale = useMemo(
        () => computeTangibleScale(summary.totalQty),
        [summary.totalQty]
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

    if (loading) return <div className="p-10 text-center text-gray-500">กำลังโหลด Dashboard...</div>;

    return (
        <div className="p-4 pb-24 max-w-5xl mx-auto space-y-4">

            {/* Header & Filters */}
            <div className="flex flex-col gap-3">
                <h1 className="text-xl font-bold text-gray-800 flex items-center gap-2">
                    <LayoutDashboard className="text-green-600" size={22} /> ภาพรวมธุรกิจ
                </h1>
                <div className="flex items-center gap-2 bg-white p-2 rounded-lg shadow-sm border border-gray-200">
                    <Filter size={16} className="text-gray-500 ml-1" />
                    <select value={selectedYear} onChange={(e) => setSelectedYear(e.target.value)}
                        className="text-sm border-none focus:ring-0 text-gray-700 font-medium cursor-pointer outline-none bg-transparent flex-1">
                        <option value="All">ทุกปี</option>
                        {availableYears.map(year => (<option key={year} value={year}>{year + 543}</option>))}
                    </select>
                    <span className="text-gray-300">|</span>
                    <select value={selectedMonth} onChange={(e) => setSelectedMonth(e.target.value)}
                        className="text-sm border-none focus:ring-0 text-gray-700 font-medium cursor-pointer outline-none bg-transparent flex-1">
                        <option value="All">ทุกเดือน</option>
                        {thaiMonths.map(month => (<option key={month.id} value={month.id}>{month.name}</option>))}
                    </select>
                </div>

                {/* Wrapped Entry Button */}
                {wrappedData.totalUnits > 0 && (
                    <button
                        type="button"
                        onClick={() => setWrappedOpen(true)}
                        className="w-full min-h-[44px] bg-green-600 hover:bg-green-700 text-white text-sm sm:text-base font-semibold px-4 py-2.5 rounded-xl shadow-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                        <Sparkles size={18} />
                        <span>ดูสรุปผลงานปี {wrappedData.buddhistYear} (Wrapped)</span>
                    </button>
                )}
            </div>

            {/* --- KPI Cards (2x2 grid for mobile) --- */}
            <div className="grid grid-cols-2 gap-3">
                <div className="bg-white p-4 rounded-xl shadow-sm border border-green-100">
                    <p className="text-xs text-gray-500 mb-1">กำไรสุทธิ</p>
                    <h3 className="text-lg font-bold text-green-600 tabular-nums">
                        <NumberFlow
                            value={Math.round(summary.totalProfit)}
                            locales="th-TH"
                            format={{ style: 'currency', currency: 'THB', maximumFractionDigits: 0 }}
                        />
                    </h3>
                </div>
                <div className="bg-white p-4 rounded-xl shadow-sm border border-blue-100">
                    <p className="text-xs text-gray-500 mb-1">รายได้รวม</p>
                    <h3 className="text-lg font-bold text-blue-600 tabular-nums">
                        <NumberFlow
                            value={Math.round(summary.totalRevenue)}
                            locales="th-TH"
                            format={{ style: 'currency', currency: 'THB', maximumFractionDigits: 0 }}
                        />
                    </h3>
                </div>
                <div className="bg-white p-4 rounded-xl shadow-sm border border-orange-100">
                    <p className="text-xs text-gray-500 mb-1">ขายได้</p>
                    <h3 className="text-lg font-bold text-orange-600 tabular-nums">
                        <NumberFlow
                            value={Math.round(summary.totalQty)}
                            locales="th-TH"
                            format={{ maximumFractionDigits: 0 }}
                            suffix=" ลูก"
                        />
                    </h3>
                </div>
                <div className="bg-white p-4 rounded-xl shadow-sm border border-purple-100">
                    <p className="text-xs text-gray-500 mb-1">กำไรเฉลี่ย/ลูก</p>
                    <h3 className="text-lg font-bold text-purple-600 tabular-nums">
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

            {/* --- Near Round Milestone Countdown Banner (Conditional <=10%) --- */}
            {nearMilestone && (
                <div className="bg-gradient-to-r from-amber-50 via-emerald-50 to-white p-4 rounded-xl border border-amber-200 shadow-sm space-y-2.5">
                    <div className="flex items-start gap-2.5">
                        <Sparkles size={18} className="text-amber-600 shrink-0 mt-0.5" />
                        <p className="text-sm sm:text-base font-semibold text-gray-800 leading-snug tabular-nums">
                            {nearMilestone.type === 'profit'
                                ? `ใกล้ถึงเป้าหมายใหญ่แล้ว: อีกเพียง ฿${formatNumber(nearMilestone.remaining)} (ประมาณ ${formatNumber(nearMilestone.estimatedUnitsNeeded)} ลูก) กำไรจะแตะ ฿${formatNumber(nearMilestone.target)}`
                                : `ใกล้ถึงเป้าหมายใหญ่แล้ว: อีกเพียง ${formatNumber(nearMilestone.remaining)} ลูก ยอดขายจะแตะ ${formatNumber(nearMilestone.target)} ลูก`}
                        </p>
                    </div>
                    <div className="w-full h-2.5 bg-amber-100 rounded-full overflow-hidden">
                        <div
                            className="h-full bg-green-600 rounded-full transition-all duration-500"
                            style={{ width: `${nearMilestone.progressPct}%` }}
                        />
                    </div>
                    <p className="text-xs text-gray-600 text-right tabular-nums font-medium">
                        ความคืบหน้า {nearMilestone.progressPct}%
                    </p>
                </div>
            )}

            {/* --- Tangible Scale Card --- */}
            {summary.totalQty > 0 && (
                <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-200 space-y-3">
                    <h2 className="text-sm sm:text-base font-bold text-gray-800">ยอดขายนี้ใหญ่แค่ไหน</h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div className="bg-emerald-50/70 border border-emerald-100 rounded-xl p-3 flex items-start gap-2.5">
                            <Truck size={20} className="text-green-700 shrink-0 mt-0.5" />
                            <p className="text-sm sm:text-base text-gray-800 leading-snug tabular-nums">
                                <span className="font-bold">น้ำหนักมะพร้าวรวม ~{tangibleScale.totalTons.toLocaleString('th-TH')} ตัน</span>{' '}
                                <span className="text-gray-600">(เท่ารถกระบะ {formatNumber(tangibleScale.pickupTrucks)} คัน)</span>
                            </p>
                        </div>
                        <div className="bg-emerald-50/70 border border-emerald-100 rounded-xl p-3 flex items-start gap-2.5">
                            <Building2 size={20} className="text-green-700 shrink-0 mt-0.5" />
                            <p className="text-sm sm:text-base text-gray-800 leading-snug tabular-nums">
                                <span className="font-bold">วางซ้อนกันสูง {tangibleScale.heightKm.toLocaleString('th-TH')} กม.</span>{' '}
                                <span className="text-gray-600">(สูงกว่าตึกใบหยก 2 ถึง {tangibleScale.baiyokeMultiples.toLocaleString('th-TH')} เท่า)</span>
                            </p>
                        </div>
                    </div>
                </div>
            )}

            {/* --- GitHub-Style Sales Heatmap --- */}
            <div className="bg-white p-4 rounded-xl shadow-md border border-gray-200 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-sm sm:text-base font-bold text-gray-800 flex items-center gap-2">
                        <CalendarDays size={18} className="text-green-600 shrink-0" />
                        <span>ปฏิทินยอดขายรายปี {heatmapYear + 543}</span>
                    </h2>
                    <div className="inline-flex bg-gray-100 p-1 rounded-lg border border-gray-200">
                        <button
                            type="button"
                            onClick={() => setHeatmapMetric('units')}
                            className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                                heatmapMetric === 'units'
                                    ? 'bg-green-600 text-white shadow-xs'
                                    : 'text-gray-600 hover:text-gray-900'
                            }`}
                        >
                            จำนวนลูก
                        </button>
                        <button
                            type="button"
                            onClick={() => setHeatmapMetric('profit')}
                            className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                                heatmapMetric === 'profit'
                                    ? 'bg-green-600 text-white shadow-xs'
                                    : 'text-gray-600 hover:text-gray-900'
                            }`}
                        >
                            กำไร (฿)
                        </button>
                    </div>
                </div>

                <div ref={heatmapScrollRef} className="overflow-x-auto pb-1">
                    <div className="min-w-[820px]">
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

                <div className="bg-green-50/70 border border-green-200 rounded-lg px-3.5 py-2.5 text-sm sm:text-base font-medium text-gray-800">
                    {inspectedEntry ? (
                        inspectedEntry.units > 0 ? (
                            <p>
                                {formatThaiShortDate(inspectedEntry.date)} | ขาย {formatNumber(inspectedEntry.units)} ลูก | ทุน ฿{formatDecimal(inspectedEntry.avgCost)} | ขาย ฿{formatDecimal(inspectedEntry.avgSell)} | กำไร{' '}
                                <span className="font-bold text-green-700">฿{formatNumber(inspectedEntry.profit)}</span>
                            </p>
                        ) : (
                            <p className="text-gray-600">
                                {formatThaiShortDate(inspectedEntry.date)} | ไม่มีรายการขาย
                            </p>
                        )
                    ) : (
                        <p className="text-gray-500">แตะช่องวันในปฏิทินเพื่อดูรายละเอียดยอดขาย</p>
                    )}
                </div>
            </div>

            {/* --- Motivation Cards (วันขายดีสุด + เดือนปังสุด) --- */}
            <div className="grid grid-cols-2 gap-3">
                {bestWorstDays && (
                    <div className="bg-gradient-to-br from-green-50 to-emerald-50 p-4 rounded-xl border border-green-200">
                        <div className="flex items-center gap-1 mb-2">
                            <Trophy size={14} className="text-green-600" />
                            <p className="text-xs font-semibold text-green-700">วันขายดีสุด</p>
                        </div>
                        <p className="text-sm font-bold text-gray-800">{bestWorstDays.best.dateTH}</p>
                        <p className="text-xs text-gray-600">{formatNumber(bestWorstDays.best.qty)} ลูก</p>
                        <p className="text-xs text-gray-600">กำไร ฿{formatNumber(bestWorstDays.best.profit)}</p>
                    </div>
                )}
                {bestMonth && (
                    <div className="bg-gradient-to-br from-purple-50 to-pink-50 p-4 rounded-xl border border-purple-200">
                        <div className="flex items-center gap-1 mb-2">
                            <TrendingUp size={14} className="text-purple-600" />
                            <p className="text-xs font-semibold text-purple-700">เดือนขายดีสุด</p>
                        </div>
                        <p className="text-sm font-bold text-gray-800">{bestMonth.name}</p>
                        <p className="text-xs text-gray-600">{formatNumber(bestMonth.totalQty)} ลูก</p>
                        <p className="text-xs text-gray-600">กำไร ฿{formatNumber(bestMonth.netProfit)}</p>
                    </div>
                )}
            </div>

            {/* --- On This Day Card --- */}
            {onThisDay && (
                <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-200 space-y-3">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                        <h2 className="text-sm sm:text-base font-bold text-gray-800 flex items-center gap-2">
                            <History size={18} className="text-green-600 shrink-0" />
                            <span>วันนี้เมื่อปีที่แล้ว</span>
                        </h2>
                        <span
                            className={`text-xs font-semibold px-2.5 py-1 rounded-full tabular-nums ${
                                onThisDay.unitsDiff > 0
                                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                    : onThisDay.unitsDiff < 0
                                    ? 'bg-rose-50 text-rose-700 border border-rose-200'
                                    : 'bg-gray-100 text-gray-700 border border-gray-200'
                            }`}
                        >
                            {onThisDay.unitsDiff > 0
                                ? `มากกว่าปีก่อน +${formatNumber(onThisDay.unitsDiff)} ลูก`
                                : onThisDay.unitsDiff < 0
                                ? `น้อยกว่าปีก่อน -${formatNumber(Math.abs(onThisDay.unitsDiff))} ลูก`
                                : 'เท่ากับปีก่อน'}
                        </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5 tabular-nums">
                        <div className="bg-gray-50 border border-gray-200 rounded-xl p-3">
                            <p className="text-xs text-gray-500">{onThisDay.prevDateLabel}</p>
                            <p className="text-base font-bold text-gray-800 mt-0.5">{formatNumber(onThisDay.prevUnits)} ลูก</p>
                            <p className="text-xs text-gray-600">กำไร ฿{formatNumber(onThisDay.prevProfit)}</p>
                        </div>
                        <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-3">
                            <p className="text-xs text-emerald-700 font-medium">{onThisDay.currentDateLabel}</p>
                            <p className="text-base font-bold text-gray-900 mt-0.5">{formatNumber(onThisDay.currentUnits)} ลูก</p>
                            <p className="text-xs text-emerald-700 font-medium">กำไร ฿{formatNumber(onThisDay.currentProfit)}</p>
                        </div>
                    </div>
                </div>
            )}

            {/* --- Tremor-Style Top Months BarList --- */}
            {topMonths.length > 0 && (
                <div className="bg-white p-4 rounded-2xl shadow-sm border border-gray-100 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                        <h2 className="text-sm sm:text-base font-bold text-gray-800 flex items-center gap-2">
                            <BarChart3 size={18} className="text-green-600 shrink-0" />
                            <span>อันดับเดือนขายดีที่สุด</span>
                        </h2>
                        <span className="text-xs text-gray-500">
                            {selectedYear === 'All' ? 'ทุกปี' : `ปี ${parseInt(selectedYear, 10) + 543}`}
                        </span>
                    </div>
                    <div className="space-y-2">
                        {topMonths.map((item) => (
                            <div
                                key={item.monthKey}
                                className="relative flex items-center justify-between gap-2 min-h-[40px] px-3 py-1.5 rounded-lg bg-gray-50/70 overflow-hidden"
                            >
                                <div
                                    className="absolute inset-y-0 left-0 bg-emerald-100/80 rounded-lg transition-all duration-300"
                                    style={{ width: `${item.widthPct}%` }}
                                />
                                <span className="relative z-10 text-sm sm:text-base font-medium text-gray-800">
                                    {item.name}
                                </span>
                                <span className="relative z-10 text-sm sm:text-base font-semibold text-gray-900 tabular-nums shrink-0">
                                    {formatNumber(item.totalQty)} ลูก{' '}
                                    <span className="text-green-700 font-medium">(฿{formatNumber(item.netProfit)})</span>
                                </span>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* --- กราฟสรุปยอดรายเดือน --- */}
            <div className="bg-white p-4 rounded-xl shadow-md border border-gray-200">
                <h2 className="text-sm font-bold text-gray-700 mb-3">
                    สรุปยอด {selectedYear === 'All' ? 'ทุกปี' : `ปี ${parseInt(selectedYear) + 543}`}
                    {selectedMonth !== 'All' && ` เดือน${thaiMonths.find(m => m.id == selectedMonth)?.name}`}
                </h2>
                <div className="h-[280px] w-full text-xs min-w-0">
                    <ResponsiveContainer width="100%" height="100%">
                        <ComposedChart data={monthlyData} margin={{ top: 16, right: 0, left: 0, bottom: 0 }}>
                            <CartesianGrid strokeDasharray="3 3" vertical={false} />
                            <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                            <YAxis
                                yAxisId="left"
                                orientation="left"
                                stroke="#8884d8"
                                tick={{ fontSize: 10 }}
                                tickFormatter={formatCompactBaht}
                                width={52}
                            />
                            <YAxis yAxisId="right" orientation="right" stroke="#ff7300" tick={{ fontSize: 10 }} width={36} />
                            <Tooltip
                                formatter={(value, name) => [
                                    name === 'จำนวน (ลูก)' ? `${formatNumber(value)} ลูก` : `฿${formatNumber(value)}`,
                                    name
                                ]}
                                labelStyle={{ color: '#111827', fontWeight: 600 }}
                            />
                            <Legend wrapperStyle={{ fontSize: 11 }} />
                            <Bar yAxisId="left" dataKey="totalCost" name="ต้นทุน" fill="#fca5a5" radius={[4, 4, 0, 0]} barSize={16} />
                            <Bar yAxisId="left" dataKey="netProfit" name="กำไร" fill="#16a34a" radius={[4, 4, 0, 0]} barSize={16} />
                            <Area yAxisId="right" type="monotone" dataKey="totalQty" name="จำนวน (ลูก)" fill="#ffedd5" stroke="#f97316" strokeWidth={2} />
                        </ComposedChart>
                    </ResponsiveContainer>
                </div>
            </div>

            {/* --- กราฟ Profit Margin % รายเดือน --- */}
            {marginData.length > 1 && (
                <div className="bg-white p-4 rounded-xl shadow-md border border-gray-200">
                    <h2 className="text-sm font-bold text-gray-700 mb-1">% Profit Margin & กำไร/ลูก รายเดือน</h2>
                    <p className="text-xs text-gray-400 mb-3">ดูว่าต้นทุนกินกำไรมากขึ้นไหม</p>
                    <div className="h-[220px] w-full text-xs min-w-0">
                        <ResponsiveContainer width="100%" height="100%">
                            <ComposedChart data={marginData} margin={{ top: 10, right: 0, left: -10, bottom: 0 }}>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                                <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                                <YAxis yAxisId="left" orientation="left" tick={{ fontSize: 10 }} unit="%" />
                                <YAxis
                                    yAxisId="right"
                                    orientation="right"
                                    tick={{ fontSize: 10 }}
                                    tickFormatter={(v) => `฿${v}`}
                                    width={42}
                                />
                                <Tooltip
                                    formatter={(value, name) => [
                                        name === 'Margin %' ? `${value}%` : `฿${value}`,
                                        name
                                    ]}
                                    labelStyle={{ color: '#111827', fontWeight: 600 }}
                                />
                                <Legend wrapperStyle={{ fontSize: 11 }} />
                                <Bar yAxisId="left" dataKey="margin" name="Margin %" fill="#8b5cf6" radius={[4, 4, 0, 0]} barSize={10} />
                                <Line yAxisId="right" type="monotone" dataKey="avgProfitPerUnit" name="กำไร/ลูก (฿)" stroke="#f59e0b" strokeWidth={2} dot={{ r: 3 }} />
                            </ComposedChart>
                        </ResponsiveContainer>
                    </div>
                </div>
            )}

            {/* --- กราฟเส้นแนวโน้มราคา --- */}
            <div className="bg-white p-4 rounded-xl shadow-md border border-gray-200">
                <h2 className="text-sm font-bold text-gray-700 mb-3">แนวโน้มราคาซื้อ-ขาย</h2>
                <div className="h-[250px] w-full text-xs min-w-0">
                    <ResponsiveContainer>
                        <LineChart data={lineChartData} margin={{ top: 10, right: 8, left: 0, bottom: 0 }}>
                            <CartesianGrid strokeDasharray="3 3" vertical={false} />
                            <XAxis
                                dataKey="date"
                                tick={{ fontSize: 10 }}
                                minTickGap={45}
                                interval="preserveStartEnd"
                            />
                            <YAxis
                                domain={['auto', 'auto']}
                                tick={{ fontSize: 10 }}
                                tickFormatter={(v) => `฿${v}`}
                                width={44}
                            />
                            <Tooltip labelFormatter={(label, payload) => payload[0]?.payload.fullDate || label} />
                            <Legend wrapperStyle={{ fontSize: 11 }} />
                            <Line type="monotone" dataKey="sellPrice" name="ราคาขาย" stroke="#16a34a" strokeWidth={1.5} dot={{ r: 0 }} />
                            <Line type="monotone" dataKey="buyPrice" name="ราคาซื้อ" stroke="#ef4444" strokeWidth={1.5} dot={{ r: 0 }} />
                        </LineChart>
                    </ResponsiveContainer>
                </div>
            </div>

            <CoconutWrappedModal
                isOpen={wrappedOpen}
                onClose={() => setWrappedOpen(false)}
                storyData={wrappedData}
            />
        </div>
    );
}