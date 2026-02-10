"use client";

import { motion } from "framer-motion";
import { MergedDay, AccountContributions } from "@/lib/types";
import { getAccountColor } from "@/lib/colors";

interface StatsProps {
  days: MergedDay[];
  accountData: AccountContributions[];
  year: number;
}

export default function Stats({ days, accountData, year }: StatsProps) {
  const totalContributions = days.reduce((sum, day) => sum + day.count, 0);
  const activeDays = days.filter((day) => day.count > 0).length;
  const maxDay = days.reduce(
    (max, day) => (day.count > max.count ? day : max),
    { count: 0, date: "" } as { count: number; date: string }
  );

  // Longest streak
  let longestStreak = 0;
  let currentStreak = 0;
  for (const day of days) {
    if (day.count > 0) {
      currentStreak++;
      longestStreak = Math.max(longestStreak, currentStreak);
    } else {
      currentStreak = 0;
    }
  }

  // Current streak (from today backwards)
  let activeStreak = 0;
  const today = new Date().toISOString().split("T")[0];
  const sortedDays = [...days].sort((a, b) => b.date.localeCompare(a.date));
  for (const day of sortedDays) {
    if (day.date > today) continue;
    if (day.count > 0) {
      activeStreak++;
    } else {
      break;
    }
  }

  const stats = [
    {
      label: "Total",
      value: totalContributions.toLocaleString(),
      sub: "contributions",
    },
    {
      label: "Active days",
      value: activeDays.toString(),
      sub: `of ${days.length}`,
    },
    {
      label: "Best streak",
      value: longestStreak.toString(),
      sub: "days",
    },
    {
      label: "Current streak",
      value: activeStreak.toString(),
      sub: "days",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Stat cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {stats.map((stat, i) => (
          <motion.div
            key={stat.label}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: 0.4,
              delay: i * 0.08,
              ease: [0.25, 0.46, 0.45, 0.94],
            }}
            className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-4"
          >
            <div className="text-[11px] font-medium uppercase tracking-wider text-white/30">
              {stat.label}
            </div>
            <div className="mt-1 text-2xl font-semibold tracking-tight text-white/90">
              {stat.value}
            </div>
            <div className="mt-0.5 text-xs text-white/25">{stat.sub}</div>
          </motion.div>
        ))}
      </div>

      {/* Per-account breakdown */}
      {accountData.length > 1 && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.4, delay: 0.3 }}
          className="flex flex-wrap items-center gap-4"
        >
          {accountData.map((account, i) => (
            <div
              key={account.username}
              className="flex items-center gap-2 text-xs"
            >
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: getAccountColor(i) }}
              />
              <span className="text-white/50">{account.username}</span>
              <span className="font-medium text-white/70">
                {account.totalContributions.toLocaleString()}
              </span>
            </div>
          ))}
        </motion.div>
      )}
    </div>
  );
}
