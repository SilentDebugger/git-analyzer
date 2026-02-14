"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import Link from "next/link";
import BranchList from "@/components/deploy/BranchList";
import GitStatusBar from "@/components/deploy/GitStatusBar";
import EASPanel from "@/components/deploy/EASPanel";
import MergeModal from "@/components/deploy/MergeModal";
import CreateBranchModal from "@/components/deploy/CreateBranchModal";
import { RepoScanResult } from "@/lib/types";

const STORAGE_KEY = "git-deploy-config";

function loadRepoPath(): string {
  if (typeof window === "undefined") return "";
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      const parsed = JSON.parse(stored);
      return parsed.repoPath || "";
    }
  } catch {
    // ignore
  }
  return "";
}

function saveRepoPath(repoPath: string) {
  if (typeof window === "undefined") return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ repoPath }));
}

type ActiveTab = "branches" | "eas";

export default function DeployPage() {
  const [repoPath, setRepoPath] = useState("");
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<RepoScanResult | null>(null);
  const [mounted, setMounted] = useState(false);
  const [activeTab, setActiveTab] = useState<ActiveTab>("branches");
  const [actionLoading, setActionLoading] = useState(false);
  const [actionMessage, setActionMessage] = useState<{ text: string; type: "success" | "error" } | null>(null);
  const [mergeSource, setMergeSource] = useState<string | null>(null);
  const [showCreateBranch, setShowCreateBranch] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const saved = loadRepoPath();
    if (saved) setRepoPath(saved);
    setMounted(true);
  }, []);

  const scanRepo = useCallback(async (path?: string) => {
    const pathToScan = path || repoPath;
    if (!pathToScan.trim()) return;

    setScanning(true);
    setError(null);
    setActionMessage(null);

    try {
      const res = await fetch("/api/deploy/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ repoPath: pathToScan.trim() }),
      });

      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.error || `Scan failed with status ${res.status}`);
      }

      const result: RepoScanResult = await res.json();
      setData(result);
      saveRepoPath(pathToScan.trim());
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to scan repository"
      );
    } finally {
      setScanning(false);
    }
  }, [repoPath]);

  // Auto-scan on mount if we have a saved path
  useEffect(() => {
    if (mounted && repoPath) {
      scanRepo(repoPath);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mounted]);

  const runGitAction = useCallback(
    async (action: string, params?: Record<string, unknown>) => {
      if (!data) return;

      setActionLoading(true);
      setActionMessage(null);

      try {
        const res = await fetch("/api/deploy/git-action", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            repoPath: data.repoPath,
            action,
            params,
          }),
        });

        const result = await res.json();

        if (!res.ok || !result.success) {
          setActionMessage({
            text: result.message || result.error || "Action failed",
            type: "error",
          });
        } else {
          setActionMessage({ text: result.message, type: "success" });
          // Refresh data
          setTimeout(() => scanRepo(data.repoPath), 500);
        }
      } catch (err) {
        setActionMessage({
          text: err instanceof Error ? err.message : "Action failed",
          type: "error",
        });
      } finally {
        setActionLoading(false);
      }
    },
    [data, scanRepo]
  );

  const handleCheckout = useCallback(
    (branch: string) => runGitAction("checkout", { branch }),
    [runGitAction]
  );

  const handleDelete = useCallback(
    (branch: string, force: boolean) =>
      runGitAction("delete-branch", { branch, force }),
    [runGitAction]
  );

  const handlePull = useCallback(
    (branch: string) => runGitAction("pull", { branch }),
    [runGitAction]
  );

  const handlePush = useCallback(
    (branch: string) => runGitAction("push", { branch }),
    [runGitAction]
  );

  const handleFetch = useCallback(
    () => runGitAction("fetch"),
    [runGitAction]
  );

  const handleStash = useCallback(
    () => runGitAction("stash"),
    [runGitAction]
  );

  const handleStashPop = useCallback(
    () => runGitAction("stash-pop"),
    [runGitAction]
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    scanRepo();
  };

  // Auto-dismiss action message
  useEffect(() => {
    if (actionMessage) {
      const timer = setTimeout(() => setActionMessage(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [actionMessage]);

  if (!mounted) return null;

  return (
    <div className="min-h-screen bg-[#0a0a0a]">
      {/* Subtle gradient glow */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-[40%] left-1/2 h-[600px] w-[900px] -translate-x-1/2 rounded-full bg-gradient-to-b from-blue-500/[0.04] to-transparent blur-3xl" />
      </div>

      <div className="relative mx-auto max-w-5xl px-6 py-16 sm:px-8 lg:px-12">
        {/* Header */}
        <motion.header
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: [0.25, 0.46, 0.45, 0.94] }}
          className="mb-12"
        >
          {/* Navigation */}
          <nav className="mb-6 flex items-center gap-1">
            <Link
              href="/"
              className="rounded-lg px-3 py-1.5 text-sm text-white/40 transition-colors duration-200 hover:bg-white/[0.05] hover:text-white/60"
            >
              Contributions
            </Link>
            <span className="text-white/15">/</span>
            <Link
              href="/audit"
              className="rounded-lg px-3 py-1.5 text-sm text-white/40 transition-colors duration-200 hover:bg-white/[0.05] hover:text-white/60"
            >
              Audit
            </Link>
            <span className="text-white/15">/</span>
            <span className="rounded-lg bg-white/[0.06] px-3 py-1.5 text-sm font-medium text-white/70">
              Deploy
            </span>
          </nav>

          <div className="flex items-center gap-3 mb-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/[0.06] border border-white/[0.06]">
              <svg
                width="16"
                height="16"
                viewBox="0 0 16 16"
                fill="none"
                className="text-blue-400/80"
              >
                <path
                  d="M5 1v6m0 0a3 3 0 106 0V5M11 15V9"
                  stroke="currentColor"
                  strokeWidth="1.2"
                  strokeLinecap="round"
                />
                <circle cx="5" cy="10" r="2" stroke="currentColor" strokeWidth="1.2" />
                <circle cx="11" cy="6" r="2" stroke="currentColor" strokeWidth="1.2" />
              </svg>
            </div>
            <h1 className="text-lg font-semibold tracking-tight text-white/90">
              Branch & Deploy
            </h1>
          </div>
          <p className="text-sm text-white/35 max-w-lg">
            Manage branches, merge code, and trigger EAS builds for your Expo
            projects. All operations run locally on your machine.
          </p>
        </motion.header>

        {/* Repo Path Input */}
        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{
            duration: 0.5,
            delay: 0.1,
            ease: [0.25, 0.46, 0.45, 0.94],
          }}
          className="mb-8 rounded-2xl border border-white/[0.06] bg-white/[0.015] p-5 sm:p-6"
        >
          <form onSubmit={handleSubmit} className="flex gap-3">
            <div className="flex-1">
              <label className="mb-2 block text-[11px] font-medium uppercase tracking-wider text-white/30">
                Repository path
              </label>
              <input
                ref={inputRef}
                type="text"
                value={repoPath}
                onChange={(e) => setRepoPath(e.target.value)}
                placeholder="~/Dev/my-expo-app"
                className="h-10 w-full rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 text-sm text-white/90 placeholder-white/25 outline-none transition-colors duration-200 hover:border-white/[0.12] focus:border-blue-500/30 focus:bg-white/[0.05] focus:ring-1 focus:ring-blue-500/20"
              />
            </div>
            <div className="flex items-end">
              <motion.button
                type="submit"
                disabled={!repoPath.trim() || scanning}
                whileHover={
                  repoPath.trim() && !scanning ? { scale: 1.02 } : {}
                }
                whileTap={
                  repoPath.trim() && !scanning ? { scale: 0.98 } : {}
                }
                className={`flex h-10 items-center gap-2 rounded-xl px-5 text-sm font-medium transition-all duration-200 ${
                  repoPath.trim() && !scanning
                    ? "bg-blue-500/15 text-blue-400 border border-blue-500/20 hover:bg-blue-500/20 hover:text-blue-300"
                    : "cursor-not-allowed border border-white/[0.06] bg-white/[0.03] text-white/20"
                }`}
              >
                {scanning ? (
                  <svg
                    className="h-4 w-4 animate-spin"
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
                ) : (
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 16 16"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                  >
                    <circle cx="7" cy="7" r="5" />
                    <path d="M11 11L14.5 14.5" />
                  </svg>
                )}
                {scanning ? "Scanning..." : "Scan"}
              </motion.button>
            </div>
          </form>
        </motion.section>

        {/* Action message toast */}
        <AnimatePresence>
          {actionMessage && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
              className={`mb-6 rounded-xl border px-4 py-3 text-sm ${
                actionMessage.type === "success"
                  ? "border-emerald-500/20 bg-emerald-500/[0.05] text-emerald-400/80"
                  : "border-red-500/20 bg-red-500/[0.05] text-red-400/80"
              }`}
            >
              <div className="flex items-center justify-between">
                <span>{actionMessage.text}</span>
                <button
                  onClick={() => setActionMessage(null)}
                  className="ml-2 text-current opacity-50 hover:opacity-100"
                >
                  <svg width="10" height="10" viewBox="0 0 8 8" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
                    <path d="M1 1L7 7M7 1L1 7" />
                  </svg>
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Error */}
        <AnimatePresence>
          {error && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="mb-6 rounded-xl border border-red-500/20 bg-red-500/[0.05] px-4 py-3 text-sm text-red-400/80"
            >
              {error}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Main Content */}
        <AnimatePresence mode="wait">
          {scanning ? (
            <motion.div
              key="loading"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.3 }}
              className="flex flex-col items-center justify-center py-20"
            >
              <svg
                className="h-8 w-8 animate-spin text-white/20"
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
              <p className="mt-4 text-sm text-white/30">
                Scanning repository...
              </p>
              <p className="mt-1 text-xs text-white/15">
                Fetching branches and checking project configuration.
              </p>
            </motion.div>
          ) : data ? (
            <motion.div
              key="content"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.4 }}
              className="space-y-6"
            >
              {/* Git Status Bar */}
              <GitStatusBar
                data={data}
                onFetch={() => {
                  handleFetch();
                }}
                onStash={handleStash}
                onStashPop={handleStashPop}
                loading={actionLoading}
              />

              {/* Tab navigation */}
              <div className="flex items-center justify-between border-b border-white/[0.06]">
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => setActiveTab("branches")}
                    className={`relative px-4 py-2.5 text-sm font-medium transition-colors duration-200 ${
                      activeTab === "branches"
                        ? "text-white/80"
                        : "text-white/30 hover:text-white/50"
                    }`}
                  >
                    Branches
                    {activeTab === "branches" && (
                      <motion.div
                        layoutId="tab-indicator"
                        className="absolute bottom-0 left-0 right-0 h-[2px] bg-blue-400/60 rounded-full"
                      />
                    )}
                  </button>
                  {data.isExpo && (
                    <button
                      onClick={() => setActiveTab("eas")}
                      className={`relative px-4 py-2.5 text-sm font-medium transition-colors duration-200 ${
                        activeTab === "eas"
                          ? "text-white/80"
                          : "text-white/30 hover:text-white/50"
                      }`}
                    >
                      EAS Deploy
                      {data.hasEas && (
                        <span className="ml-1.5 inline-block h-1.5 w-1.5 rounded-full bg-purple-400/60" />
                      )}
                      {activeTab === "eas" && (
                        <motion.div
                          layoutId="tab-indicator"
                          className="absolute bottom-0 left-0 right-0 h-[2px] bg-purple-400/60 rounded-full"
                        />
                      )}
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2 pb-2">
                  <button
                    onClick={() => setShowCreateBranch(true)}
                    className="flex items-center gap-1.5 rounded-md border border-emerald-500/15 bg-emerald-500/[0.06] px-2.5 py-1 text-[11px] font-medium text-emerald-400/60 transition-colors hover:bg-emerald-500/[0.12] hover:text-emerald-400/80"
                  >
                    <svg
                      width="10"
                      height="10"
                      viewBox="0 0 16 16"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                    >
                      <path d="M8 3v10M3 8h10" />
                    </svg>
                    New Branch
                  </button>
                  <button
                    onClick={() => scanRepo(data.repoPath)}
                    disabled={scanning}
                    className="flex items-center gap-1.5 rounded-md border border-white/[0.08] bg-white/[0.04] px-2.5 py-1 text-[11px] font-medium text-white/40 transition-colors hover:bg-white/[0.08] hover:text-white/60 disabled:opacity-50"
                  >
                    <svg
                      width="10"
                      height="10"
                      viewBox="0 0 16 16"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                      className={scanning ? "animate-spin" : ""}
                    >
                      <path d="M14 8A6 6 0 118 2" />
                      <path d="M8 2V5L11 3" />
                    </svg>
                    Refresh
                  </button>
                </div>
              </div>

              {/* Tab content */}
              <AnimatePresence mode="wait">
                {activeTab === "branches" && (
                  <motion.div
                    key="branches"
                    initial={{ opacity: 0, y: 5 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -5 }}
                    transition={{ duration: 0.2 }}
                  >
                    <BranchList
                      branches={data.branches}
                      currentBranch={data.currentBranch}
                      defaultBranch={data.defaultBranch}
                      onCheckout={handleCheckout}
                      onDelete={handleDelete}
                      onMerge={(source) => setMergeSource(source)}
                      onPull={handlePull}
                      onPush={handlePush}
                      loading={actionLoading}
                    />
                  </motion.div>
                )}

                {activeTab === "eas" && (
                  <motion.div
                    key="eas"
                    initial={{ opacity: 0, y: 5 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -5 }}
                    transition={{ duration: 0.2 }}
                  >
                    <EASPanel
                      repoPath={data.repoPath}
                      hasEas={data.hasEas}
                      easProjectId={data.easProjectId}
                    />
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          ) : !error ? (
            <motion.div
              key="empty"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.4 }}
              className="flex flex-col items-center justify-center py-20"
            >
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-white/[0.06] bg-white/[0.02]">
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 16 16"
                  fill="none"
                  className="text-white/20"
                >
                  <path
                    d="M5 1v6m0 0a3 3 0 106 0V5M11 15V9"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                  />
                  <circle cx="5" cy="10" r="2" stroke="currentColor" strokeWidth="1.5" />
                  <circle cx="11" cy="6" r="2" stroke="currentColor" strokeWidth="1.5" />
                </svg>
              </div>
              <p className="text-sm text-white/30">
                Enter a repository path to get started.
              </p>
              <p className="mt-1 text-xs text-white/15">
                E.g., ~/Dev/my-project or /Users/you/code/app
              </p>
            </motion.div>
          ) : null}
        </AnimatePresence>

        {/* Footer */}
        <motion.footer
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.5, delay: 0.4 }}
          className="mt-20 text-center text-xs text-white/15"
        >
          All operations run locally on your machine
        </motion.footer>
      </div>

      {/* Merge Modal */}
      {mergeSource && data && (
        <MergeModal
          sourceBranch={mergeSource}
          targetBranch={data.defaultBranch}
          availableBranches={data.branches
            .filter((b) => !b.isRemote)
            .map((b) => b.name)}
          repoPath={data.repoPath}
          onClose={() => setMergeSource(null)}
          onComplete={() => {
            setMergeSource(null);
            scanRepo(data.repoPath);
          }}
        />
      )}

      {/* Create Branch Modal */}
      {showCreateBranch && data && (
        <CreateBranchModal
          repoPath={data.repoPath}
          currentBranch={data.currentBranch}
          availableBranches={data.branches
            .filter((b) => !b.isRemote)
            .map((b) => b.name)}
          onClose={() => setShowCreateBranch(false)}
          onComplete={() => {
            setShowCreateBranch(false);
            scanRepo(data.repoPath);
          }}
        />
      )}
    </div>
  );
}
