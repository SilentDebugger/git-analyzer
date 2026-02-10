import { AccountContributions, MergedDay } from "./types";

export function mergeContributions(
  allContributions: AccountContributions[]
): MergedDay[] {
  const dayMap = new Map<
    string,
    { count: number; breakdown: { username: string; count: number }[] }
  >();

  for (const account of allContributions) {
    for (const day of account.contributions) {
      if (!dayMap.has(day.date)) {
        dayMap.set(day.date, { count: 0, breakdown: [] });
      }
      const entry = dayMap.get(day.date)!;
      entry.count += day.count;
      if (day.count > 0) {
        entry.breakdown.push({
          username: account.username,
          count: day.count,
        });
      }
    }
  }

  const merged: MergedDay[] = [];
  for (const [date, data] of dayMap) {
    merged.push({
      date,
      count: data.count,
      level: getLevel(data.count),
      breakdown: data.breakdown,
    });
  }

  merged.sort((a, b) => a.date.localeCompare(b.date));
  return merged;
}

function getLevel(count: number): number {
  if (count === 0) return 0;
  if (count <= 3) return 1;
  if (count <= 6) return 2;
  if (count <= 10) return 3;
  return 4;
}

export function getMonthLabels(year: number): { label: string; col: number }[] {
  const months = [
    "Jan", "Feb", "Mar", "Apr", "May", "Jun",
    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
  ];

  const labels: { label: string; col: number }[] = [];

  for (let month = 0; month < 12; month++) {
    const firstDay = new Date(year, month, 1);
    const startOfYear = new Date(year, 0, 1);
    const dayOfYear = Math.floor(
      (firstDay.getTime() - startOfYear.getTime()) / (1000 * 60 * 60 * 24)
    );
    const startDayOffset = startOfYear.getDay();
    const weekIndex = Math.floor((dayOfYear + startDayOffset) / 7);

    labels.push({ label: months[month], col: weekIndex });
  }

  return labels;
}

export function groupByWeeks(
  days: MergedDay[],
  year: number
): (MergedDay | null)[][] {
  const weeks: (MergedDay | null)[][] = [];

  // Create a map from date string to MergedDay
  const dayMap = new Map<string, MergedDay>();
  for (const day of days) {
    dayMap.set(day.date, day);
  }

  // Start from Jan 1 of the given year
  const startDate = new Date(year, 0, 1);
  const endDate = new Date(year, 11, 31);

  // Pad the start to begin on Sunday
  const startDay = startDate.getDay(); // 0 = Sunday

  let currentWeek: (MergedDay | null)[] = [];

  // Fill initial padding
  for (let i = 0; i < startDay; i++) {
    currentWeek.push(null);
  }

  const current = new Date(startDate);
  while (current <= endDate) {
    const dateStr = current.toISOString().split("T")[0];
    const day = dayMap.get(dateStr) || {
      date: dateStr,
      count: 0,
      level: 0,
      breakdown: [],
    };

    currentWeek.push(day);

    if (currentWeek.length === 7) {
      weeks.push(currentWeek);
      currentWeek = [];
    }

    current.setDate(current.getDate() + 1);
  }

  // Fill remaining padding
  if (currentWeek.length > 0) {
    while (currentWeek.length < 7) {
      currentWeek.push(null);
    }
    weeks.push(currentWeek);
  }

  return weeks;
}
