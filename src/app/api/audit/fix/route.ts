import { NextRequest, NextResponse } from "next/server";
import { execFileSync } from "child_process";
import { existsSync } from "fs";
import { join, basename } from "path";
import { homedir } from "os";
import { RewriteRequest, RewriteResponse } from "@/lib/types";

function expandTilde(p: string): string {
  if (p.startsWith("~/") || p === "~") {
    return join(homedir(), p.slice(1));
  }
  return p;
}

/**
 * Count commits matching an email in a repo.
 */
function countCommitsByEmail(repoPath: string, email: string): number {
  try {
    const output = execFileSync(
      "git",
      ["log", "--branches", "--tags", "--remotes", `--author=${email}`, "--format=%H"],
      {
        cwd: repoPath,
        encoding: "utf-8",
        timeout: 15000,
        stdio: ["pipe", "pipe", "pipe"],
      }
    ).trim();
    if (!output) return 0;
    return output.split("\n").length;
  } catch {
    return 0;
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as RewriteRequest;
    const { repoPath, oldEmail, newName, newEmail, forcePush } = body;

    // Validate inputs
    if (!repoPath || !oldEmail || !newName || !newEmail) {
      return NextResponse.json(
        { error: "All fields are required: repoPath, oldEmail, newName, newEmail" },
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

    const repoName = basename(absPath);

    // Count affected commits before rewrite
    const commitsBefore = countCommitsByEmail(absPath, oldEmail);

    if (commitsBefore === 0) {
      return NextResponse.json({
        success: true,
        repoName,
        commitsRewritten: 0,
        forcePushed: false,
        localConfigSet: false,
        error: "No commits found with the specified email. Nothing to rewrite.",
      } satisfies RewriteResponse);
    }

    // Step 1: Create backup branch
    try {
      // Delete old backup if it exists (from a previous run)
      try {
        execFileSync("git", ["branch", "-D", "backup-before-rewrite"], {
          cwd: absPath,
          encoding: "utf-8",
          timeout: 5000,
          stdio: ["pipe", "pipe", "pipe"],
        });
      } catch {
        // Branch didn't exist, that's fine
      }

      execFileSync("git", ["branch", "backup-before-rewrite"], {
        cwd: absPath,
        encoding: "utf-8",
        timeout: 5000,
        stdio: ["pipe", "pipe", "pipe"],
      });
    } catch (err) {
      return NextResponse.json(
        {
          error: `Failed to create backup branch: ${err instanceof Error ? err.message : "unknown error"}`,
        },
        { status: 500 }
      );
    }

    // Step 2: Run git filter-branch
    // Sanitize inputs to prevent shell injection in the env-filter script
    const sanitize = (s: string) => s.replace(/'/g, "'\\''");
    const envFilter = [
      `OLD_EMAIL='${sanitize(oldEmail)}'`,
      `CORRECT_NAME='${sanitize(newName)}'`,
      `CORRECT_EMAIL='${sanitize(newEmail)}'`,
      'if [ "$GIT_COMMITTER_EMAIL" = "$OLD_EMAIL" ]; then',
      '    export GIT_COMMITTER_NAME="$CORRECT_NAME"',
      '    export GIT_COMMITTER_EMAIL="$CORRECT_EMAIL"',
      "fi",
      'if [ "$GIT_AUTHOR_EMAIL" = "$OLD_EMAIL" ]; then',
      '    export GIT_AUTHOR_NAME="$CORRECT_NAME"',
      '    export GIT_AUTHOR_EMAIL="$CORRECT_EMAIL"',
      "fi",
    ].join("\n");

    try {
      execFileSync(
        "git",
        [
          "filter-branch",
          "-f",
          "--env-filter",
          envFilter,
          "--tag-name-filter",
          "cat",
          "--",
          "--branches",
          "--tags",
        ],
        {
          cwd: absPath,
          encoding: "utf-8",
          timeout: 120000,
          stdio: ["pipe", "pipe", "pipe"],
          env: {
            ...process.env,
            FILTER_BRANCH_SQUELCH_WARNING: "1",
          },
        }
      );
    } catch (err) {
      return NextResponse.json(
        {
          error: `filter-branch failed: ${err instanceof Error ? err.message : "unknown error"}`,
        },
        { status: 500 }
      );
    }

    // Step 2b: Clean up refs/original/* left by filter-branch
    // These backup refs still point to the old (unrewritten) commits and would
    // cause --all queries to still find the old email.
    try {
      const origRefs = execFileSync(
        "git",
        ["for-each-ref", "--format=%(refname)", "refs/original/"],
        {
          cwd: absPath,
          encoding: "utf-8",
          timeout: 5000,
          stdio: ["pipe", "pipe", "pipe"],
        }
      ).trim();

      if (origRefs) {
        for (const ref of origRefs.split("\n")) {
          if (ref.trim()) {
            try {
              execFileSync("git", ["update-ref", "-d", ref.trim()], {
                cwd: absPath,
                encoding: "utf-8",
                timeout: 5000,
                stdio: ["pipe", "pipe", "pipe"],
              });
            } catch {
              // Non-fatal
            }
          }
        }
      }
    } catch {
      // Non-fatal: cleanup failed but rewrite succeeded
    }

    // Step 3: Set local git config
    let localConfigSet = false;
    try {
      execFileSync("git", ["config", "--local", "user.name", newName], {
        cwd: absPath,
        encoding: "utf-8",
        timeout: 5000,
        stdio: ["pipe", "pipe", "pipe"],
      });
      execFileSync("git", ["config", "--local", "user.email", newEmail], {
        cwd: absPath,
        encoding: "utf-8",
        timeout: 5000,
        stdio: ["pipe", "pipe", "pipe"],
      });
      localConfigSet = true;
    } catch {
      // Non-fatal: config set failed but rewrite succeeded
    }

    // Step 4: Optional force push
    let forcePushed = false;
    if (forcePush) {
      try {
        // Push all branches except the local backup
        execFileSync("git", ["push", "--force", "--all"], {
          cwd: absPath,
          encoding: "utf-8",
          timeout: 60000,
          stdio: ["pipe", "pipe", "pipe"],
        });
        execFileSync("git", ["push", "--force", "--tags"], {
          cwd: absPath,
          encoding: "utf-8",
          timeout: 60000,
          stdio: ["pipe", "pipe", "pipe"],
        });
        // Delete the backup branch from remote if it got pushed
        try {
          execFileSync(
            "git",
            ["push", "origin", "--delete", "backup-before-rewrite"],
            {
              cwd: absPath,
              encoding: "utf-8",
              timeout: 15000,
              stdio: ["pipe", "pipe", "pipe"],
            }
          );
        } catch {
          // Non-fatal: branch may not exist on remote
        }
        forcePushed = true;
      } catch (err) {
        // Rewrite succeeded but push failed
        return NextResponse.json({
          success: true,
          repoName,
          commitsRewritten: commitsBefore,
          forcePushed: false,
          localConfigSet,
          error: `Rewrite succeeded but force push failed: ${err instanceof Error ? err.message : "unknown error"}. Run manually: git push --force --all && git push --force --tags`,
        } satisfies RewriteResponse);
      }
    }

    // Step 5: Verify
    const commitsAfter = countCommitsByEmail(absPath, oldEmail);

    const response: RewriteResponse = {
      success: true,
      repoName,
      commitsRewritten: commitsBefore - commitsAfter,
      forcePushed,
      localConfigSet,
    };

    if (commitsAfter > 0) {
      response.error = `Warning: ${commitsAfter} commits still have the old email. Some branches or tags may not have been rewritten.`;
    }

    return NextResponse.json(response);
  } catch (error) {
    console.error("Rewrite error:", error);
    return NextResponse.json(
      { error: "Failed to perform rewrite" },
      { status: 500 }
    );
  }
}
