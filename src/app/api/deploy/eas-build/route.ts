import { NextRequest, NextResponse } from "next/server";
import { execFile } from "child_process";
import { existsSync } from "fs";
import { join } from "path";
import { homedir } from "os";
import { EASBuildRequest, EASBuildResponse } from "@/lib/types";

function expandTilde(p: string): string {
  if (p.startsWith("~/") || p === "~") {
    return join(homedir(), p.slice(1));
  }
  return p;
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as EASBuildRequest;
    const { repoPath, platform, profile, message } = body;

    if (!repoPath || !platform || !profile) {
      return NextResponse.json(
        { error: "repoPath, platform, and profile are required" },
        { status: 400 }
      );
    }

    const absPath = expandTilde(repoPath.trim());

    if (!existsSync(join(absPath, "eas.json"))) {
      return NextResponse.json(
        { error: "No eas.json found. Please run 'eas init' first." },
        { status: 400 }
      );
    }

    // Build the eas build command args
    const args = ["build", "--non-interactive"];

    if (platform === "all") {
      args.push("--platform", "all");
    } else {
      args.push("--platform", platform);
    }

    args.push("--profile", profile);

    if (message) {
      args.push("--message", message);
    }

    // Run eas build as a detached process and capture initial output
    return new Promise<NextResponse>((resolve) => {
      const child = execFile("eas", args, {
        cwd: absPath,
        encoding: "utf-8",
        timeout: 120000, // 2 min timeout for the initial response
        env: {
          ...process.env,
          // Ensure EAS CLI doesn't try to open browser
          CI: "1",
          EAS_NO_VCS: "1",
        },
      }, (error, stdout, stderr) => {
        if (error) {
          const output = stderr || stdout || error.message;
          // Check if it's just a timeout (build started but still running)
          if (error.killed) {
            resolve(
              NextResponse.json({
                success: true,
                message: "EAS build triggered. It may still be running in the background. Check status for updates.",
                output: stdout || "",
              } satisfies EASBuildResponse)
            );
            return;
          }

          resolve(
            NextResponse.json(
              {
                success: false,
                message: `EAS build failed: ${output}`,
                output,
              } satisfies EASBuildResponse,
              { status: 500 }
            )
          );
          return;
        }

        // Parse output for build ID
        const output = stdout || "";
        let buildId: string | undefined;

        // Look for build URL or ID in output
        const urlMatch = output.match(/https:\/\/expo\.dev\/.*\/builds\/([a-f0-9-]+)/);
        if (urlMatch) {
          buildId = urlMatch[1];
        }

        resolve(
          NextResponse.json({
            success: true,
            message: `EAS build for ${platform} (${profile}) started successfully`,
            buildId,
            output,
          } satisfies EASBuildResponse)
        );
      });

      // Handle spawn errors
      child.on("error", (err) => {
        if (err.message.includes("ENOENT")) {
          resolve(
            NextResponse.json(
              {
                success: false,
                message: "EAS CLI not found. Please install it with: npm install -g eas-cli",
              } satisfies EASBuildResponse,
              { status: 500 }
            )
          );
        } else {
          resolve(
            NextResponse.json(
              {
                success: false,
                message: `Failed to start EAS build: ${err.message}`,
              } satisfies EASBuildResponse,
              { status: 500 }
            )
          );
        }
      });
    });
  } catch (error) {
    console.error("EAS build error:", error);
    return NextResponse.json(
      { error: "Failed to trigger EAS build" },
      { status: 500 }
    );
  }
}
