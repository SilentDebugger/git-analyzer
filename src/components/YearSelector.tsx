"use client";

import { motion } from "framer-motion";

interface YearSelectorProps {
  selectedYear: number;
  onYearChange: (year: number) => void;
}

export default function YearSelector({
  selectedYear,
  onYearChange,
}: YearSelectorProps) {
  const currentYear = new Date().getFullYear();
  const years = Array.from({ length: 10 }, (_, i) => currentYear - i);

  return (
    <div className="flex items-center gap-1 rounded-xl border border-white/[0.06] bg-white/[0.02] p-1">
      {years.slice(0, 5).map((year) => (
        <button
          key={year}
          onClick={() => onYearChange(year)}
          className="relative rounded-lg px-3 py-1.5 text-xs font-medium transition-colors duration-200"
        >
          {selectedYear === year && (
            <motion.div
              layoutId="yearIndicator"
              className="absolute inset-0 rounded-lg bg-white/[0.08]"
              transition={{ type: "spring", bounce: 0.15, duration: 0.5 }}
            />
          )}
          <span
            className={`relative z-10 ${
              selectedYear === year ? "text-white/90" : "text-white/35 hover:text-white/55"
            }`}
          >
            {year}
          </span>
        </button>
      ))}
    </div>
  );
}
