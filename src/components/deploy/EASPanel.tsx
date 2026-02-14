"use client";

import { useState, useCallback, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { EASBuild, EASBuildResponse } from "@/lib/types";

interface EASPanelProps {
  repoPath: string;
  hasEas: boolean;
  easProjectId?: string;
}

const PROFILES = ["development", "preview", "production"];
const PLATFORMS = [
  { value: "ios", label: "iOS", icon: "" },
  { value: "android", label: "Android", icon: "" },
  { value: "all", label: "All Platforms", icon: "" },
] as const;

function getStatusColor(status: string): string {
  switch (status.toLowerCase()) {
    case "finished":
    case "completed":
    case "success":
      return "text-emerald-400/70 bg-emerald-500/10 border-emerald-500/15";
    case "in_progress":
    case "in-progress":
    case "building":
    case "new":
      return "text-blue-400/70 bg-blue-500/10 border-blue-500/15";
    case "errored":
    case "error":
    case "failed":
      return "text-red-400/70 bg-red-500/10 border-red-500/15";
    case "canceled":
    case "cancelled":
      return "text-white/40 bg-white/[0.05] border-white/[0.08]";
    default:
      return "text-white/40 bg-white/[0.05] border-white/[0.08]";
  }
}

function getPlatformIcon(platform: string): React.ReactNode {
  if (platform.toLowerCase() === "ios") {
    return (
      <svg width="12" height="12" viewBox="0 0 16 16" fill="currentColor" className="text-white/50">
        <path d="M12.15 8.58c-.02-2.14 1.75-3.17 1.83-3.22-1-1.46-2.55-1.66-3.1-1.68-1.32-.13-2.57.77-3.24.77-.67 0-1.7-.76-2.8-.74-1.44.02-2.77.84-3.51 2.13-1.5 2.6-.38 6.44 1.07 8.55.72 1.03 1.57 2.19 2.68 2.15 1.08-.04 1.49-.69 2.79-.69 1.3 0 1.67.69 2.8.67 1.16-.02 1.89-1.05 2.59-2.08.82-1.2 1.16-2.35 1.18-2.41-.03-.01-2.27-.87-2.29-3.45z" />
      </svg>
    );
  }
  if (platform.toLowerCase() === "android") {
    return (
      <svg width="12" height="12" viewBox="0 0 16 16" fill="currentColor" className="text-white/50">
        <path d="M3.18 8h.01M12.82 8h.01M11.13 3.08l1.14-2.07a.25.25 0 10-.44-.24L10.68 2.9A6.5 6.5 0 008 2.35c-.96 0-1.87.2-2.68.55L4.17.77a.25.25 0 10-.44.24l1.14 2.07A5.98 5.98 0 002 8.17v.33h12v-.33a5.98 5.98 0 00-2.87-5.09z" />
      </svg>
    );
  }
  return (
    <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" className="text-white/50">
      <rect x="2" y="3" width="12" height="10" rx="1.5" />
      <path d="M5 16v-3M11 16v-3" strokeLinecap="round" />
    </svg>
  );
}

export default function EASPanel({
  repoPath,
  hasEas,
  easProjectId,
}: EASPanelProps) {
  const [platform, setPlatform] = useState<"ios" | "android" | "all">("all");
  const [profile, setProfile] = useState("production");
  const [message, setMessage] = useState("");
  const [building, setBuilding] = useState(false);
  const [buildResult, setBuildResult] = useState<EASBuildResponse | null>(null);
  const [builds, setBuilds] = useState<EASBuild[]>([]);
  const [loadingBuilds, setLoadingBuilds] = useState(false);
  const [showBuildForm, setShowBuildForm] = useState(false);

  const fetchBuilds = useCallback(async () => {
    setLoadingBuilds(true);
    try {
      const res = await fetch("/api/deploy/eas-status", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ repoPath }),
      });
      if (res.ok) {
        const data = await res.json();
        setBuilds(data.builds || []);
      }
    } catch {
      // ignore
    } finally {
      setLoadingBuilds(false);
    }
  }, [repoPath]);

  useEffect(() => {
    if (hasEas) {
      fetchBuilds();
    }
  }, [hasEas, fetchBuilds]);

  const handleBuild = useCallback(async () => {
    setBuilding(true);
    setBuildResult(null);

    try {
      const res = await fetch("/api/deploy/eas-build", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          repoPath,
          platform,
          profile,
          message: message || undefined,
        }),
      });

      const data = await res.json();
      setBuildResult(data);

      if (data.success) {
        // Refresh build list
        setTimeout(fetchBuilds, 2000);
      }
    } catch (err) {
      setBuildResult({
        success: false,
        message: err instanceof Error ? err.message : "Build trigger failed",
      });
    } finally {
      setBuilding(false);
    }
  }, [repoPath, platform, profile, message, fetchBuilds]);

  if (!hasEas) {
    return (
      <div className="rounded-xl border border-white/[0.06] bg-white/[0.015] p-5">
        <div className="flex items-center gap-2 mb-3">
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none" className="text-purple-400/60">
            <path d="M8 1L1 5v6l7 4 7-4V5L8 1z" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" />
            <path d="M1 5l7 4M8 9v6M15 5l-7 4" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" />
          </svg>
          <span className="text-[11px] font-medium uppercase tracking-wider text-white/30">
            EAS Build
          </span>
        </div>
        <div className="text-center py-6">
          <p className="text-sm text-white/40">
            EAS is not initialized for this project
          </p>
          <p className="mt-1 text-xs text-white/20">
            Run <code className="rounded bg-white/[0.06] px-1.5 py-0.5 font-mono text-[11px]">eas init</code> and{" "}
            <code className="rounded bg-white/[0.06] px-1.5 py-0.5 font-mono text-[11px]">eas build:configure</code> in your project to enable deployments.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-white/[0.06] bg-white/[0.015] p-5">
        {/* Header */}
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <svg width="14" height="14" viewBox="0 0 16 16" fill="none" className="text-purple-400/60">
              <path d="M8 1L1 5v6l7 4 7-4V5L8 1z" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" />
              <path d="M1 5l7 4M8 9v6M15 5l-7 4" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" />
            </svg>
            <span className="text-[11px] font-medium uppercase tracking-wider text-white/30">
              EAS Build
            </span>
            {easProjectId && (
              <span className="rounded bg-white/[0.05] px-1.5 py-0.5 font-mono text-[10px] text-white/25">
                {easProjectId.slice(0, 8)}...
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={fetchBuilds}
              disabled={loadingBuilds}
              className="flex items-center gap-1.5 rounded-md border border-white/[0.08] bg-white/[0.04] px-2 py-1 text-[11px] text-white/40 transition-colors hover:bg-white/[0.08] hover:text-white/60 disabled:opacity-50"
            >
              <svg width="10" height="10" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" className={loadingBuilds ? "animate-spin" : ""}>
                <path d="M14 8A6 6 0 118 2" />
                <path d="M8 2V5L11 3" />
              </svg>
              Refresh
            </button>
            <button
              onClick={() => setShowBuildForm(!showBuildForm)}
              className={`flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                showBuildForm
                  ? "border-purple-500/20 bg-purple-500/[0.08] text-purple-400/70"
                  : "border-purple-500/15 bg-purple-500/[0.06] text-purple-400/60 hover:bg-purple-500/[0.12] hover:text-purple-400/80"
              }`}
            >
              <svg width="10" height="10" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
                <path d="M8 3v10M3 8h10" />
              </svg>
              New Build
            </button>
          </div>
        </div>

        {/* New build form */}
        <AnimatePresence>
          {showBuildForm && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="overflow-hidden"
            >
              <div className="mb-4 rounded-lg border border-white/[0.06] bg-white/[0.02] p-4 space-y-4">
                {/* Platform selection */}
                <div>
                  <label className="mb-2 block text-[11px] font-medium uppercase tracking-wider text-white/30">
                    Platform
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {PLATFORMS.map((p) => (
                      <button
                        key={p.value}
                        onClick={() => setPlatform(p.value)}
                        className={`flex items-center justify-center gap-2 rounded-lg border p-2.5 transition-colors duration-200 ${
                          platform === p.value
                            ? "border-purple-500/20 bg-purple-500/[0.08]"
                            : "border-white/[0.06] bg-white/[0.02] hover:bg-white/[0.04]"
                        }`}
                      >
                        {getPlatformIcon(p.value)}
                        <span
                          className={`text-xs font-medium ${
                            platform === p.value ? "text-purple-400/80" : "text-white/50"
                          }`}
                        >
                          {p.label}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Profile selection */}
                <div>
                  <label className="mb-2 block text-[11px] font-medium uppercase tracking-wider text-white/30">
                    Profile
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {PROFILES.map((p) => (
                      <button
                        key={p}
                        onClick={() => setProfile(p)}
                        className={`rounded-lg border p-2.5 text-xs font-medium transition-colors duration-200 ${
                          profile === p
                            ? "border-purple-500/20 bg-purple-500/[0.08] text-purple-400/80"
                            : "border-white/[0.06] bg-white/[0.02] text-white/50 hover:bg-white/[0.04]"
                        }`}
                      >
                        {p}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Message */}
                <div>
                  <label className="mb-2 block text-[11px] font-medium uppercase tracking-wider text-white/30">
                    Build message (optional)
                  </label>
                  <input
                    type="text"
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="e.g., Release v1.2.0"
                    className="h-9 w-full rounded-lg border border-white/[0.08] bg-white/[0.03] px-3 text-xs text-white/80 placeholder-white/20 outline-none transition-colors duration-200 hover:border-white/[0.12] focus:border-purple-500/30 focus:bg-white/[0.05] focus:ring-1 focus:ring-purple-500/20"
                  />
                </div>

                {/* Build result */}
                {buildResult && (
                  <div
                    className={`rounded-lg border px-3 py-2.5 text-xs ${
                      buildResult.success
                        ? "border-emerald-500/15 bg-emerald-500/[0.05] text-emerald-400/70"
                        : "border-red-500/15 bg-red-500/[0.05] text-red-400/70"
                    }`}
                  >
                    {buildResult.message}
                  </div>
                )}

                {/* Trigger button */}
                <motion.button
                  onClick={handleBuild}
                  disabled={building}
                  whileHover={!building ? { scale: 1.01 } : {}}
                  whileTap={!building ? { scale: 0.99 } : {}}
                  className={`flex h-10 w-full items-center justify-center gap-2 rounded-xl text-sm font-medium transition-all duration-200 ${
                    building
                      ? "cursor-not-allowed border border-white/[0.06] bg-white/[0.03] text-white/20"
                      : "bg-purple-500/15 text-purple-400 border border-purple-500/20 hover:bg-purple-500/20 hover:text-purple-300"
                  }`}
                >
                  {building ? (
                    <>
                      <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                      </svg>
                      Building...
                    </>
                  ) : (
                    <>
                      <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M13 8V4L8 1 3 4v4l5 3 5-3z" />
                        <path d="M3 4l5 3M8 7v6M13 4l-5 3" />
                      </svg>
                      Start EAS Build
                    </>
                  )}
                </motion.button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Build list */}
        {builds.length > 0 ? (
          <div className="space-y-2">
            {builds.map((build, i) => (
              <motion.div
                key={build.id || i}
                initial={{ opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2, delay: i * 0.03 }}
                className="flex items-center justify-between rounded-lg border border-white/[0.04] bg-white/[0.01] px-3 py-2.5"
              >
                <div className="flex items-center gap-3 min-w-0">
                  {getPlatformIcon(build.platform)}
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className={`rounded border px-1.5 py-0.5 text-[10px] font-medium ${getStatusColor(build.status)}`}>
                        {build.status}
                      </span>
                      <span className="text-xs text-white/50 font-medium">
                        {build.profile}
                      </span>
                      <span className="text-xs text-white/25">
                        {build.platform}
                      </span>
                    </div>
                    <div className="mt-0.5 text-[11px] text-white/20">
                      {build.createdAt
                        ? new Date(build.createdAt).toLocaleString()
                        : ""}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  {build.buildUrl && (
                    <a
                      href={build.buildUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1 rounded-md bg-white/[0.05] px-2 py-1 text-[11px] text-white/40 transition-colors hover:bg-white/[0.1] hover:text-white/60"
                    >
                      <svg width="10" height="10" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
                        <path d="M6 3H3v10h10v-3M10 2h4v4M7 9l7-7" />
                      </svg>
                      View
                    </a>
                  )}
                  {build.artifactUrl && (
                    <a
                      href={build.artifactUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1 rounded-md bg-emerald-500/[0.06] px-2 py-1 text-[11px] text-emerald-400/60 transition-colors hover:bg-emerald-500/[0.12] hover:text-emerald-400/80"
                    >
                      <svg width="10" height="10" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
                        <path d="M8 2v8M5 7l3 3 3-3M3 12h10" />
                      </svg>
                      Download
                    </a>
                  )}
                </div>
              </motion.div>
            ))}
          </div>
        ) : (
          <div className="py-6 text-center text-xs text-white/25">
            {loadingBuilds ? "Loading builds..." : "No recent builds found"}
          </div>
        )}
      </div>
    </div>
  );
}
