"use client";

import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import Link from "next/link";
import AuditConfig from "@/components/audit/AuditConfig";
import AuditResults from "@/components/audit/AuditResults";
import RewriteModal from "@/components/audit/RewriteModal";
import { AuditProject, AuditResponse } from "@/lib/types";

const STORAGE_KEY = "git-audit-config";

interface AuditConfigState {
  roots: string[];
  emails: string[];
  usernames: string[];
}

function loadConfig(): AuditConfigState {
  if (typeof window === "undefined")
    return { roots: ["~/Dev"], emails: [], usernames: [] };
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) return JSON.parse(stored);
  } catch {
    // ignore
  }
  return { roots: ["~/Dev"], emails: [], usernames: [] };
}

function saveConfig(config: AuditConfigState) {
  if (typeof window === "undefined") return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
}

export default function AuditPage() {
  const [roots, setRoots] = useState<string[]>(["~/Dev"]);
  const [emails, setEmails] = useState<string[]>([]);
  const [usernames, setUsernames] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<AuditResponse | null>(null);
  const [mounted, setMounted] = useState(false);
  const [fixingProject, setFixingProject] = useState<AuditProject | null>(null);

  useEffect(() => {
    const config = loadConfig();
    setRoots(config.roots);
    setEmails(config.emails);
    setUsernames(config.usernames);
    setMounted(true);
  }, []);

  // Persist config on changes
  useEffect(() => {
    if (mounted) {
      saveConfig({ roots, emails, usernames });
    }
  }, [roots, emails, usernames, mounted]);

  const handleScan = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/audit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ roots, emails, usernames }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || `Scan failed with status ${res.status}`);
      }

      const data: AuditResponse = await res.json();
      setResults(data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to perform audit scan"
      );
    } finally {
      setLoading(false);
    }
  }, [roots, emails, usernames]);

  return (
    <div className="min-h-screen bg-[#0a0a0a]">
      {/* Subtle gradient glow */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-[40%] left-1/2 h-[600px] w-[900px] -translate-x-1/2 rounded-full bg-gradient-to-b from-amber-500/[0.04] to-transparent blur-3xl" />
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
            <span className="rounded-lg bg-white/[0.06] px-3 py-1.5 text-sm font-medium text-white/70">
              Audit
            </span>
            <span className="text-white/15">/</span>
            <Link
              href="/deploy"
              className="rounded-lg px-3 py-1.5 text-sm text-white/40 transition-colors duration-200 hover:bg-white/[0.05] hover:text-white/60"
            >
              Deploy
            </Link>
          </nav>

          <div className="flex items-center gap-3 mb-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/[0.06] border border-white/[0.06]">
              <svg
                width="16"
                height="16"
                viewBox="0 0 16 16"
                fill="none"
                className="text-amber-400/80"
              >
                <path
                  d="M8 1.5a6.5 6.5 0 100 13 6.5 6.5 0 000-13zM8 5v3.5l2.5 1.5"
                  stroke="currentColor"
                  strokeWidth="1.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
            <h1 className="text-lg font-semibold tracking-tight text-white/90">
              Git Email Audit
            </h1>
          </div>
          <p className="text-sm text-white/35 max-w-lg">
            Scan your local Git repositories and find all commits authored with
            specific emails or usernames. Discover where identities have leaked
            into commit history.
          </p>
        </motion.header>

        {/* Config */}
        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{
            duration: 0.5,
            delay: 0.1,
            ease: [0.25, 0.46, 0.45, 0.94],
          }}
          className="mb-10 rounded-2xl border border-white/[0.06] bg-white/[0.015] p-5 sm:p-6"
        >
          <AuditConfig
            roots={roots}
            emails={emails}
            usernames={usernames}
            onRootsChange={setRoots}
            onEmailsChange={setEmails}
            onUsernamesChange={setUsernames}
            onScan={handleScan}
            loading={loading}
          />
        </motion.section>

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

        {/* Results */}
        <AnimatePresence mode="wait">
          {loading ? (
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
                Scanning repositories...
              </p>
              <p className="mt-1 text-xs text-white/15">
                This may take a moment depending on the number of repositories.
              </p>
            </motion.div>
          ) : results ? (
            <motion.div
              key="results"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.4 }}
            >
              <AuditResults data={results} onFixProject={setFixingProject} />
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
                  <circle
                    cx="7"
                    cy="7"
                    r="5"
                    stroke="currentColor"
                    strokeWidth="1.5"
                  />
                  <path
                    d="M11 11L14.5 14.5"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                  />
                </svg>
              </div>
              <p className="text-sm text-white/30">
                Configure your filters and hit scan to begin.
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
          All scanning happens locally on your machine
        </motion.footer>
      </div>

      {/* Rewrite Modal */}
      {fixingProject && (
        <RewriteModal
          project={fixingProject}
          oldEmail={emails[0] || ""}
          onClose={() => setFixingProject(null)}
          onComplete={() => {
            setFixingProject(null);
            handleScan();
          }}
        />
      )}
    </div>
  );
}
