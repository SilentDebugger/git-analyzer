import { NextRequest, NextResponse } from "next/server";
import { execFileSync } from "child_process";
import { existsSync, readFileSync } from "fs";
import { join, basename } from "path";
import { homedir } from "os";
import { BranchInfo, RepoScanResult } from "@/lib/types";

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

function gitExec(args: string[], cwd: string, timeout = 10000): string {
  return execFileSync("git", args, {
    cwd,
    encoding: "utf-8",
    timeout,
    stdio: ["pipe", "pipe", "pipe"],
  }).trim();
}

function getCurrentBranch(repoPath: string): string {
  try {
    return gitExec(["rev-parse", "--abbrev-ref", "HEAD"], repoPath);
  } catch {
    return "unknown";
  }
}

function getDefaultBranch(repoPath: string): string {
  // Try common defaults
  try {
    const ref = gitExec(["symbolic-ref", "refs/remotes/origin/HEAD"], repoPath);
    return ref.replace("refs/remotes/origin/", "");
  } catch {
    // Fall back to checking if main or master exists
    try {
      gitExec(["rev-parse", "--verify", "main"], repoPath);
      return "main";
    } catch {
      try {
        gitExec(["rev-parse", "--verify", "master"], repoPath);
        return "master";
      } catch {
        return "main";
      }
    }
  }
}

function getBranches(repoPath: string): BranchInfo[] {
  const branches: BranchInfo[] = [];

  try {
    // Get local branches with details
    const output = gitExec(
      [
        "branch",
        "-a",
        "--format=%(refname:short)|%(objectname:short)|%(committerdate:iso)|%(subject)|%(authorname)|%(HEAD)",
      ],
      repoPath
    );

    if (!output) return branches;

    const seen = new Set<string>();

    for (const line of output.split("\n")) {
      const parts = line.split("|");
      if (parts.length < 6) continue;

      const [rawName, , date, message, author, head] = parts;
      const isCurrent = head.trim() === "*";
      const isRemote = rawName.startsWith("origin/");

      // Normalize name
      let name = rawName;
      if (isRemote) {
        name = rawName.replace(/^origin\//, "");
      }

      // Skip HEAD pointer
      if (name === "HEAD" || rawName.includes("->")) continue;

      // Dedup: prefer local over remote
      const key = name;
      if (seen.has(key) && isRemote) continue;
      if (seen.has(key) && !isRemote) {
        // Remove the remote version
        const idx = branches.findIndex((b) => b.name === key && b.isRemote);
        if (idx >= 0) branches.splice(idx, 1);
      }
      seen.add(key);

      // Get ahead/behind for local branches
      let aheadBehind: { ahead: number; behind: number } | undefined;
      if (!isRemote) {
        try {
          const ab = gitExec(
            ["rev-list", "--left-right", "--count", `${rawName}...origin/${name}`],
            repoPath
          );
          const [ahead, behind] = ab.split("\t").map(Number);
          aheadBehind = { ahead: ahead || 0, behind: behind || 0 };
        } catch {
          // No upstream tracking
        }
      }

      branches.push({
        name,
        isCurrent,
        isRemote,
        lastCommitDate: date || "",
        lastCommitMessage: message || "",
        lastCommitAuthor: author || "",
        aheadBehind,
      });
    }
  } catch {
    // Failed to list branches
  }

  // Sort: current first, then by date descending
  branches.sort((a, b) => {
    if (a.isCurrent) return -1;
    if (b.isCurrent) return 1;
    return new Date(b.lastCommitDate).getTime() - new Date(a.lastCommitDate).getTime();
  });

  return branches;
}

function getGitStatus(repoPath: string): RepoScanResult["gitStatus"] {
  try {
    const output = gitExec(["status", "--porcelain"], repoPath);
    if (!output) return { staged: 0, modified: 0, untracked: 0, clean: true };

    let staged = 0;
    let modified = 0;
    let untracked = 0;

    for (const line of output.split("\n")) {
      if (!line || line.length < 2) continue;
      const x = line[0];
      const y = line[1];

      if (x === "?" && y === "?") {
        untracked++;
      } else {
        if (x !== " " && x !== "?") staged++;
        if (y !== " " && y !== "?") modified++;
      }
    }

    return { staged, modified, untracked, clean: false };
  } catch {
    return { staged: 0, modified: 0, untracked: 0, clean: true };
  }
}

function getRemotes(repoPath: string): { name: string; url: string }[] {
  const remotes: { name: string; url: string }[] = [];
  try {
    const output = gitExec(["remote", "-v"], repoPath);
    if (!output) return remotes;

    const seen = new Set<string>();
    for (const line of output.split("\n")) {
      const match = line.match(/^(\S+)\s+(\S+)\s+\(fetch\)/);
      if (match && !seen.has(match[1])) {
        seen.add(match[1]);
        remotes.push({ name: match[1], url: match[2] });
      }
    }
  } catch {
    // no remotes
  }
  return remotes;
}

function detectExpo(repoPath: string): { isExpo: boolean; hasEas: boolean; easProjectId?: string } {
  let isExpo = false;
  let hasEas = false;
  let easProjectId: string | undefined;

  // Check package.json for expo dependency
  const pkgPath = join(repoPath, "package.json");
  if (existsSync(pkgPath)) {
    try {
      const pkg = JSON.parse(readFileSync(pkgPath, "utf-8"));
      const allDeps = { ...pkg.dependencies, ...pkg.devDependencies };
      if (allDeps.expo || allDeps["expo-cli"]) {
        isExpo = true;
      }
    } catch {
      // invalid package.json
    }
  }

  // Check for app.json or app.config.js/ts
  const appJsonPath = join(repoPath, "app.json");
  if (existsSync(appJsonPath)) {
    try {
      const appJson = JSON.parse(readFileSync(appJsonPath, "utf-8"));
      if (appJson.expo) {
        isExpo = true;
      }
    } catch {
      // invalid
    }
  }

  if (existsSync(join(repoPath, "app.config.js")) || existsSync(join(repoPath, "app.config.ts"))) {
    isExpo = true;
  }

  // Check for eas.json
  const easJsonPath = join(repoPath, "eas.json");
  if (existsSync(easJsonPath)) {
    hasEas = true;
    try {
      const easJson = JSON.parse(readFileSync(easJsonPath, "utf-8"));
      // EAS json doesn't always have project ID, check app.json
      if (easJson) hasEas = true;
    } catch {
      // invalid
    }
  }

  // Check for project ID in app.json
  if (existsSync(appJsonPath)) {
    try {
      const appJson = JSON.parse(readFileSync(appJsonPath, "utf-8"));
      if (appJson.expo?.extra?.eas?.projectId) {
        easProjectId = appJson.expo.extra.eas.projectId;
      }
    } catch {
      // ignore
    }
  }

  return { isExpo, hasEas, easProjectId };
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { repoPath } = body;

    if (!repoPath) {
      return NextResponse.json(
        { error: "repoPath is required" },
        { status: 400 }
      );
    }

    const absPath = expandTilde(repoPath.trim());

    if (!existsSync(join(absPath, ".git"))) {
      return NextResponse.json(
        { error: `Not a git repository: ${repoPath}` },
        { status: 400 }
      );
    }

    // Fetch latest from remotes
    try {
      gitExec(["fetch", "--all", "--prune"], absPath, 30000);
    } catch {
      // Non-fatal: offline or no remotes
    }

    const expoInfo = detectExpo(absPath);

    const result: RepoScanResult = {
      repoPath: collapseTilde(absPath),
      repoName: basename(absPath),
      currentBranch: getCurrentBranch(absPath),
      branches: getBranches(absPath),
      isExpo: expoInfo.isExpo,
      hasEas: expoInfo.hasEas,
      easProjectId: expoInfo.easProjectId,
      gitStatus: getGitStatus(absPath),
      remotes: getRemotes(absPath),
      defaultBranch: getDefaultBranch(absPath),
    };

    return NextResponse.json(result);
  } catch (error) {
    console.error("Deploy scan error:", error);
    return NextResponse.json(
      { error: "Failed to scan repository" },
      { status: 500 }
    );
  }
}
