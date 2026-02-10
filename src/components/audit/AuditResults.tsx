"use client";

import { motion } from "framer-motion";
import { AuditProject, AuditResponse } from "@/lib/types";
import AuditProjectCard from "./AuditProjectCard";

interface AuditResultsProps {
  data: AuditResponse;
  onFixProject: (project: AuditProject) => void;
}

export default function AuditResults({ data, onFixProject }: AuditResultsProps) {
  const totalCommits = data.projects.reduce(
    (sum, p) => sum + p.commitCount,
    0
  );

  return (
    <div className="space-y-6">
      {/* Summary bar */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: [0.25, 0.46, 0.45, 0.94] }}
        className="grid grid-cols-2 gap-3 sm:grid-cols-4"
      >
        {[
          {
            label: "Affected projects",
            value: data.projects.length.toString(),
            sub: `of ${data.scannedRepos} scanned`,
          },
          {
            label: "Total commits",
            value: totalCommits.toLocaleString(),
            sub: "matching filters",
          },
          {
            label: "Repos scanned",
            value: data.scannedRepos.toString(),
            sub: "repositories",
          },
          {
            label: "Scan time",
            value:
              data.scanDuration < 1000
                ? `${data.scanDuration}ms`
                : `${(data.scanDuration / 1000).toFixed(1)}s`,
            sub: "duration",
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
            <div className="mt-1 text-2xl font-semibold tracking-tight text-white/90">
              {stat.value}
            </div>
            <div className="mt-0.5 text-xs text-white/25">{stat.sub}</div>
          </motion.div>
        ))}
      </motion.div>

      {/* Project list */}
      {data.projects.length > 0 ? (
        <div className="space-y-3">
          {data.projects.map((project, i) => (
            <AuditProjectCard
              key={`${project.path}-${i}`}
              project={project}
              index={i}
              onFix={onFixProject}
            />
          ))}
        </div>
      ) : (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="flex flex-col items-center justify-center py-16"
        >
          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-white/[0.06] bg-white/[0.02]">
            <svg
              width="20"
              height="20"
              viewBox="0 0 20 20"
              fill="none"
              className="text-white/20"
            >
              <path
                d="M10 4v12m-6-6h12"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
            </svg>
          </div>
          <p className="text-sm text-white/30">
            No matching commits found in {data.scannedRepos} scanned
            repositories.
          </p>
          <p className="mt-1 text-xs text-white/20">
            Try adjusting your filters or scan directories.
          </p>
        </motion.div>
      )}
    </div>
  );
}
