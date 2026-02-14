"use client";

import { useState, useCallback, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import Link from "next/link";
import ContributionGraph from "@/components/ContributionGraph";
import AccountManager from "@/components/AccountManager";
import YearSelector from "@/components/YearSelector";
import Stats from "@/components/Stats";
import { Account, AccountContributions, MergedDay } from "@/lib/types";
import { mergeContributions } from "@/lib/contributions";
import { getAccountColor } from "@/lib/colors";

const STORAGE_KEY = "git-counter-accounts";

function loadAccounts(): Account[] {
  if (typeof window === "undefined") return [];
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return stored ? JSON.parse(stored) : [];
  } catch {
    return [];
  }
}

function saveAccounts(accounts: Account[]) {
  if (typeof window === "undefined") return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(accounts));
}

export default function Home() {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [accountData, setAccountData] = useState<AccountContributions[]>([]);
  const [mergedDays, setMergedDays] = useState<MergedDay[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);

  // Load accounts from localStorage on mount
  useEffect(() => {
    setAccounts(loadAccounts());
    setMounted(true);
  }, []);

  // Fetch contributions whenever accounts or year changes
  const fetchContributions = useCallback(async () => {
    if (accounts.length === 0) {
      setAccountData([]);
      setMergedDays([]);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const results = await Promise.all(
        accounts.map(async (account) => {
          const url =
            account.type === "email"
              ? `/api/contributions/email?email=${encodeURIComponent(account.username)}&year=${selectedYear}`
              : `/api/contributions?username=${encodeURIComponent(account.username)}&year=${selectedYear}`;

          const res = await fetch(url);
          if (!res.ok) {
            throw new Error(
              `Failed to fetch data for ${account.username}`
            );
          }
          return res.json() as Promise<AccountContributions>;
        })
      );

      setAccountData(results);
      setMergedDays(mergeContributions(results));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to fetch contributions"
      );
    } finally {
      setLoading(false);
    }
  }, [accounts, selectedYear]);

  useEffect(() => {
    if (mounted) {
      fetchContributions();
    }
  }, [fetchContributions, mounted]);

  const handleAddAccount = (username: string, type: "username" | "email") => {
    const newAccount: Account = {
      id: Date.now().toString(),
      username,
      type,
      color: getAccountColor(accounts.length),
    };
    const updated = [...accounts, newAccount];
    setAccounts(updated);
    saveAccounts(updated);
  };

  const handleRemoveAccount = (id: string) => {
    const updated = accounts.filter((a) => a.id !== id);
    setAccounts(updated);
    saveAccounts(updated);
  };

  const totalContributions = mergedDays.reduce(
    (sum, day) => sum + day.count,
    0
  );

  return (
    <div className="min-h-screen bg-[#0a0a0a]">
      {/* Subtle gradient glow */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-[40%] left-1/2 h-[600px] w-[900px] -translate-x-1/2 rounded-full bg-gradient-to-b from-emerald-500/[0.04] to-transparent blur-3xl" />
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
            <span className="rounded-lg bg-white/[0.06] px-3 py-1.5 text-sm font-medium text-white/70">
              Contributions
            </span>
            <span className="text-white/15">/</span>
            <Link
              href="/audit"
              className="rounded-lg px-3 py-1.5 text-sm text-white/40 transition-colors duration-200 hover:bg-white/[0.05] hover:text-white/60"
            >
              Audit
            </Link>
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
                className="text-emerald-400/80"
              >
                <path
                  d="M8 1C4.13 1 1 4.13 1 8s3.13 7 7 7 7-3.13 7-7-3.13-7-7-7zm3.14 10.3a.41.41 0 01-.56.13 8.05 8.05 0 01-2.53-1.56.41.41 0 01-.12-.29V5.15a.41.41 0 01.82 0v3.18a7.3 7.3 0 002.26 1.41.41.41 0 01.13.56z"
                  fill="currentColor"
                />
              </svg>
            </div>
            <h1 className="text-lg font-semibold tracking-tight text-white/90">
              Git Counter
            </h1>
          </div>
          <p className="text-sm text-white/35 max-w-md">
            Your unified contribution history across multiple GitHub accounts
            and commit emails. Add usernames or emails to see the full picture.
          </p>
        </motion.header>

        {/* Account Manager */}
        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{
            duration: 0.5,
            delay: 0.1,
            ease: [0.25, 0.46, 0.45, 0.94],
          }}
          className="mb-10"
        >
          <AccountManager
            accounts={accounts}
            onAddAccount={handleAddAccount}
            onRemoveAccount={handleRemoveAccount}
          />
        </motion.section>

        {/* Content */}
        <AnimatePresence mode="wait">
          {accounts.length === 0 ? (
            <motion.div
              key="empty"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.4 }}
              className="flex flex-col items-center justify-center py-24"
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
                Add a GitHub username or email to get started
              </p>
            </motion.div>
          ) : (
            <motion.div
              key="content"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.4 }}
              className="space-y-8"
            >
              {/* Year selector + total */}
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-baseline gap-3">
                  <motion.span
                    key={totalContributions}
                    initial={{ opacity: 0, y: 5 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="text-3xl font-semibold tracking-tight text-white/90"
                  >
                    {loading ? "..." : totalContributions.toLocaleString()}
                  </motion.span>
                  <span className="text-sm text-white/30">
                    contributions in {selectedYear}
                  </span>
                </div>
                <YearSelector
                  selectedYear={selectedYear}
                  onYearChange={setSelectedYear}
                />
              </div>

              {/* Error */}
              {error && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  className="rounded-xl border border-red-500/20 bg-red-500/[0.05] px-4 py-3 text-sm text-red-400/80"
                >
                  {error}
                </motion.div>
              )}

              {/* Contribution Graph */}
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.5, delay: 0.15 }}
                className="rounded-2xl border border-white/[0.06] bg-white/[0.015] p-5 sm:p-6"
              >
                <ContributionGraph
                  days={mergedDays}
                  year={selectedYear}
                  loading={loading}
                />
                {/* Legend */}
                <div className="mt-4 flex items-center justify-end gap-2 text-[11px] text-white/30">
                  <span>Less</span>
                  {[0, 1, 2, 3, 4].map((level) => (
                    <div
                      key={level}
                      className="h-[11px] w-[11px] rounded-[2.5px]"
                      style={{
                        backgroundColor:
                          level === 0
                            ? "rgb(22, 22, 24)"
                            : level === 1
                            ? "rgb(0, 109, 50)"
                            : level === 2
                            ? "rgb(0, 150, 60)"
                            : level === 3
                            ? "rgb(38, 205, 90)"
                            : "rgb(57, 255, 120)",
                      }}
                    />
                  ))}
                  <span>More</span>
                </div>
              </motion.div>

              {/* Stats */}
              {!loading && mergedDays.length > 0 && (
                <Stats
                  days={mergedDays}
                  accountData={accountData}
                  year={selectedYear}
                />
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Footer */}
        <motion.footer
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.5, delay: 0.4 }}
          className="mt-20 text-center text-xs text-white/15"
        >
          Data sourced from public GitHub profiles
        </motion.footer>
      </div>
    </div>
  );
}
