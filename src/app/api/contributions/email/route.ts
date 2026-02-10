import { NextRequest, NextResponse } from "next/server";

interface ContributionDay {
  date: string;
  count: number;
  level: number;
}

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const email = searchParams.get("email");
  const year = searchParams.get("year") || new Date().getFullYear().toString();

  if (!email) {
    return NextResponse.json({ error: "Email is required" }, { status: 400 });
  }

  try {
    const from = `${year}-01-01`;
    const to = `${year}-12-31`;

    // Use GitHub Search API to find commits by author email within the date range
    // The search API returns max 100 results per page, 1000 total
    const allCommitDates: string[] = [];
    let page = 1;
    let hasMore = true;

    while (hasMore && page <= 10) {
      const query = `author-email:${email} committer-date:${from}..${to}`;
      const url = `https://api.github.com/search/commits?q=${encodeURIComponent(query)}&per_page=100&page=${page}&sort=committer-date&order=asc`;

      const response = await fetch(url, {
        headers: {
          Accept: "application/vnd.github.cloak-preview+json",
          "User-Agent": "GitCounter/1.0",
        },
        next: { revalidate: 3600 },
      });

      if (!response.ok) {
        // If rate limited, return what we have so far
        if (response.status === 403 || response.status === 422) {
          console.warn(
            `GitHub API rate limit or validation error for email search (page ${page})`
          );
          break;
        }
        throw new Error(`GitHub API returned ${response.status}`);
      }

      const data = await response.json();
      const items = data.items || [];

      for (const item of items) {
        // Extract commit date (use committer date)
        const commitDate =
          item.commit?.committer?.date || item.commit?.author?.date;
        if (commitDate) {
          const dateStr = commitDate.split("T")[0];
          allCommitDates.push(dateStr);
        }
      }

      // Check if there are more pages
      if (items.length < 100 || allCommitDates.length >= (data.total_count || 0)) {
        hasMore = false;
      } else {
        page++;
      }
    }

    // Aggregate commits by date
    const dateCountMap = new Map<string, number>();
    for (const date of allCommitDates) {
      dateCountMap.set(date, (dateCountMap.get(date) || 0) + 1);
    }

    // Build the full year of contribution days
    const contributions: ContributionDay[] = [];
    const startDate = new Date(`${year}-01-01T00:00:00`);
    const endDate = new Date(`${year}-12-31T00:00:00`);
    const current = new Date(startDate);

    while (current <= endDate) {
      const dateStr = current.toISOString().split("T")[0];
      const count = dateCountMap.get(dateStr) || 0;
      contributions.push({
        date: dateStr,
        count,
        level: getLevel(count),
      });
      current.setDate(current.getDate() + 1);
    }

    const totalContributions = allCommitDates.length;

    return NextResponse.json({
      username: email,
      year: parseInt(year),
      totalContributions,
      contributions,
    });
  } catch (error) {
    console.error(`Error fetching contributions for email ${email}:`, error);
    return NextResponse.json(
      { error: "Failed to fetch contribution data for email" },
      { status: 500 }
    );
  }
}

function getLevel(count: number): number {
  if (count === 0) return 0;
  if (count <= 2) return 1;
  if (count <= 5) return 2;
  if (count <= 8) return 3;
  return 4;
}
