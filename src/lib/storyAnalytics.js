// src/lib/storyAnalytics.js
import { formatThaiShortDate, resolveHeatmapYear } from './heatmapAnalytics.js';

const THAI_FULL_MONTHS = [
  'มกราคม',
  'กุมภาพันธ์',
  'มีนาคม',
  'เมษายน',
  'พฤษภาคม',
  'มิถุนายน',
  'กรกฎาคม',
  'สิงหาคม',
  'กันยายน',
  'ตุลาคม',
  'พฤศจิกายน',
  'ธันวาคม',
];

const PROFIT_MILESTONES = [100000, 250000, 500000, 750000, 1000000, 1500000, 2000000];
const UNIT_MILESTONES = [5000, 10000, 20000, 25000, 30000, 35000, 40000, 50000];

const KG_PER_COCONUT = 1.2;
const HEIGHT_M_PER_COCONUT = 0.18;
const BAIYOKE_HEIGHT_M = 304;
const PICKUP_CAPACITY_KG = 1000;

function toDateKey(input) {
  if (!input) return '';
  if (typeof input === 'string') {
    const match = input.match(/^(\d{4}-\d{2}-\d{2})/);
    if (match) return match[1];
  }
  const d = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(d.getTime())) return '';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function round1(val) {
  return Math.round(val * 10) / 10;
}

function aggregateByDay(transactions = []) {
  const dailyMap = new Map();
  for (const item of transactions) {
    const key = toDateKey(item?.['วันที่']);
    if (!key) continue;
    const buy = Number(item?.['ราคาซื้อมะพร้าว']) || 0;
    const qty = Number(item?.['จำนวนขายมะพร้าว']) || 0;
    const sell = Number(item?.['ราคาขายมะพร้าว']) || 0;
    const revenue = qty * sell;
    const profit = revenue - qty * buy;

    const existing = dailyMap.get(key) || { dateKey: key, units: 0, profit: 0, revenue: 0 };
    existing.units += qty;
    existing.profit += profit;
    existing.revenue += revenue;
    dailyMap.set(key, existing);
  }
  return dailyMap;
}

/**
 * 1. Convert coconut count into tangible real-world weight & height comparisons.
 */
export function computeTangibleScale(totalUnits = 0) {
  const units = Math.max(0, Number(totalUnits) || 0);
  const totalKg = units * KG_PER_COCONUT;
  const totalTons = round1(totalKg / 1000);
  const pickupTrucks = Math.round(totalKg / PICKUP_CAPACITY_KG);
  const totalHeightM = units * HEIGHT_M_PER_COCONUT;
  const heightKm = round1(totalHeightM / 1000);
  const baiyokeMultiples = round1(totalHeightM / BAIYOKE_HEIGHT_M);

  return {
    totalTons,
    pickupTrucks,
    heightKm,
    baiyokeMultiples,
  };
}

/**
 * 2. Compare today (or latest transaction date) against the same day last year (+-2 days fallback).
 */
export function computeOnThisDay(transactions = [], referenceDate = new Date()) {
  const dailyMap = aggregateByDay(transactions);
  if (dailyMap.size === 0) return null;

  const todayKey = toDateKey(referenceDate);
  let anchorKey = dailyMap.has(todayKey) ? todayKey : null;
  if (!anchorKey) {
    const sortedKeys = [...dailyMap.keys()].sort();
    anchorKey = sortedKeys[sortedKeys.length - 1];
  }

  const currentEntry = dailyMap.get(anchorKey);
  if (!currentEntry) return null;

  const [y, m, d] = anchorKey.split('-').map(Number);
  const prevYear = y - 1;
  const offsets = [0, -1, 1, -2, 2];
  let matchedKey = null;

  for (const offset of offsets) {
    const candidate = new Date(prevYear, m - 1, d + offset, 12, 0, 0, 0);
    const candidateKey = toDateKey(candidate);
    if (dailyMap.has(candidateKey)) {
      matchedKey = candidateKey;
      break;
    }
  }

  if (!matchedKey) return null;
  const prevEntry = dailyMap.get(matchedKey);

  return {
    currentDateLabel: formatThaiShortDate(anchorKey),
    prevDateLabel: formatThaiShortDate(matchedKey),
    currentUnits: currentEntry.units,
    currentProfit: currentEntry.profit,
    prevUnits: prevEntry.units,
    prevProfit: prevEntry.profit,
    unitsDiff: currentEntry.units - prevEntry.units,
    profitDiff: currentEntry.profit - prevEntry.profit,
  };
}

/**
 * 3. Detect when profit or units are within 10% below the next major round milestone.
 */
export function computeNearRoundMilestone(totalUnits = 0, totalProfit = 0, avgProfitPerUnit = 0) {
  const candidates = [];

  const checkTargets = (type, current, targets) => {
    const val = Number(current) || 0;
    if (val <= 0) return;
    const nextTarget = targets.find((t) => t > val);
    if (!nextTarget) return;
    const remaining = nextTarget - val;
    const ratio = remaining / nextTarget;
    if (remaining > 0 && ratio <= 0.1) {
      const estimatedUnitsNeeded =
        type === 'profit'
          ? Math.ceil(remaining / Math.max(1, Number(avgProfitPerUnit) || 1))
          : Math.ceil(remaining);
      const progressPct = Math.min(99, Math.round((val / nextTarget) * 100));
      candidates.push({
        type,
        target: nextTarget,
        current: val,
        remaining,
        estimatedUnitsNeeded,
        progressPct,
        ratio,
      });
    }
  };

  checkTargets('profit', totalProfit, PROFIT_MILESTONES);
  checkTargets('units', totalUnits, UNIT_MILESTONES);

  if (candidates.length === 0) return null;

  candidates.sort((a, b) => a.ratio - b.ratio);
  const { ratio: _unusedRatio, ...best } = candidates[0];
  void _unusedRatio;
  return best;
}

/**
 * 4. Build summary dataset for the 4-slide Coconut Wrapped modal.
 */
export function buildWrappedStoryData(transactions = [], selectedYear = 'All') {
  const targetYear = resolveHeatmapYear(transactions, selectedYear);
  const yearTx = transactions.filter((item) => {
    const key = toDateKey(item?.['วันที่']);
    return key && Number(key.slice(0, 4)) === targetYear;
  });

  const dailyMap = aggregateByDay(yearTx);
  const monthlyMap = new Map();

  let totalUnits = 0;
  let totalProfit = 0;
  let totalRevenue = 0;

  for (const entry of dailyMap.values()) {
    totalUnits += entry.units;
    totalProfit += entry.profit;
    totalRevenue += entry.revenue;

    const monthKey = entry.dateKey.slice(0, 7);
    const mEntry = monthlyMap.get(monthKey) || { monthKey, units: 0, profit: 0 };
    mEntry.units += entry.units;
    mEntry.profit += entry.profit;
    monthlyMap.set(monthKey, mEntry);
  }

  const activeDaysList = [...dailyMap.values()].filter((d) => d.units > 0);
  const activeDays = activeDaysList.length;
  const avgUnitsPerDay = activeDays > 0 ? Math.round(totalUnits / activeDays) : 0;

  let bestDay = null;
  if (activeDaysList.length > 0) {
    const top = activeDaysList.reduce((a, b) => {
      if (b.units !== a.units) return b.units > a.units ? b : a;
      return b.profit > a.profit ? b : a;
    });
    bestDay = {
      dateLabel: formatThaiShortDate(top.dateKey),
      units: top.units,
      profit: top.profit,
    };
  }

  const monthsList = [...monthlyMap.values()].filter((m) => m.units > 0);
  let bestMonth = null;
  if (monthsList.length > 0) {
    const top = monthsList.reduce((a, b) => {
      if (b.units !== a.units) return b.units > a.units ? b : a;
      return b.profit > a.profit ? b : a;
    });
    const [my, mm] = top.monthKey.split('-').map(Number);
    bestMonth = {
      monthLabel: `${THAI_FULL_MONTHS[mm - 1]} ${my + 543}`,
      units: top.units,
      profit: top.profit,
    };
  }

  return {
    buddhistYear: targetYear + 543,
    totalUnits,
    totalProfit,
    totalRevenue,
    activeDays,
    avgUnitsPerDay,
    bestDay,
    bestMonth,
    tangibleScale: computeTangibleScale(totalUnits),
  };
}
