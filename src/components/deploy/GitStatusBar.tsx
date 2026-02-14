"use client";

import { motion } from "framer-motion";
import { RepoScanResult } from "@/lib/types";

interface GitStatusBarProps {
  data: RepoScanResult;
  onFetch: () => void;
  onStash: () => void;
  onStashPop: () => void;
  loading?: boolean;
}

export default function GitStatusBar({
  data,
  onFetch,
  onStash,
  onStashPop,
  loading,
}: GitStatusBarProps) {
  const { gitStatus, currentBranch, remotes, isExpo, hasEas } = data;

  return (
    <div className="space-y-3">
      {/* Stats grid */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          {
            label: "Current branch",
            value: currentBranch,
            color: "text-emerald-400/80",
          },
          {
            label: "Branches",
            value: data.branches.length.toString(),
            sub: `${data.branches.filter((b) => !b.isRemote).length} local`,
          },
          {
            label: "Status",
            value: gitStatus.clean ? "Clean" : "Modified",
            color: gitStatus.clean ? "text-emerald-400/80" : "text-amber-400/80",
            sub: gitStatus.clean
              ? "No changes"
              : `${gitStatus.staged}S ${gitStatus.modified}M ${gitStatus.untracked}U`,
          },
          {
            label: "Remotes",
            value: remotes.length.toString(),
            sub: remotes.map((r) => r.name).join(", ") || "none",
          },
        ].map((stat, i) => (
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
            <div
              className={`mt-1 text-lg font-semibold tracking-tight truncate ${
                stat.color || "text-white/90"
              }`}
            >
              {stat.value}
            </div>
            {stat.sub && (
              <div className="mt-0.5 text-xs text-white/25">{stat.sub}</div>
            )}
          </motion.div>
        ))}
      </div>

      {/* Badges and quick actions */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          {isExpo && (
            <span className="rounded-md border border-purple-500/15 bg-purple-500/[0.06] px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-purple-400/60">
              Expo
            </span>
          )}
          {hasEas && (
            <span className="rounded-md border border-blue-500/15 bg-blue-500/[0.06] px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-blue-400/60">
              EAS
            </span>
          )}
          {remotes.some((r) => r.url.includes("github.com")) && (
            <span className="rounded-md border border-white/[0.08] bg-white/[0.04] px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-white/40">
              GitHub
            </span>
          )}
          {remotes.some((r) => r.url.includes("gitlab")) && (
            <span className="rounded-md border border-orange-500/15 bg-orange-500/[0.06] px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-orange-400/60">
              GitLab
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={onFetch}
            disabled={loading}
            className="flex items-center gap-1.5 rounded-md border border-white/[0.08] bg-white/[0.04] px-2.5 py-1 text-[11px] font-medium text-white/40 transition-colors hover:bg-white/[0.08] hover:text-white/60 disabled:opacity-50"
          >
            <svg width="10" height="10" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" className={loading ? "animate-spin" : ""}>
              <path d="M14 8A6 6 0 118 2" />
              <path d="M8 2V5L11 3" />
            </svg>
            Fetch
          </button>
          {!gitStatus.clean && (
            <button
              onClick={onStash}
              disabled={loading}
              className="flex items-center gap-1.5 rounded-md border border-amber-500/10 bg-amber-500/[0.04] px-2.5 py-1 text-[11px] font-medium text-amber-400/50 transition-colors hover:bg-amber-500/[0.1] hover:text-amber-400/70 disabled:opacity-50"
            >
              <svg width="10" height="10" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <rect x="2" y="6" width="12" height="8" rx="1" />
                <path d="M4 6V4a4 4 0 018 0v2" />
              </svg>
              Stash
            </button>
          )}
          <button
            onClick={onStashPop}
            disabled={loading}
            className="flex items-center gap-1.5 rounded-md border border-white/[0.08] bg-white/[0.04] px-2.5 py-1 text-[11px] font-medium text-white/40 transition-colors hover:bg-white/[0.08] hover:text-white/60 disabled:opacity-50"
          >
            <svg width="10" height="10" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <rect x="2" y="6" width="12" height="8" rx="1" />
              <path d="M8 6V2M5 4l3-2 3 2" />
            </svg>
            Pop Stash
          </button>
        </div>
      </div>
    </div>
  );
}
