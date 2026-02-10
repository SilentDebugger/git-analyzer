import { NextRequest, NextResponse } from "next/server";
import { execFileSync } from "child_process";
import { readdirSync, statSync, existsSync } from "fs";
import { join, basename } from "path";
import { homedir } from "os";
import { AuditProject, AuditRequest, AuditResponse } from "@/lib/types";

// Directories to skip during recursive walk
const SKIP_DIRS = new Set([
  "node_modules",
  ".Trash",
  "Library",
  "Applications",
  ".cache",
  ".npm",
  ".yarn",
  ".pnpm-store",
  ".local",
  ".vscode",
  ".idea",
  "vendor",
  "dist",
  "build",
  ".next",
  "__pycache__",
  ".git",
  "venv",
  ".venv",
  "env",
  ".tox",
  "coverage",
  ".docker",
  "Pods",
]);

const MAX_DEPTH = 6;

function expandTilde(p: string): string {
  if (p.startsWith("~/") || p === "~") {
    return join(homedir(), p.slice(1));
  }
  return p;
}

function collapseTilde(p: string): string {
  const home = homedir();
  if (p.startsWith(home)) {
    return "~" + p.slice(home.length);
  }
  return p;
}

/**
 * Recursively find directories that contain a .git subdirectory.
 */
function findGitRepos(root: string, depth: number = 0): string[] {
  if (depth > MAX_DEPTH) return [];

  const repos: string[] = [];

  let entries: string[];
  try {
    entries = readdirSync(root);
  } catch {
    // Permission denied, not a directory, etc.
    return repos;
  }

  // Check if this directory itself is a git repo
  if (entries.includes(".git")) {
    const gitPath = join(root, ".git");
    try {
      const st = statSync(gitPath);
      if (st.isDirectory()) {
        repos.push(root);
      }
    } catch {
      // ignore
    }
    // Don't recurse into sub-repos (they'll be found at their own level)
    // but still recurse for monorepos with nested repos
  }

  for (const entry of entries) {
    if (SKIP_DIRS.has(entry) || entry.startsWith(".")) continue;

    const fullPath = join(root, entry);
    try {
      const st = statSync(fullPath);
      if (st.isDirectory()) {
        repos.push(...findGitRepos(fullPath, depth + 1));
      }
    } catch {
      // ignore permission errors
    }
  }

  return repos;
}

/**
 * Analyze a git repo for commits matching the given filters.
 */
function analyzeRepo(
  repoPath: string,
  emails: string[],
  usernames: string[]
): AuditProject | null {
  const commitMap = new Map<
    string,
    { hash: string; email: string; name: string; date: string }
  >();

  // Build --author flags: one git log call with multiple --author flags (OR logic)
  const authorFlags: string[] = [];
  for (const email of emails) {
    authorFlags.push(`--author=${email}`);
  }
  for (const username of usernames) {
    authorFlags.push(`--author=${username}`);
  }

  if (authorFlags.length === 0) return null;

  try {
    const args = [
      "log",
      "--branches",
      "--tags",
      "--remotes",
      ...authorFlags,
      "--format=%H|%ae|%an|%ad",
      "--date=iso",
    ];

    const output = execFileSync("git", args, {
      cwd: repoPath,
      encoding: "utf-8",
      timeout: 15000,
      stdio: ["pipe", "pipe", "pipe"],
    }).trim();

    if (!output) return null;

    for (const line of output.split("\n")) {
      const parts = line.split("|");
      if (parts.length < 4) continue;
      const [hash, email, name, ...dateParts] = parts;
      const date = dateParts.join("|").trim();
      if (!commitMap.has(hash)) {
        commitMap.set(hash, { hash, email, name, date });
      }
    }
  } catch {
    // git log failed (not a valid repo, etc.)
    return null;
  }

  if (commitMap.size === 0) return null;

  // Get remotes
  const remotes: { name: string; url: string }[] = [];
  try {
    const remoteOutput = execFileSync("git", ["remote", "-v"], {
      cwd: repoPath,
      encoding: "utf-8",
      timeout: 5000,
      stdio: ["pipe", "pipe", "pipe"],
    }).trim();

    const seen = new Set<string>();
    for (const line of remoteOutput.split("\n")) {
      const match = line.match(/^(\S+)\s+(\S+)\s+\(fetch\)/);
      if (match && !seen.has(match[1])) {
        seen.add(match[1]);
        remotes.push({ name: match[1], url: match[2] });
      }
    }
  } catch {
    // no remotes or error
  }

  // Aggregate author counts
  const authorCounts = new Map<string, { name: string; email: string; count: number }>();
  const commits = Array.from(commitMap.values());

  for (const c of commits) {
    const key = `${c.name} <${c.email}>`;
    if (!authorCounts.has(key)) {
      authorCounts.set(key, { name: c.name, email: c.email, count: 0 });
    }
    authorCounts.get(key)!.count++;
  }

  // Sort commits by date to get range
  const dates = commits
    .map((c) => c.date)
    .sort();

  return {
    name: basename(repoPath),
    path: collapseTilde(repoPath),
    remotes,
    commitCount: commits.length,
    firstCommit: dates[0] ? dates[0].split(" ")[0] : "",
    lastCommit: dates[dates.length - 1]
      ? dates[dates.length - 1].split(" ")[0]
      : "",
    authors: Array.from(authorCounts.values()).sort(
      (a, b) => b.count - a.count
    ),
  };
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as AuditRequest;
    const { roots, emails, usernames } = body;

    if (!roots || roots.length === 0) {
      return NextResponse.json(
        { error: "At least one scan directory is required" },
        { status: 400 }
      );
    }

    if (
      (!emails || emails.length === 0) &&
      (!usernames || usernames.length === 0)
    ) {
      return NextResponse.json(
        { error: "At least one email or username filter is required" },
        { status: 400 }
      );
    }

    const startTime = Date.now();

    // Discover all git repos under the given roots
    const allRepos = new Set<string>();
    for (const root of roots) {
      const expanded = expandTilde(root.trim());
      if (!existsSync(expanded)) continue;
      const repos = findGitRepos(expanded);
      for (const r of repos) {
        allRepos.add(r);
      }
    }

    // Analyze each repo
    const projects: AuditProject[] = [];
    for (const repoPath of allRepos) {
      const result = analyzeRepo(
        repoPath,
        emails.filter((e) => e.trim()),
        usernames.filter((u) => u.trim())
      );
      if (result) {
        projects.push(result);
      }
    }

    // Sort by commit count descending
    projects.sort((a, b) => b.commitCount - a.commitCount);

    const response: AuditResponse = {
      projects,
      scannedRepos: allRepos.size,
      scanDuration: Date.now() - startTime,
    };

    return NextResponse.json(response);
  } catch (error) {
    console.error("Audit error:", error);
    return NextResponse.json(
      { error: "Failed to perform audit scan" },
      { status: 500 }
    );
  }
}
