"use client";

import { motion } from "framer-motion";
import { AuditProject } from "@/lib/types";

interface AuditProjectCardProps {
  project: AuditProject;
  index: number;
  onFix: (project: AuditProject) => void;
}

function getRemoteIcon(url: string): string {
  if (url.includes("github.com")) return "GitHub";
  if (url.includes("gitlab.com") || url.includes("gitlab")) return "GitLab";
  if (url.includes("bitbucket")) return "Bitbucket";
  return "Git";
}

function getRemoteIconColor(provider: string): string {
  switch (provider) {
    case "GitHub":
      return "text-white/60";
    case "GitLab":
      return "text-orange-400/60";
    case "Bitbucket":
      return "text-blue-400/60";
    default:
      return "text-white/40";
  }
}

export default function AuditProjectCard({
  project,
  index,
  onFix,
}: AuditProjectCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: 0.35,
        delay: index * 0.04,
        ease: [0.25, 0.46, 0.45, 0.94],
      }}
      className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-5 transition-colors duration-200 hover:border-white/[0.1] hover:bg-white/[0.03]"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-semibold text-white/90 truncate">
            {project.name}
          </h3>
          <p className="mt-0.5 font-mono text-xs text-white/30 truncate">
            {project.path}
          </p>
        </div>
        <div className="flex flex-shrink-0 items-center gap-2">
          <button
            onClick={() => onFix(project)}
            className="flex items-center gap-1.5 rounded-lg border border-amber-500/15 bg-amber-500/[0.08] px-2.5 py-1 text-xs font-medium text-amber-400/70 transition-colors duration-200 hover:border-amber-500/25 hover:bg-amber-500/[0.12] hover:text-amber-300/80"
          >
            <svg
              width="11"
              height="11"
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="flex-shrink-0"
            >
              <path d="M10 2l4 4-8 8H2v-4l8-8z" />
            </svg>
            Fix
          </button>
          <div className="flex items-center gap-1.5 rounded-lg bg-white/[0.05] px-2.5 py-1">
            <span className="text-lg font-semibold tracking-tight text-white/85">
              {project.commitCount}
            </span>
            <span className="text-[10px] text-white/30">
              commit{project.commitCount !== 1 ? "s" : ""}
            </span>
          </div>
        </div>
      </div>

      {/* Date range */}
      {project.firstCommit && project.lastCommit && (
        <div className="mt-3 flex items-center gap-2 text-xs text-white/35">
          <svg
            width="12"
            height="12"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            className="flex-shrink-0"
          >
            <rect x="2" y="3" width="12" height="11" rx="1.5" />
            <path d="M2 7h12" />
            <path d="M5 1v3M11 1v3" />
          </svg>
          <span>
            {project.firstCommit} &rarr; {project.lastCommit}
          </span>
        </div>
      )}

      {/* Remotes */}
      {project.remotes.length > 0 && (
        <div className="mt-3 space-y-1">
          {project.remotes.map((remote) => {
            const provider = getRemoteIcon(remote.url);
            return (
              <div
                key={`${remote.name}-${remote.url}`}
                className="flex items-center gap-2 text-xs"
              >
                <span
                  className={`flex-shrink-0 rounded bg-white/[0.05] px-1.5 py-0.5 font-mono text-[10px] ${getRemoteIconColor(provider)}`}
                >
                  {provider}
                </span>
                <span className="truncate font-mono text-white/30">
                  {remote.url}
                </span>
              </div>
            );
          })}
        </div>
      )}

      {/* Authors */}
      {project.authors.length > 0 && (
        <div className="mt-3 border-t border-white/[0.04] pt-3">
          <div className="flex flex-wrap gap-x-4 gap-y-1">
            {project.authors.map((author) => (
              <div
                key={`${author.name}-${author.email}`}
                className="flex items-center gap-1.5 text-xs"
              >
                <span className="text-white/50">{author.name}</span>
                <span className="text-white/20">&lt;{author.email}&gt;</span>
                <span className="rounded bg-white/[0.05] px-1 py-px text-[10px] font-medium text-white/40">
                  {author.count}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </motion.div>
  );
}
