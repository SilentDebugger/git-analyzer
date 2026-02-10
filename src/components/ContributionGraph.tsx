"use client";

import { motion } from "framer-motion";
import { MergedDay } from "@/lib/types";
import { LEVEL_COLORS } from "@/lib/colors";
import { groupByWeeks, getMonthLabels } from "@/lib/contributions";
import { useState } from "react";

interface ContributionGraphProps {
  days: MergedDay[];
  year: number;
  loading?: boolean;
}

export default function ContributionGraph({
  days,
  year,
  loading = false,
}: ContributionGraphProps) {
  const weeks = groupByWeeks(days, year);
  const monthLabels = getMonthLabels(year);
  const [tooltip, setTooltip] = useState<{
    day: MergedDay;
    x: number;
    y: number;
  } | null>(null);

  const cellSize = 13;
  const cellGap = 3;
  const totalCellSize = cellSize + cellGap;
  const leftPadding = 36;
  const topPadding = 24;
  const svgWidth = leftPadding + weeks.length * totalCellSize + 8;
  const svgHeight = topPadding + 7 * totalCellSize + 8;

  const dayLabels = ["", "Mon", "", "Wed", "", "Fri", ""];

  if (loading) {
    return (
      <div className="w-full overflow-x-auto">
        <div
          className="relative"
          style={{ minWidth: svgWidth, height: svgHeight }}
        >
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="flex items-center gap-3 text-sm text-white/40">
              <motion.div
                className="h-4 w-4 rounded-full border-2 border-white/20 border-t-white/60"
                animate={{ rotate: 360 }}
                transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
              />
              Loading contributions...
            </div>
          </div>
          {/* Skeleton grid */}
          <svg width={svgWidth} height={svgHeight} className="opacity-20">
            {weeks.map((week, weekIndex) =>
              week.map((_, dayIndex) => (
                <rect
                  key={`${weekIndex}-${dayIndex}`}
                  x={leftPadding + weekIndex * totalCellSize}
                  y={topPadding + dayIndex * totalCellSize}
                  width={cellSize}
                  height={cellSize}
                  rx={3}
                  fill={LEVEL_COLORS[0]}
                />
              ))
            )}
          </svg>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full overflow-x-auto scrollbar-thin">
      <div className="relative" style={{ minWidth: svgWidth }}>
        <svg width={svgWidth} height={svgHeight}>
          {/* Month labels */}
          {monthLabels.map((m, i) => (
            <text
              key={i}
              x={leftPadding + m.col * totalCellSize}
              y={14}
              className="fill-white/40 text-[11px]"
              fontFamily="var(--font-geist-sans)"
            >
              {m.label}
            </text>
          ))}

          {/* Day labels */}
          {dayLabels.map((label, i) => (
            <text
              key={i}
              x={0}
              y={topPadding + i * totalCellSize + 10}
              className="fill-white/30 text-[11px]"
              fontFamily="var(--font-geist-sans)"
            >
              {label}
            </text>
          ))}

          {/* Contribution cells */}
          {weeks.map((week, weekIndex) =>
            week.map((day, dayIndex) => {
              if (!day) return null;
              const x = leftPadding + weekIndex * totalCellSize;
              const y = topPadding + dayIndex * totalCellSize;

              return (
                <motion.rect
                  key={day.date}
                  x={x}
                  y={y}
                  width={cellSize}
                  height={cellSize}
                  rx={3}
                  fill={LEVEL_COLORS[day.level]}
                  initial={{ opacity: 0, scale: 0 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{
                    duration: 0.3,
                    delay: weekIndex * 0.008 + dayIndex * 0.002,
                    ease: [0.25, 0.46, 0.45, 0.94],
                  }}
                  className="cursor-pointer transition-[filter] duration-150 hover:brightness-125"
                  onMouseEnter={(e) => {
                    const rect = (
                      e.target as SVGRectElement
                    ).getBoundingClientRect();
                    setTooltip({
                      day,
                      x: rect.left + rect.width / 2,
                      y: rect.top,
                    });
                  }}
                  onMouseLeave={() => setTooltip(null)}
                />
              );
            })
          )}
        </svg>

        {/* Tooltip */}
        {tooltip && (
          <div
            className="pointer-events-none fixed z-50 -translate-x-1/2 -translate-y-full rounded-lg border border-white/10 bg-[#1a1a1c] px-3 py-2 text-xs shadow-xl"
            style={{
              left: tooltip.x,
              top: tooltip.y - 8,
            }}
          >
            <div className="font-medium text-white/90">
              {tooltip.day.count} contribution
              {tooltip.day.count !== 1 ? "s" : ""} on{" "}
              {formatDate(tooltip.day.date)}
            </div>
            {tooltip.day.breakdown.length > 0 && (
              <div className="mt-1 space-y-0.5">
                {tooltip.day.breakdown.map((b) => (
                  <div key={b.username} className="text-white/50">
                    {b.username}: {b.count}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function formatDate(dateStr: string): string {
  const date = new Date(dateStr + "T00:00:00");
  return date.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}
