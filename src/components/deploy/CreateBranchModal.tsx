"use client";

import { useState, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";

interface CreateBranchModalProps {
  repoPath: string;
  currentBranch: string;
  availableBranches: string[];
  onClose: () => void;
  onComplete: () => void;
}

export default function CreateBranchModal({
  repoPath,
  currentBranch,
  availableBranches,
  onClose,
  onComplete,
}: CreateBranchModalProps) {
  const [name, setName] = useState("");
  const [fromBranch, setFromBranch] = useState(currentBranch);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleCreate = useCallback(async () => {
    if (!name.trim()) return;

    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/deploy/git-action", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          repoPath,
          action: "create-branch",
          params: {
            newBranch: name.trim(),
            fromBranch,
          },
        }),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        throw new Error(data.message || data.error || "Failed to create branch");
      }

      onComplete();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create branch");
    } finally {
      setLoading(false);
    }
  }, [repoPath, name, fromBranch, onComplete, onClose]);

  // Sanitize branch name
  const sanitizedName = name
    .toLowerCase()
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9\-_/.]/g, "");

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 10 }}
          transition={{ duration: 0.25, ease: [0.25, 0.46, 0.45, 0.94] }}
          className="w-full max-w-md rounded-2xl border border-white/[0.08] bg-[#111113] shadow-2xl"
        >
          {/* Header */}
          <div className="flex items-start justify-between border-b border-white/[0.06] p-5">
            <div>
              <h2 className="text-sm font-semibold text-white/90">
                Create New Branch
              </h2>
              <p className="mt-0.5 text-xs text-white/30">
                Create a new branch from an existing one
              </p>
            </div>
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
          </div>

          {/* Content */}
          <div className="p-5 space-y-4">
            {/* Branch name */}
            <div>
              <label className="mb-2 block text-[11px] font-medium uppercase tracking-wider text-white/30">
                Branch name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="feature/my-new-feature"
                className="h-10 w-full rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 text-sm text-white/90 placeholder-white/25 outline-none transition-colors duration-200 hover:border-white/[0.12] focus:border-emerald-500/30 focus:bg-white/[0.05] focus:ring-1 focus:ring-emerald-500/20"
                autoFocus
              />
              {name && sanitizedName !== name && (
                <p className="mt-1 text-[11px] text-white/25">
                  Will be created as: <code className="text-white/40">{sanitizedName}</code>
                </p>
              )}
            </div>

            {/* From branch */}
            <div>
              <label className="mb-2 block text-[11px] font-medium uppercase tracking-wider text-white/30">
                From branch
              </label>
              <select
                value={fromBranch}
                onChange={(e) => setFromBranch(e.target.value)}
                className="h-10 w-full rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 text-sm text-white/80 outline-none transition-colors duration-200 hover:border-white/[0.12] focus:border-emerald-500/30 focus:bg-white/[0.05] focus:ring-1 focus:ring-emerald-500/20"
              >
                {availableBranches.map((branch) => (
                  <option key={branch} value={branch} className="bg-[#111113] text-white/80">
                    {branch}
                  </option>
                ))}
              </select>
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
                onClick={handleCreate}
                disabled={!name.trim() || loading}
                whileHover={name.trim() && !loading ? { scale: 1.01 } : {}}
                whileTap={name.trim() && !loading ? { scale: 0.99 } : {}}
                className={`flex-1 h-10 rounded-xl text-sm font-medium transition-all duration-200 ${
                  name.trim() && !loading
                    ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/20 hover:bg-emerald-500/20 hover:text-emerald-300"
                    : "cursor-not-allowed border border-white/[0.06] bg-white/[0.03] text-white/20"
                }`}
              >
                {loading ? "Creating..." : "Create Branch"}
              </motion.button>
            </div>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
