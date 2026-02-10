import { NextRequest, NextResponse } from "next/server";

interface ContributionDay {
  date: string;
  count: number;
  level: number;
}

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const username = searchParams.get("username");
  const year = searchParams.get("year") || new Date().getFullYear().toString();

  if (!username) {
    return NextResponse.json(
      { error: "Username is required" },
      { status: 400 }
    );
  }

  try {
    const from = `${year}-01-01`;
    const to = `${year}-12-31`;

    const url = `https://github.com/users/${encodeURIComponent(username)}/contributions?from=${from}&to=${to}`;

    const response = await fetch(url, {
      headers: {
        "Accept": "text/html",
        "User-Agent": "GitCounter/1.0",
      },
      next: { revalidate: 3600 }, // Cache for 1 hour
    });

    if (!response.ok) {
      return NextResponse.json(
        { error: `Failed to fetch contributions for ${username}` },
        { status: response.status }
      );
    }

    const html = await response.text();
    const contributions = parseContributions(html);

    const totalContributions = contributions.reduce(
      (sum, day) => sum + day.count,
      0
    );

    return NextResponse.json({
      username,
      year: parseInt(year),
      totalContributions,
      contributions,
    });
  } catch (error) {
    console.error(`Error fetching contributions for ${username}:`, error);
    return NextResponse.json(
      { error: "Failed to fetch contribution data" },
      { status: 500 }
    );
  }
}

function parseContributions(html: string): ContributionDay[] {
  const days: ContributionDay[] = [];

  // Match tool-tip td elements with contribution data
  // Pattern: <td ... data-date="YYYY-MM-DD" ... data-level="N" ...>...<tool-tip ...>N contribution(s)...</tool-tip></td>
  const dayRegex =
    /data-date="(\d{4}-\d{2}-\d{2})"[^>]*data-level="(\d)"/g;

  const countRegex =
    /data-date="(\d{4}-\d{2}-\d{2})"[^>]*>[\s\S]*?<tool-tip[^>]*>([\s\S]*?)<\/tool-tip>/g;

  // First pass: get dates and levels
  const dateMap = new Map<string, { level: number; count: number }>();

  let match;
  while ((match = dayRegex.exec(html)) !== null) {
    const date = match[1];
    const level = parseInt(match[2]);
    dateMap.set(date, { level, count: 0 });
  }

  // Second pass: get counts from tooltips
  while ((match = countRegex.exec(html)) !== null) {
    const date = match[1];
    const tooltipText = match[2].trim();
    const countMatch = tooltipText.match(/(\d+)\s+contribution/);
    const count = countMatch ? parseInt(countMatch[1]) : 0;

    if (dateMap.has(date)) {
      dateMap.get(date)!.count = count;
    }
  }

  // Convert to array
  for (const [date, data] of dateMap) {
    days.push({
      date,
      count: data.count,
      level: data.level,
    });
  }

  // Sort by date
  days.sort((a, b) => a.date.localeCompare(b.date));

  return days;
}
