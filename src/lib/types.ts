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

// --- Deploy types ---

export interface BranchInfo {
  name: string;
  isCurrent: boolean;
  isRemote: boolean;
  lastCommitDate: string;
  lastCommitMessage: string;
  lastCommitAuthor: string;
  aheadBehind?: { ahead: number; behind: number };
}

export interface RepoScanResult {
  repoPath: string;
  repoName: string;
  currentBranch: string;
  branches: BranchInfo[];
  isExpo: boolean;
  hasEas: boolean;
  easProjectId?: string;
  gitStatus: {
    staged: number;
    modified: number;
    untracked: number;
    clean: boolean;
  };
  remotes: { name: string; url: string }[];
  defaultBranch: string;
}

export interface MergeRequest {
  repoPath: string;
  sourceBranch: string;
  targetBranch: string;
  strategy?: "merge" | "squash" | "rebase";
  deleteBranchAfter?: boolean;
}

export interface MergeResponse {
  success: boolean;
  message: string;
  conflicts?: string[];
  mergedCommits?: number;
}

export interface EASBuildRequest {
  repoPath: string;
  platform: "ios" | "android" | "all";
  profile: string;
  message?: string;
}

export interface EASBuildResponse {
  success: boolean;
  message: string;
  buildId?: string;
  output?: string;
}

export interface EASBuild {
  id: string;
  platform: string;
  status: string;
  profile: string;
  createdAt: string;
  completedAt?: string;
  buildUrl?: string;
  artifactUrl?: string;
  error?: string;
}

export interface EASStatusResponse {
  builds: EASBuild[];
  projectId?: string;
}

export interface GitActionRequest {
  repoPath: string;
  action: "checkout" | "pull" | "push" | "delete-branch" | "create-branch" | "fetch" | "stash" | "stash-pop";
  params?: {
    branch?: string;
    newBranch?: string;
    force?: boolean;
    fromBranch?: string;
  };
}

export interface GitActionResponse {
  success: boolean;
  message: string;
  output?: string;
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
