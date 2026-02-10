export interface ContributionDay {
  date: string;
  count: number;
  level: number;
}

export interface AccountContributions {
  username: string;
  year: number;
  totalContributions: number;
  contributions: ContributionDay[];
}

export interface MergedDay {
  date: string;
  count: number;
  level: number;
  breakdown: { username: string; count: number }[];
}

export interface Account {
  id: string;
  username: string;
  type: "username" | "email";
  color: string;
}

// --- Audit types ---

export interface AuditProject {
  name: string;
  path: string;
  remotes: { name: string; url: string }[];
  commitCount: number;
  firstCommit: string;
  lastCommit: string;
  authors: { name: string; email: string; count: number }[];
}

export interface AuditRequest {
  roots: string[];
  emails: string[];
  usernames: string[];
}

export interface AuditResponse {
  projects: AuditProject[];
  scannedRepos: number;
  scanDuration: number;
}

// --- Rewrite types ---

export interface RewriteRequest {
  repoPath: string;
  oldEmail: string;
  newName: string;
  newEmail: string;
  forcePush: boolean;
}

export interface RewriteResponse {
  success: boolean;
  repoName: string;
  commitsRewritten: number;
  forcePushed: boolean;
  localConfigSet: boolean;
  error?: string;
}
