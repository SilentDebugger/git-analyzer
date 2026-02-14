"use client";

import { useState, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { MergeResponse } from "@/lib/types";

interface MergeModalProps {
  sourceBranch: string;
  targetBranch: string;
  availableBranches: string[];
  repoPath: string;
  onClose: () => void;
  onComplete: () => void;
}

type ModalState = "form" | "running" | "result";
type Strategy = "merge" | "squash" | "rebase";

export default function MergeModal({
  sourceBranch,
  targetBranch: initialTarget,
  availableBranches,
  repoPath,
  onClose,
  onComplete,
}: MergeModalProps) {
  const [target, setTarget] = useState(initialTarget);
  const [strategy, setStrategy] = useState<Strategy>("merge");
  const [deleteBranchAfter, setDeleteBranchAfter] = useState(false);
  const [state, setState] = useState<ModalState>("form");
  const [result, setResult] = useState<MergeResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleMerge = useCallback(async () => {
    setState("running");
    setError(null);

    try {
      const res = await fetch("/api/deploy/merge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          repoPath,
          sourceBranch,
          targetBranch: target,
          strategy,
          deleteBranchAfter,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || `Merge failed with status ${res.status}`);
      }

      setResult(data as MergeResponse);
      setState("result");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Merge failed");
      setState("form");
    }
  }, [repoPath, sourceBranch, target, strategy, deleteBranchAfter]);

  const handleDone = useCallback(() => {
    onComplete();
    onClose();
  }, [onComplete, onClose]);

  const targetOptions = availableBranches.filter((b) => b !== sourceBranch);

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
        onClick={(e) => {
          if (e.target === e.currentTarget && state === "form") onClose();
        }}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 10 }}
          transition={{ duration: 0.25, ease: [0.25, 0.46, 0.45, 0.94] }}
          className="w-full max-w-lg rounded-2xl border border-white/[0.08] bg-[#111113] shadow-2xl"
        >
          {/* Header */}
          <div className="flex items-start justify-between border-b border-white/[0.06] p-5">
            <div>
              <h2 className="text-sm font-semibold text-white/90">
                Merge Branch
              </h2>
              <p className="mt-0.5 text-xs text-white/30">
                Merge changes from one branch into another
              </p>
            </div>
            {state === "form" && (
              <button
                onClick={onClose}
                className="ml-3 flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-lg text-white/25 transition-colors hover:bg-white/[0.06] hover:text-white/50"
              >
                <svg
                  width="12"
                  height="12"
                  viewBox="0 0 8 8"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                >
                  <path d="M1 1L7 7M7 1L1 7" />
                </svg>
              </button>
            )}
          </div>

          {/* Content */}
          <div className="p-5">
            <AnimatePresence mode="wait">
              {state === "form" && (
                <motion.div
                  key="form"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="space-y-5"
                >
                  {/* Source branch */}
                  <div>
                    <label className="mb-2 block text-[11px] font-medium uppercase tracking-wider text-white/30">
                      Source branch
                    </label>
                    <div className="flex items-center gap-2 rounded-lg border border-white/[0.08] bg-white/[0.03] px-3 py-2.5">
                      <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" className="text-emerald-400/60">
                        <path d="M5 1v14M5 8h6l-3-3M8 11l3-3" />
                      </svg>
                      <span className="text-sm font-medium text-white/80">
                        {sourceBranch}
                      </span>
                    </div>
                  </div>

                  {/* Merge direction arrow */}
                  <div className="flex justify-center">
                    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" className="text-white/20">
                      <path d="M8 3v10M5 10l3 3 3-3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </div>

                  {/* Target branch */}
                  <div>
                    <label className="mb-2 block text-[11px] font-medium uppercase tracking-wider text-white/30">
                      Target branch
                    </label>
                    <select
                      value={target}
                      onChange={(e) => setTarget(e.target.value)}
                      className="h-10 w-full rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 text-sm text-white/80 outline-none transition-colors duration-200 hover:border-white/[0.12] focus:border-blue-500/30 focus:bg-white/[0.05] focus:ring-1 focus:ring-blue-500/20"
                    >
                      {targetOptions.map((branch) => (
                        <option key={branch} value={branch} className="bg-[#111113] text-white/80">
                          {branch}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Merge strategy */}
                  <div>
                    <label className="mb-2 block text-[11px] font-medium uppercase tracking-wider text-white/30">
                      Strategy
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      {([
                        { value: "merge", label: "Merge", desc: "Create merge commit" },
                        { value: "squash", label: "Squash", desc: "Single commit" },
                        { value: "rebase", label: "Rebase", desc: "Replay commits" },
                      ] as const).map((opt) => (
                        <button
                          key={opt.value}
                          onClick={() => setStrategy(opt.value)}
                          className={`rounded-lg border p-3 text-left transition-colors duration-200 ${
                            strategy === opt.value
                              ? "border-blue-500/20 bg-blue-500/[0.08]"
                              : "border-white/[0.06] bg-white/[0.02] hover:bg-white/[0.04]"
                          }`}
                        >
                          <div
                            className={`text-xs font-medium ${
                              strategy === opt.value ? "text-blue-400/80" : "text-white/60"
                            }`}
                          >
                            {opt.label}
                          </div>
                          <div className="mt-0.5 text-[10px] text-white/25">
                            {opt.desc}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Delete branch after merge */}
                  <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-3">
                    <label className="flex items-start gap-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={deleteBranchAfter}
                        onChange={(e) => setDeleteBranchAfter(e.target.checked)}
                        className="mt-0.5 h-4 w-4 rounded border-white/20 bg-white/[0.05] accent-blue-500"
                      />
                      <div>
                        <span className="text-sm text-white/70">
                          Delete source branch after merge
                        </span>
                        <p className="mt-0.5 text-xs text-white/25">
                          Removes both local and remote branch after a successful merge.
                        </p>
                      </div>
                    </label>
                  </div>

                  {/* Error */}
                  {error && (
                    <div className="rounded-lg border border-red-500/20 bg-red-500/[0.05] px-3 py-2.5 text-xs text-red-400/80">
                      {error}
                    </div>
                  )}

                  {/* Actions */}
                  <div className="flex gap-3 pt-1">
                    <button
                      onClick={onClose}
                      className="flex-1 h-10 rounded-xl border border-white/[0.08] bg-white/[0.03] text-sm text-white/50 transition-colors duration-200 hover:bg-white/[0.06] hover:text-white/70"
                    >
                      Cancel
                    </button>
                    <motion.button
                      onClick={handleMerge}
                      whileHover={{ scale: 1.01 }}
                      whileTap={{ scale: 0.99 }}
                      className="flex-1 h-10 rounded-xl bg-blue-500/15 text-sm font-medium text-blue-400 border border-blue-500/20 transition-all duration-200 hover:bg-blue-500/20 hover:text-blue-300"
                    >
                      Merge
                    </motion.button>
                  </div>
                </motion.div>
              )}

              {state === "running" && (
                <motion.div
                  key="running"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="flex flex-col items-center justify-center py-12"
                >
                  <svg
                    className="h-8 w-8 animate-spin text-blue-400/40"
                    viewBox="0 0 24 24"
                    fill="none"
                  >
                    <circle
                      className="opacity-25"
                      cx="12"
                      cy="12"
                      r="10"
                      stroke="currentColor"
                      strokeWidth="3"
                    />
                    <path
                      className="opacity-75"
                      fill="currentColor"
                      d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                    />
                  </svg>
                  <p className="mt-4 text-sm text-white/40">
                    Merging branches...
                  </p>
                  <p className="mt-1 text-xs text-white/20">
                    {strategy === "squash"
                      ? "Squashing commits..."
                      : strategy === "rebase"
                      ? "Rebasing commits..."
                      : "Creating merge commit..."}
                  </p>
                </motion.div>
              )}

              {state === "result" && result && (
                <motion.div
                  key="result"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="space-y-5"
                >
                  {result.success ? (
                    <div className="rounded-lg border border-emerald-500/15 bg-emerald-500/[0.06] px-4 py-3">
                      <div className="flex items-center gap-2">
                        <svg
                          width="16"
                          height="16"
                          viewBox="0 0 16 16"
                          fill="none"
                          className="flex-shrink-0 text-emerald-400/80"
                        >
                          <circle cx="8" cy="8" r="6" stroke="currentColor" strokeWidth="1.2" />
                          <path d="M5.5 8l1.5 1.5 3-3" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                        <span className="text-sm font-medium text-emerald-400/80">
                          Merge successful
                        </span>
                      </div>
                      <p className="mt-2 text-xs text-emerald-400/50">
                        {result.message}
                      </p>
                    </div>
                  ) : (
                    <div className="rounded-lg border border-red-500/15 bg-red-500/[0.06] px-4 py-3">
                      <p className="text-sm text-red-400/80">
                        {result.message}
                      </p>
                      {result.conflicts && result.conflicts.length > 0 && (
                        <div className="mt-2">
                          <p className="text-xs text-red-400/50 mb-1">
                            Conflicting files:
                          </p>
                          <ul className="space-y-0.5">
                            {result.conflicts.map((f) => (
                              <li
                                key={f}
                                className="font-mono text-[11px] text-red-400/40"
                              >
                                {f}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  )}

                  {result.success && result.mergedCommits !== undefined && (
                    <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-4 text-center">
                      <div className="text-2xl font-semibold text-white/85">
                        {result.mergedCommits}
                      </div>
                      <div className="text-[10px] text-white/30 uppercase tracking-wider">
                        commits merged
                      </div>
                    </div>
                  )}

                  <motion.button
                    onClick={handleDone}
                    whileHover={{ scale: 1.01 }}
                    whileTap={{ scale: 0.99 }}
                    className="h-10 w-full rounded-xl bg-white/[0.08] text-sm font-medium text-white/70 transition-colors duration-200 hover:bg-white/[0.12] hover:text-white/90"
                  >
                    Done
                  </motion.button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
