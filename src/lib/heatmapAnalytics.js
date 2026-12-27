// src/lib/heatmapAnalytics.js

const THAI_SHORT_MONTHS = [
  'ม.ค.',
  'ก.พ.',
  'มี.ค.',
  'เม.ย.',
  'พ.ค.',
  'มิ.ย.',
  'ก.ค.',
  'ส.ค.',
  'ก.ย.',
  'ต.ค.',
  'พ.ย.',
  'ธ.ค.',
];

/**
 * Extract timezone-safe YYYY-MM-DD key from ISO string or Date object.
 */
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

/**
 * Format YYYY-MM-DD into compact Thai short date, e.g. "15 ก.พ. 69".
 */
export function formatThaiShortDate(yyyyMmDd) {
  const key = toDateKey(yyyyMmDd);
  if (!key) return '-';
  const [y, m, d] = key.split('-').map(Number);
  const shortYear = String((y + 543) % 100).padStart(2, '0');
  return `${d} ${THAI_SHORT_MONTHS[m - 1]} ${shortYear}`;
}

/**
 * Resolve target year for the heatmap (defaults to latest year in data when 'all' or empty).
 */
export function resolveHeatmapYear(transactions = [], selectedYear = 'All') {
  const normalized = selectedYear === null || selectedYear === undefined ? '' : String(selectedYear).trim();
  if (normalized && normalized.toLowerCase() !== 'all') {
    const parsed = parseInt(normalized, 10);
    if (!Number.isNaN(parsed)) return parsed;
  }

  let latestYear = null;
  for (const item of transactions) {
    const key = toDateKey(item?.['วันที่']);
    if (!key) continue;
    const year = Number(key.slice(0, 4));
    if (!Number.isNaN(year) && (latestYear === null || year > latestYear)) {
      latestYear = year;
    }
  }
  return latestYear ?? new Date().getFullYear();
}

function quantile(sorted, q) {
  if (sorted.length === 0) return 0;
  const pos = (sorted.length - 1) * q;
  const base = Math.floor(pos);
  const rest = pos - base;
  if (sorted[base + 1] !== undefined) {
    return sorted[base] + rest * (sorted[base + 1] - sorted[base]);
  }
  return sorted[base];
}

/**
 * Build a contiguous full-year dataset (Jan 1 to Dec 31) for ActivityCalendar.
 * metric: 'units' | 'profit'
 */
export function buildHeatmapDataset(transactions = [], selectedYear = 'All', metric = 'units') {
  const targetYear = resolveHeatmapYear(transactions, selectedYear);
  const dailyMap = new Map();

  for (const item of transactions) {
    const key = toDateKey(item?.['วันที่']);
    if (!key || Number(key.slice(0, 4)) !== targetYear) continue;

    const buy = Number(item?.['ราคาซื้อมะพร้าว']) || 0;
    const qty = Number(item?.['จำนวนขายมะพร้าว']) || 0;
    const sell = Number(item?.['ราคาขายมะพร้าว']) || 0;
    const cost = qty * buy;
    const revenue = qty * sell;
    const profit = revenue - cost;

    const existing = dailyMap.get(key) || { units: 0, cost: 0, revenue: 0, profit: 0 };
    existing.units += qty;
    existing.cost += cost;
    existing.revenue += revenue;
    existing.profit += profit;
    dailyMap.set(key, existing);
  }

  const getMetricValue = (entry) => (metric === 'profit' ? entry.profit : entry.units);

  const positiveValues = [...dailyMap.values()]
    .map(getMetricValue)
    .filter((v) => v > 0)
    .sort((a, b) => a - b);

  const q1 = quantile(positiveValues, 0.25);
  const q2 = quantile(positiveValues, 0.5);
  const q3 = quantile(positiveValues, 0.75);

  const getLevel = (value) => {
    if (value <= 0 || positiveValues.length === 0) return 0;
    if (positiveValues.length === 1) return 2;
    if (value <= q1) return 1;
    if (value <= q2) return 2;
    if (value <= q3) return 3;
    return 4;
  };

  const dataset = [];
  const cursor = new Date(targetYear, 0, 1, 12, 0, 0, 0);
  const end = new Date(targetYear, 11, 31, 12, 0, 0, 0);

  while (cursor <= end) {
    const dateKey = toDateKey(cursor);
    const entry = dailyMap.get(dateKey);
    if (entry) {
      const rawMetric = getMetricValue(entry);
      dataset.push({
        date: dateKey,
        count: Math.max(0, Math.round(rawMetric)),
        level: getLevel(rawMetric),
        units: entry.units,
        profit: entry.profit,
        avgCost: entry.units > 0 ? entry.cost / entry.units : 0,
        avgSell: entry.units > 0 ? entry.revenue / entry.units : 0,
      });
    } else {
      dataset.push({
        date: dateKey,
        count: 0,
        level: 0,
        units: 0,
        profit: 0,
        avgCost: 0,
        avgSell: 0,
      });
    }
    cursor.setDate(cursor.getDate() + 1);
  }

  return dataset;
}
