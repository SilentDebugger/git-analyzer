import { NextRequest, NextResponse } from "next/server";
import { execFileSync } from "child_process";
import { existsSync, readFileSync } from "fs";
import { join } from "path";
import { homedir } from "os";
import { EASBuild, EASStatusResponse } from "@/lib/types";

function expandTilde(p: string): string {
  if (p.startsWith("~/") || p === "~") {
    return join(homedir(), p.slice(1));
  }
  return p;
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

    if (!existsSync(join(absPath, "eas.json"))) {
      return NextResponse.json(
        { error: "No eas.json found" },
        { status: 400 }
      );
    }

    // Get project ID
    let projectId: string | undefined;
    const appJsonPath = join(absPath, "app.json");
    if (existsSync(appJsonPath)) {
      try {
        const appJson = JSON.parse(readFileSync(appJsonPath, "utf-8"));
        projectId = appJson.expo?.extra?.eas?.projectId;
      } catch {
        // ignore
      }
    }

    // Try to get build list using eas CLI
    const builds: EASBuild[] = [];

    try {
      const output = execFileSync(
        "eas",
        ["build:list", "--json", "--non-interactive", "--limit", "10"],
        {
          cwd: absPath,
          encoding: "utf-8",
          timeout: 30000,
          stdio: ["pipe", "pipe", "pipe"],
          env: {
            ...process.env,
            CI: "1",
            EAS_NO_VCS: "1",
          },
        }
      ).trim();

      if (output) {
        try {
          const parsed = JSON.parse(output);
          if (Array.isArray(parsed)) {
            for (const build of parsed) {
              builds.push({
                id: build.id || "",
                platform: build.platform || "",
                status: build.status || "",
                profile: build.profile?.name || build.buildProfile || "",
                createdAt: build.createdAt || "",
                completedAt: build.completedAt || undefined,
                buildUrl: build.id
                  ? `https://expo.dev/builds/${build.id}`
                  : undefined,
                artifactUrl: build.artifacts?.buildUrl || undefined,
                error: build.error?.message || undefined,
              });
            }
          }
        } catch {
          // Failed to parse JSON output
        }
      }
    } catch {
      // EAS CLI not available or command failed
      // Try alternative: check if there's a .eas directory with build info
    }

    const response: EASStatusResponse = {
      builds,
      projectId,
    };

    return NextResponse.json(response);
  } catch (error) {
    console.error("EAS status error:", error);
    return NextResponse.json(
      { error: "Failed to fetch EAS build status" },
      { status: 500 }
    );
  }
}
