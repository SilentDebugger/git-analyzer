"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { BranchInfo } from "@/lib/types";

interface BranchListProps {
  branches: BranchInfo[];
  currentBranch: string;
  defaultBranch: string;
  onCheckout: (branch: string) => void;
  onDelete: (branch: string, force: boolean) => void;
  onMerge: (sourceBranch: string) => void;
  onPull: (branch: string) => void;
  onPush: (branch: string) => void;
  loading?: boolean;
}

function timeAgo(dateStr: string): string {
  if (!dateStr) return "";
  const date = new Date(dateStr);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMins / 60);
  const diffDays = Math.floor(diffHours / 24);
  const diffWeeks = Math.floor(diffDays / 7);
  const diffMonths = Math.floor(diffDays / 30);

  if (diffMins < 1) return "just now";
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays < 7) return `${diffDays}d ago`;
  if (diffWeeks < 5) return `${diffWeeks}w ago`;
  return `${diffMonths}mo ago`;
}

export default function BranchList({
  branches,
  defaultBranch,
  onCheckout,
  onDelete,
  onMerge,
  onPull,
  onPush,
  loading,
}: BranchListProps) {
  const [filter, setFilter] = useState("");
  const [expandedBranch, setExpandedBranch] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  const filtered = branches.filter(
    (b) =>
      b.name.toLowerCase().includes(filter.toLowerCase()) ||
      b.lastCommitMessage.toLowerCase().includes(filter.toLowerCase())
  );

  return (
    <div className="space-y-4">
      {/* Header with filter */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <svg
            width="14"
            height="14"
            viewBox="0 0 16 16"
            fill="none"
            className="text-white/40"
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
          <span className="text-[11px] font-medium uppercase tracking-wider text-white/30">
            Branches ({branches.length})
          </span>
        </div>
        <div className="relative">
          <input
            type="text"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Filter branches..."
            className="h-8 w-48 rounded-lg border border-white/[0.08] bg-white/[0.03] px-3 pr-8 text-xs text-white/80 placeholder-white/20 outline-none transition-colors duration-200 hover:border-white/[0.12] focus:border-white/[0.15] focus:bg-white/[0.05] focus:ring-1 focus:ring-white/10"
          />
          {filter && (
            <button
              onClick={() => setFilter("")}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-white/20 hover:text-white/50"
            >
              <svg
                width="10"
                height="10"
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
      </div>

      {/* Branch list */}
      <div className="space-y-1.5 max-h-[500px] overflow-y-auto scrollbar-thin">
        <AnimatePresence mode="popLayout">
          {filtered.map((branch, i) => (
            <motion.div
              key={branch.name}
              layout
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -5 }}
              transition={{
                duration: 0.2,
                delay: i * 0.02,
              }}
              className={`rounded-lg border transition-colors duration-200 ${
                branch.isCurrent
                  ? "border-emerald-500/15 bg-emerald-500/[0.04]"
                  : "border-white/[0.06] bg-white/[0.015] hover:border-white/[0.1] hover:bg-white/[0.025]"
              }`}
            >
              <div
                className="flex items-center justify-between gap-3 px-4 py-3 cursor-pointer"
                onClick={() =>
                  setExpandedBranch(
                    expandedBranch === branch.name ? null : branch.name
                  )
                }
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span
                      className={`text-sm font-medium truncate ${
                        branch.isCurrent ? "text-emerald-400/90" : "text-white/80"
                      }`}
                    >
                      {branch.name}
                    </span>
                    {branch.isCurrent && (
                      <span className="flex-shrink-0 rounded bg-emerald-500/15 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-emerald-400/70">
                        current
                      </span>
                    )}
                    {branch.name === defaultBranch && (
                      <span className="flex-shrink-0 rounded bg-blue-500/15 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-blue-400/70">
                        default
                      </span>
                    )}
                    {branch.isRemote && !branches.find(b => !b.isRemote && b.name === branch.name) && (
                      <span className="flex-shrink-0 rounded bg-white/[0.06] px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-white/30">
                        remote
                      </span>
                    )}
                  </div>
                  <div className="mt-1 flex items-center gap-2 text-xs text-white/30">
                    <span className="truncate max-w-[300px]">
                      {branch.lastCommitMessage}
                    </span>
                    <span className="flex-shrink-0 text-white/15">·</span>
                    <span className="flex-shrink-0">
                      {timeAgo(branch.lastCommitDate)}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 flex-shrink-0">
                  {/* Ahead/Behind badges */}
                  {branch.aheadBehind && (
                    <div className="flex items-center gap-1">
                      {branch.aheadBehind.ahead > 0 && (
                        <span className="rounded bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-medium text-emerald-400/60">
                          ↑{branch.aheadBehind.ahead}
                        </span>
                      )}
                      {branch.aheadBehind.behind > 0 && (
                        <span className="rounded bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-medium text-amber-400/60">
                          ↓{branch.aheadBehind.behind}
                        </span>
                      )}
                    </div>
                  )}

                  <svg
                    width="10"
                    height="10"
                    viewBox="0 0 10 10"
                    fill="none"
                    className={`text-white/20 transition-transform duration-200 ${
                      expandedBranch === branch.name ? "rotate-180" : ""
                    }`}
                  >
                    <path
                      d="M2 4L5 7L8 4"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </div>
              </div>

              {/* Expanded actions */}
              <AnimatePresence>
                {expandedBranch === branch.name && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.2 }}
                    className="overflow-hidden"
                  >
                    <div className="border-t border-white/[0.04] px-4 py-3">
                      {/* Metadata */}
                      <div className="mb-3 flex items-center gap-4 text-xs text-white/25">
                        <span>by {branch.lastCommitAuthor}</span>
                        <span>{branch.lastCommitDate ? new Date(branch.lastCommitDate).toLocaleString() : ""}</span>
                      </div>

                      {/* Delete confirmation */}
                      {confirmDelete === branch.name ? (
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-red-400/70">Delete this branch?</span>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              onDelete(branch.name, false);
                              setConfirmDelete(null);
                              setExpandedBranch(null);
                            }}
                            disabled={loading}
                            className="rounded-md bg-red-500/15 px-2 py-1 text-[11px] font-medium text-red-400/80 transition-colors hover:bg-red-500/25"
                          >
                            Yes, delete
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              onDelete(branch.name, true);
                              setConfirmDelete(null);
                              setExpandedBranch(null);
                            }}
                            disabled={loading}
                            className="rounded-md bg-red-500/10 px-2 py-1 text-[11px] font-medium text-red-400/60 transition-colors hover:bg-red-500/20"
                          >
                            Force delete
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setConfirmDelete(null);
                            }}
                            className="rounded-md bg-white/[0.05] px-2 py-1 text-[11px] text-white/40 transition-colors hover:bg-white/[0.1]"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <div className="flex flex-wrap items-center gap-2">
                          {!branch.isCurrent && (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                onCheckout(branch.name);
                              }}
                              disabled={loading}
                              className="flex items-center gap-1.5 rounded-md border border-white/[0.08] bg-white/[0.04] px-2.5 py-1 text-[11px] font-medium text-white/50 transition-colors hover:bg-white/[0.08] hover:text-white/70 disabled:opacity-50"
                            >
                              <svg width="10" height="10" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
                                <path d="M5 1v14M5 8h6l-3-3M8 11l3-3" />
                              </svg>
                              Checkout
                            </button>
                          )}

                          {branch.isCurrent && (
                            <>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onPull(branch.name);
                                }}
                                disabled={loading}
                                className="flex items-center gap-1.5 rounded-md border border-white/[0.08] bg-white/[0.04] px-2.5 py-1 text-[11px] font-medium text-white/50 transition-colors hover:bg-white/[0.08] hover:text-white/70 disabled:opacity-50"
                              >
                                <svg width="10" height="10" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
                                  <path d="M8 3v10M5 10l3 3 3-3" />
                                </svg>
                                Pull
                              </button>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onPush(branch.name);
                                }}
                                disabled={loading}
                                className="flex items-center gap-1.5 rounded-md border border-white/[0.08] bg-white/[0.04] px-2.5 py-1 text-[11px] font-medium text-white/50 transition-colors hover:bg-white/[0.08] hover:text-white/70 disabled:opacity-50"
                              >
                                <svg width="10" height="10" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
                                  <path d="M8 13V3M5 6l3-3 3 3" />
                                </svg>
                                Push
                              </button>
                            </>
                          )}

                          {!branch.isCurrent && branch.name !== defaultBranch && (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                onMerge(branch.name);
                              }}
                              disabled={loading}
                              className="flex items-center gap-1.5 rounded-md border border-blue-500/15 bg-blue-500/[0.06] px-2.5 py-1 text-[11px] font-medium text-blue-400/70 transition-colors hover:bg-blue-500/[0.12] hover:text-blue-300/80 disabled:opacity-50"
                            >
                              <svg width="10" height="10" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M12 5a2 2 0 100-4 2 2 0 000 4zM4 15a2 2 0 100-4 2 2 0 000 4zM4 5a2 2 0 100-4 2 2 0 000 4z" />
                                <path d="M4 5v6M12 5c0 4-8 4-8 8" />
                              </svg>
                              Merge into {defaultBranch}
                            </button>
                          )}

                          {!branch.isCurrent && (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setConfirmDelete(branch.name);
                              }}
                              disabled={loading}
                              className="flex items-center gap-1.5 rounded-md border border-red-500/10 bg-red-500/[0.04] px-2.5 py-1 text-[11px] font-medium text-red-400/50 transition-colors hover:bg-red-500/[0.1] hover:text-red-400/70 disabled:opacity-50"
                            >
                              <svg width="10" height="10" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
                                <path d="M3 4h10M6 4V2h4v2M5 4v9h6V4" />
                              </svg>
                              Delete
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {filtered.length === 0 && (
        <div className="py-8 text-center text-xs text-white/25">
          {filter ? "No branches match your filter" : "No branches found"}
        </div>
      )}
    </div>
  );
}
