import { NextRequest, NextResponse } from "next/server";
import { execFileSync } from "child_process";
import { existsSync } from "fs";
import { join } from "path";
import { homedir } from "os";
import { GitActionRequest, GitActionResponse } from "@/lib/types";

function expandTilde(p: string): string {
  if (p.startsWith("~/") || p === "~") {
    return join(homedir(), p.slice(1));
  }
  return p;
}

function gitExec(args: string[], cwd: string, timeout = 30000): string {
  return execFileSync("git", args, {
    cwd,
    encoding: "utf-8",
    timeout,
    stdio: ["pipe", "pipe", "pipe"],
  }).trim();
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as GitActionRequest;
    const { repoPath, action, params = {} } = body;

    if (!repoPath || !action) {
      return NextResponse.json(
        { error: "repoPath and action are required" },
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

    let output = "";
    let message = "";

    switch (action) {
      case "checkout": {
        if (!params.branch) {
          return NextResponse.json(
            { error: "branch parameter is required for checkout" },
            { status: 400 }
          );
        }
        output = gitExec(["checkout", params.branch], absPath);
        message = `Switched to branch '${params.branch}'`;
        break;
      }

      case "pull": {
        const branch = params.branch || gitExec(["rev-parse", "--abbrev-ref", "HEAD"], absPath);
        try {
          output = gitExec(["pull", "origin", branch], absPath, 60000);
          message = `Pulled latest changes for '${branch}'`;
        } catch (err) {
          const errMsg = err instanceof Error ? err.message : "unknown error";
          if (errMsg.includes("CONFLICT")) {
            return NextResponse.json({
              success: false,
              message: "Pull resulted in conflicts. Please resolve them manually.",
              output: errMsg,
            } satisfies GitActionResponse);
          }
          throw err;
        }
        break;
      }

      case "push": {
        const branch = params.branch || gitExec(["rev-parse", "--abbrev-ref", "HEAD"], absPath);
        const pushArgs = ["push", "origin", branch];
        if (params.force) pushArgs.splice(1, 0, "--force");
        output = gitExec(pushArgs, absPath, 60000);
        message = `Pushed '${branch}' to origin${params.force ? " (force)" : ""}`;
        break;
      }

      case "delete-branch": {
        if (!params.branch) {
          return NextResponse.json(
            { error: "branch parameter is required for delete-branch" },
            { status: 400 }
          );
        }

        // Don't allow deleting current branch
        const currentBranch = gitExec(["rev-parse", "--abbrev-ref", "HEAD"], absPath);
        if (params.branch === currentBranch) {
          return NextResponse.json(
            { error: "Cannot delete the currently checked out branch" },
            { status: 400 }
          );
        }

        // Delete local branch
        try {
          output = gitExec(
            ["branch", params.force ? "-D" : "-d", params.branch],
            absPath
          );
        } catch (err) {
          const errMsg = err instanceof Error ? err.message : "";
          if (errMsg.includes("not fully merged")) {
            return NextResponse.json({
              success: false,
              message: `Branch '${params.branch}' is not fully merged. Use force delete to remove it anyway.`,
              output: errMsg,
            } satisfies GitActionResponse);
          }
          throw err;
        }

        // Also delete remote branch
        try {
          gitExec(["push", "origin", "--delete", params.branch], absPath, 30000);
          message = `Deleted branch '${params.branch}' (local and remote)`;
        } catch {
          message = `Deleted local branch '${params.branch}' (remote deletion failed or branch doesn't exist on remote)`;
        }
        break;
      }

      case "create-branch": {
        if (!params.newBranch) {
          return NextResponse.json(
            { error: "newBranch parameter is required for create-branch" },
            { status: 400 }
          );
        }

        const fromBranch = params.fromBranch || gitExec(["rev-parse", "--abbrev-ref", "HEAD"], absPath);

        output = gitExec(["checkout", "-b", params.newBranch, fromBranch], absPath);
        message = `Created and switched to new branch '${params.newBranch}' from '${fromBranch}'`;

        // Push to set upstream
        try {
          gitExec(["push", "-u", "origin", params.newBranch], absPath, 30000);
          message += " and pushed to origin";
        } catch {
          // Non-fatal
        }
        break;
      }

      case "fetch": {
        output = gitExec(["fetch", "--all", "--prune"], absPath, 30000);
        message = "Fetched all remotes";
        break;
      }

      case "stash": {
        output = gitExec(["stash", "push", "-m", `Auto-stash from Git Counter`], absPath);
        message = "Changes stashed";
        break;
      }

      case "stash-pop": {
        output = gitExec(["stash", "pop"], absPath);
        message = "Stash applied and removed";
        break;
      }

      default:
        return NextResponse.json(
          { error: `Unknown action: ${action}` },
          { status: 400 }
        );
    }

    const response: GitActionResponse = {
      success: true,
      message,
      output: output || undefined,
    };

    return NextResponse.json(response);
  } catch (error) {
    console.error("Git action error:", error);
    const errMsg = error instanceof Error ? error.message : "unknown error";
    return NextResponse.json(
      {
        success: false,
        message: `Action failed: ${errMsg}`,
        output: errMsg,
      } satisfies GitActionResponse,
      { status: 500 }
    );
  }
}
