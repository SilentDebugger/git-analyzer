import { NextRequest, NextResponse } from "next/server";
import { execFileSync } from "child_process";
import { existsSync } from "fs";
import { join } from "path";
import { homedir } from "os";
import { MergeRequest, MergeResponse } from "@/lib/types";

function expandTilde(p: string): string {
  if (p.startsWith("~/") || p === "~") {
    return join(homedir(), p.slice(1));
  }
  return p;
}

function gitExec(args: string[], cwd: string, timeout = 15000): string {
  return execFileSync("git", args, {
    cwd,
    encoding: "utf-8",
    timeout,
    stdio: ["pipe", "pipe", "pipe"],
  }).trim();
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as MergeRequest;
    const { repoPath, sourceBranch, targetBranch, strategy = "merge", deleteBranchAfter = false } = body;

    if (!repoPath || !sourceBranch || !targetBranch) {
      return NextResponse.json(
        { error: "repoPath, sourceBranch, and targetBranch are required" },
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

    // Check for uncommitted changes
    try {
      const status = gitExec(["status", "--porcelain"], absPath);
      if (status) {
        return NextResponse.json(
          { error: "Working directory has uncommitted changes. Please commit or stash them first." },
          { status: 400 }
        );
      }
    } catch {
      // ignore
    }

    // Remember current branch to restore if needed
    let originalBranch: string;
    try {
      originalBranch = gitExec(["rev-parse", "--abbrev-ref", "HEAD"], absPath);
    } catch {
      return NextResponse.json(
        { error: "Failed to determine current branch" },
        { status: 500 }
      );
    }

    try {
      // Checkout target branch
      gitExec(["checkout", targetBranch], absPath);

      // Pull latest
      try {
        gitExec(["pull", "origin", targetBranch], absPath, 30000);
      } catch {
        // Non-fatal: may be offline or no remote
      }

      // Count commits to merge
      let mergedCommits = 0;
      try {
        const log = gitExec(
          ["log", "--oneline", `${targetBranch}..${sourceBranch}`],
          absPath
        );
        mergedCommits = log ? log.split("\n").length : 0;
      } catch {
        // ignore
      }

      // Perform merge based on strategy
      if (strategy === "squash") {
        gitExec(["merge", "--squash", sourceBranch], absPath, 60000);
        // Squash merge requires a commit
        try {
          gitExec(
            ["commit", "-m", `Squash merge branch '${sourceBranch}' into ${targetBranch}`],
            absPath
          );
        } catch {
          // Might fail if nothing to commit
        }
      } else if (strategy === "rebase") {
        gitExec(["rebase", sourceBranch], absPath, 60000);
      } else {
        gitExec(
          ["merge", sourceBranch, "-m", `Merge branch '${sourceBranch}' into ${targetBranch}`],
          absPath,
          60000
        );
      }

      // Push the merge
      try {
        gitExec(["push", "origin", targetBranch], absPath, 30000);
      } catch {
        // Non-fatal: push failed, merge is still local
      }

      // Delete source branch if requested
      if (deleteBranchAfter && sourceBranch !== targetBranch) {
        try {
          gitExec(["branch", "-d", sourceBranch], absPath);
        } catch {
          // Force delete if -d fails (branch not fully merged due to squash)
          try {
            gitExec(["branch", "-D", sourceBranch], absPath);
          } catch {
            // Non-fatal
          }
        }
        // Delete remote branch
        try {
          gitExec(["push", "origin", "--delete", sourceBranch], absPath, 30000);
        } catch {
          // Non-fatal
        }
      }

      // Checkout back to original branch if we changed
      if (originalBranch !== targetBranch) {
        try {
          gitExec(["checkout", originalBranch], absPath);
        } catch {
          // Stay on target branch
        }
      }

      const response: MergeResponse = {
        success: true,
        message: `Successfully ${strategy === "squash" ? "squash " : strategy === "rebase" ? "rebased " : ""}merged '${sourceBranch}' into '${targetBranch}'${deleteBranchAfter ? ` and deleted '${sourceBranch}'` : ""}`,
        mergedCommits,
      };

      return NextResponse.json(response);
    } catch (err) {
      // Check for merge conflicts
      try {
        const status = gitExec(["status", "--porcelain"], absPath);
        const conflictFiles = status
          .split("\n")
          .filter((l) => l.startsWith("UU") || l.startsWith("AA") || l.startsWith("DD"))
          .map((l) => l.slice(3));

        if (conflictFiles.length > 0) {
          // Abort the merge
          try {
            gitExec(["merge", "--abort"], absPath);
          } catch {
            try {
              gitExec(["rebase", "--abort"], absPath);
            } catch {
              // ignore
            }
          }

          // Go back to original branch
          try {
            gitExec(["checkout", originalBranch], absPath);
          } catch {
            // ignore
          }

          return NextResponse.json({
            success: false,
            message: "Merge failed due to conflicts. The merge has been aborted.",
            conflicts: conflictFiles,
          } satisfies MergeResponse);
        }
      } catch {
        // ignore
      }

      // Try to abort and go back
      try {
        gitExec(["merge", "--abort"], absPath);
      } catch {
        // ignore
      }
      try {
        gitExec(["checkout", originalBranch], absPath);
      } catch {
        // ignore
      }

      return NextResponse.json(
        {
          error: `Merge failed: ${err instanceof Error ? err.message : "unknown error"}`,
        },
        { status: 500 }
      );
    }
  } catch (error) {
    console.error("Merge error:", error);
    return NextResponse.json(
      { error: "Failed to perform merge" },
      { status: 500 }
    );
  }
}
