"use client";

import { useState, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";

interface AuditConfigProps {
  roots: string[];
  emails: string[];
  usernames: string[];
  onRootsChange: (roots: string[]) => void;
  onEmailsChange: (emails: string[]) => void;
  onUsernamesChange: (usernames: string[]) => void;
  onScan: () => void;
  loading: boolean;
}

function TagInput({
  label,
  placeholder,
  items,
  onChange,
}: {
  label: string;
  placeholder: string;
  items: string[];
  onChange: (items: string[]) => void;
}) {
  const [value, setValue] = useState("");
  const [isFocused, setIsFocused] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleSubmit = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      const trimmed = value.trim();
      if (trimmed && !items.includes(trimmed)) {
        onChange([...items, trimmed]);
        setValue("");
      }
    },
    [value, items, onChange]
  );

  const handleRemove = useCallback(
    (item: string) => {
      onChange(items.filter((i) => i !== item));
    },
    [items, onChange]
  );

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "Backspace" && value === "" && items.length > 0) {
        onChange(items.slice(0, -1));
      }
    },
    [value, items, onChange]
  );

  return (
    <div>
      <label className="mb-2 block text-[11px] font-medium uppercase tracking-wider text-white/30">
        {label}
      </label>
      <div
        className={`min-h-[44px] rounded-xl border bg-white/[0.03] px-3 py-2 transition-all duration-200 ${
          isFocused
            ? "border-white/[0.15] bg-white/[0.05] ring-1 ring-white/20"
            : "border-white/[0.08] hover:border-white/[0.12]"
        }`}
        onClick={() => inputRef.current?.focus()}
      >
        <div className="flex flex-wrap items-center gap-1.5">
          <AnimatePresence mode="popLayout">
            {items.map((item) => (
              <motion.span
                key={item}
                layout
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.8 }}
                transition={{ duration: 0.15 }}
                className="group flex items-center gap-1 rounded-md border border-white/[0.06] bg-white/[0.05] px-2 py-0.5 text-xs text-white/60"
              >
                {item}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleRemove(item);
                  }}
                  className="ml-0.5 flex h-3.5 w-3.5 items-center justify-center rounded text-white/20 transition-colors hover:bg-white/10 hover:text-white/50"
                >
                  <svg
                    width="6"
                    height="6"
                    viewBox="0 0 8 8"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                  >
                    <path d="M1 1L7 7M7 1L1 7" />
                  </svg>
                </button>
              </motion.span>
            ))}
          </AnimatePresence>
          <form onSubmit={handleSubmit} className="flex-1">
            <input
              ref={inputRef}
              type="text"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              onFocus={() => setIsFocused(true)}
              onBlur={() => setIsFocused(false)}
              onKeyDown={handleKeyDown}
              placeholder={items.length === 0 ? placeholder : ""}
              className="h-7 w-full min-w-[120px] bg-transparent text-sm text-white/90 placeholder-white/25 outline-none"
            />
          </form>
        </div>
      </div>
    </div>
  );
}

export default function AuditConfig({
  roots,
  emails,
  usernames,
  onRootsChange,
  onEmailsChange,
  onUsernamesChange,
  onScan,
  loading,
}: AuditConfigProps) {
  const canScan =
    roots.length > 0 && (emails.length > 0 || usernames.length > 0);

  return (
    <div className="space-y-5">
      <TagInput
        label="Scan directories"
        placeholder="~/Dev"
        items={roots}
        onChange={onRootsChange}
      />
      <TagInput
        label="Filter by email"
        placeholder="user@example.com"
        items={emails}
        onChange={onEmailsChange}
      />
      <TagInput
        label="Filter by username"
        placeholder="Ruven Witzig"
        items={usernames}
        onChange={onUsernamesChange}
      />
      <motion.button
        onClick={onScan}
        disabled={!canScan || loading}
        whileHover={canScan && !loading ? { scale: 1.01 } : {}}
        whileTap={canScan && !loading ? { scale: 0.99 } : {}}
        className={`flex h-11 w-full items-center justify-center gap-2 rounded-xl text-sm font-medium transition-all duration-200 ${
          canScan && !loading
            ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/20 hover:bg-emerald-500/20 hover:text-emerald-300"
            : "cursor-not-allowed border border-white/[0.06] bg-white/[0.03] text-white/20"
        }`}
      >
        {loading ? (
          <>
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
            Scanning repositories...
          </>
        ) : (
          <>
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
            Scan local repositories
          </>
        )}
      </motion.button>
    </div>
  );
}
