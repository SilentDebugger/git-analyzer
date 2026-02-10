"use client";

import { useState, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Account } from "@/lib/types";
import { getAccountColor } from "@/lib/colors";

interface AccountManagerProps {
  accounts: Account[];
  onAddAccount: (username: string, type: "username" | "email") => void;
  onRemoveAccount: (id: string) => void;
}

function detectType(value: string): "username" | "email" {
  return value.includes("@") ? "email" : "username";
}

export default function AccountManager({
  accounts,
  onAddAccount,
  onRemoveAccount,
}: AccountManagerProps) {
  const [inputValue, setInputValue] = useState("");
  const [isFocused, setIsFocused] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const inputType = detectType(inputValue);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = inputValue.trim();
    if (trimmed && !accounts.find((a) => a.username === trimmed)) {
      onAddAccount(trimmed, detectType(trimmed));
      setInputValue("");
    }
  };

  return (
    <div className="space-y-4">
      <form onSubmit={handleSubmit} className="flex gap-3">
        <div
          className={`relative flex-1 transition-all duration-300 ${
            isFocused ? "ring-1 ring-white/20" : ""
          }`}
          style={{ borderRadius: 12 }}
        >
          <input
            ref={inputRef}
            type="text"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onFocus={() => setIsFocused(true)}
            onBlur={() => setIsFocused(false)}
            placeholder="GitHub username or email..."
            className="h-11 w-full rounded-xl border border-white/[0.08] bg-white/[0.03] px-4 text-sm text-white/90 placeholder-white/25 outline-none transition-colors duration-200 hover:border-white/[0.12] focus:border-white/[0.15] focus:bg-white/[0.05]"
          />
          {inputValue.trim() && (
            <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 rounded-md bg-white/[0.06] px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-white/25">
              {inputType}
            </span>
          )}
        </div>
        <motion.button
          type="submit"
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          className="h-11 rounded-xl bg-white/[0.08] px-5 text-sm font-medium text-white/80 transition-colors duration-200 hover:bg-white/[0.12] hover:text-white/90 active:bg-white/[0.06]"
        >
          Add
        </motion.button>
      </form>

      <div className="flex flex-wrap gap-2">
        <AnimatePresence mode="popLayout">
          {accounts.map((account, index) => (
            <motion.div
              key={account.id}
              layout
              initial={{ opacity: 0, scale: 0.8, filter: "blur(4px)" }}
              animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
              exit={{ opacity: 0, scale: 0.8, filter: "blur(4px)" }}
              transition={{ duration: 0.2, ease: [0.25, 0.46, 0.45, 0.94] }}
              className="group flex items-center gap-2 rounded-lg border border-white/[0.06] bg-white/[0.03] px-3 py-1.5 text-sm transition-colors duration-200 hover:border-white/[0.1] hover:bg-white/[0.05]"
            >
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: getAccountColor(index) }}
              />
              <span className="text-white/70">{account.username}</span>
              {account.type === "email" && (
                <span className="rounded bg-white/[0.06] px-1 py-px text-[9px] font-medium uppercase tracking-wider text-white/20">
                  email
                </span>
              )}
              <button
                onClick={() => onRemoveAccount(account.id)}
                className="ml-1 flex h-4 w-4 items-center justify-center rounded-full text-white/20 transition-colors duration-150 hover:bg-white/10 hover:text-white/50"
              >
                <svg
                  width="8"
                  height="8"
                  viewBox="0 0 8 8"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                >
                  <path d="M1 1L7 7M7 1L1 7" />
                </svg>
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}
