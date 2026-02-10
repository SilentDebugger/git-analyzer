// Contribution level colors (GitHub-style but with a custom palette)
export const LEVEL_COLORS = [
  "rgb(22, 22, 24)",       // level 0 - empty
  "rgb(0, 109, 50)",       // level 1 - low
  "rgb(0, 150, 60)",       // level 2 - medium
  "rgb(38, 205, 90)",      // level 3 - high
  "rgb(57, 255, 120)",     // level 4 - max
];

// Account accent colors
export const ACCOUNT_COLORS = [
  "#39ff78",  // green
  "#6366f1",  // indigo
  "#f59e0b",  // amber
  "#ec4899",  // pink
  "#06b6d4",  // cyan
  "#f97316",  // orange
  "#8b5cf6",  // violet
  "#14b8a6",  // teal
];

export function getAccountColor(index: number): string {
  return ACCOUNT_COLORS[index % ACCOUNT_COLORS.length];
}
