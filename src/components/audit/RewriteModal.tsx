"use client";

import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { AuditProject, RewriteResponse } from "@/lib/types";

interface RewriteModalProps {
  project: AuditProject;
  oldEmail: string;
  onClose: () => void;
  onComplete: () => void;
}

const IDENTITY_STORAGE_KEY = "git-audit-rewrite-identity";

function loadIdentity(): { name: string; email: string } {
  if (typeof window === "undefined") return { name: "", email: "" };
  try {
    const stored = localStorage.getItem(IDENTITY_STORAGE_KEY);
    if (stored) return JSON.parse(stored);
  } catch {
    // ignore
  }
  return { name: "", email: "" };
}

function saveIdentity(name: string, email: string) {
  if (typeof window === "undefined") return;
  localStorage.setItem(IDENTITY_STORAGE_KEY, JSON.stringify({ name, email }));
}

type ModalState = "form" | "running" | "result";

export default function RewriteModal({
  project,
  oldEmail,
  onClose,
  onComplete,
}: RewriteModalProps) {
  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [forcePush, setForcePush] = useState(false);
  const [state, setState] = useState<ModalState>("form");
  const [result, setResult] = useState<RewriteResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const saved = loadIdentity();
    if (saved.name) setNewName(saved.name);
    if (saved.email) setNewEmail(saved.email);
  }, []);

  // Prevent body scroll when modal is open
  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, []);

  const handleRewrite = useCallback(async () => {
    if (!newName.trim() || !newEmail.trim()) return;

    saveIdentity(newName.trim(), newEmail.trim());
    setState("running");
    setError(null);

    try {
      const res = await fetch("/api/audit/fix", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          repoPath: project.path,
          oldEmail,
          newName: newName.trim(),
          newEmail: newEmail.trim(),
          forcePush,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || `Request failed with status ${res.status}`);
      }

      setResult(data as RewriteResponse);
      setState("result");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Rewrite failed");
      setState("form");
    }
  }, [project.path, oldEmail, newName, newEmail, forcePush]);

  const handleDone = useCallback(() => {
    onComplete();
    onClose();
  }, [onComplete, onClose]);

  const canSubmit = newName.trim().length > 0 && newEmail.trim().length > 0;

  // Find the matching old author for display
  const oldAuthor = project.authors.find((a) => a.email === oldEmail);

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
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-semibold text-white/90 truncate">
                  {project.name}
                </h2>
                <span className="flex-shrink-0 rounded bg-white/[0.06] px-1.5 py-0.5 text-[10px] font-medium text-white/40">
                  {project.commitCount} commit{project.commitCount !== 1 ? "s" : ""}
                </span>
              </div>
              <p className="mt-0.5 font-mono text-xs text-white/25 truncate">
                {project.path}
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
                  {/* Old identity */}
                  <div>
                    <label className="mb-2 block text-[11px] font-medium uppercase tracking-wider text-white/30">
                      Old identity (will be replaced)
                    </label>
                    <div className="rounded-lg border border-red-500/10 bg-red-500/[0.04] px-3 py-2.5 font-mono text-xs text-red-400/70">
                      {oldAuthor ? `${oldAuthor.name} <${oldAuthor.email}>` : `<${oldEmail}>`}
                    </div>
                  </div>

                  {/* New identity */}
                  <div className="space-y-3">
                    <label className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-white/30">
                      New identity
                    </label>
                    <input
                      type="text"
                      value={newName}
                      onChange={(e) => setNewName(e.target.value)}
                      placeholder="New name (e.g. SilentDebugger)"
                      className="h-10 w-full rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 text-sm text-white/90 placeholder-white/25 outline-none transition-colors duration-200 hover:border-white/[0.12] focus:border-emerald-500/30 focus:bg-white/[0.05] focus:ring-1 focus:ring-emerald-500/20"
                    />
                    <input
                      type="email"
                      value={newEmail}
                      onChange={(e) => setNewEmail(e.target.value)}
                      placeholder="New email (e.g. user@users.noreply.github.com)"
                      className="h-10 w-full rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 text-sm text-white/90 placeholder-white/25 outline-none transition-colors duration-200 hover:border-white/[0.12] focus:border-emerald-500/30 focus:bg-white/[0.05] focus:ring-1 focus:ring-emerald-500/20"
                    />
                  </div>

                  {/* Force push toggle */}
                  <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-3">
                    <label className="flex items-start gap-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={forcePush}
                        onChange={(e) => setForcePush(e.target.checked)}
                        className="mt-0.5 h-4 w-4 rounded border-white/20 bg-white/[0.05] accent-amber-500"
                      />
                      <div>
                        <span className="text-sm text-white/70">
                          Force push after rewrite
                        </span>
                        <p className="mt-0.5 text-xs text-white/25">
                          This will overwrite remote history. Only enable if you
                          control the repo and have communicated with your team.
                        </p>
                      </div>
                    </label>
                  </div>

                  {/* Warning */}
                  <div className="rounded-lg border border-amber-500/10 bg-amber-500/[0.04] px-3 py-2.5">
                    <div className="flex items-start gap-2">
                      <svg
                        width="14"
                        height="14"
                        viewBox="0 0 16 16"
                        fill="none"
                        className="mt-0.5 flex-shrink-0 text-amber-400/60"
                      >
                        <path
                          d="M8 1.5L1.5 13h13L8 1.5z"
                          stroke="currentColor"
                          strokeWidth="1.2"
                          strokeLinejoin="round"
                        />
                        <path
                          d="M8 6v3M8 11v.5"
                          stroke="currentColor"
                          strokeWidth="1.2"
                          strokeLinecap="round"
                        />
                      </svg>
                      <p className="text-xs text-amber-400/50 leading-relaxed">
                        This rewrites git history. All commit SHAs after the
                        first rewritten commit will change. Open PRs may break
                        and teammates will need to re-sync.
                      </p>
                    </div>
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
                      onClick={handleRewrite}
                      disabled={!canSubmit}
                      whileHover={canSubmit ? { scale: 1.01 } : {}}
                      whileTap={canSubmit ? { scale: 0.99 } : {}}
                      className={`flex-1 h-10 rounded-xl text-sm font-medium transition-all duration-200 ${
                        canSubmit
                          ? "bg-red-500/15 text-red-400 border border-red-500/20 hover:bg-red-500/20 hover:text-red-300"
                          : "cursor-not-allowed border border-white/[0.06] bg-white/[0.03] text-white/20"
                      }`}
                    >
                      Rewrite {project.commitCount} commit{project.commitCount !== 1 ? "s" : ""}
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
                    className="h-8 w-8 animate-spin text-amber-400/40"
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
                    Rewriting commit history...
                  </p>
                  <p className="mt-1 text-xs text-white/20">
                    This may take a while for large repositories.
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
                  {/* Success/warning banner */}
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
                          <circle
                            cx="8"
                            cy="8"
                            r="6"
                            stroke="currentColor"
                            strokeWidth="1.2"
                          />
                          <path
                            d="M5.5 8l1.5 1.5 3-3"
                            stroke="currentColor"
                            strokeWidth="1.2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                        <span className="text-sm font-medium text-emerald-400/80">
                          Rewrite complete
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-lg border border-red-500/15 bg-red-500/[0.06] px-4 py-3">
                      <p className="text-sm text-red-400/80">
                        Rewrite failed: {result.error}
                      </p>
                    </div>
                  )}

                  {/* Stats */}
                  {result.success && (
                    <div className="grid grid-cols-3 gap-3">
                      <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-3 text-center">
                        <div className="text-lg font-semibold text-white/85">
                          {result.commitsRewritten}
                        </div>
                        <div className="text-[10px] text-white/30 uppercase tracking-wider">
                          Rewritten
                        </div>
                      </div>
                      <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-3 text-center">
                        <div className="text-lg font-semibold text-white/85">
                          {result.forcePushed ? "Yes" : "No"}
                        </div>
                        <div className="text-[10px] text-white/30 uppercase tracking-wider">
                          Pushed
                        </div>
                      </div>
                      <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-3 text-center">
                        <div className="text-lg font-semibold text-white/85">
                          {result.localConfigSet ? "Yes" : "No"}
                        </div>
                        <div className="text-[10px] text-white/30 uppercase tracking-wider">
                          Config set
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Warning from result */}
                  {result.error && result.success && (
                    <div className="rounded-lg border border-amber-500/10 bg-amber-500/[0.04] px-3 py-2.5 text-xs text-amber-400/60">
                      {result.error}
                    </div>
                  )}

                  {/* Force push instructions if skipped */}
                  {result.success && !result.forcePushed && (
                    <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-3">
                      <p className="mb-2 text-xs text-white/40">
                        To push the rewritten history to the remote:
                      </p>
                      <div className="rounded-md bg-black/30 px-3 py-2 font-mono text-xs text-white/50 select-all">
                        cd {project.path} && git push --force --all && git push --force --tags
                      </div>
                    </div>
                  )}

                  {/* Done button */}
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
